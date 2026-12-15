-- "On air" channels.
--
-- A public channel is ON AIR while at least one member has its room open. Open rooms send a small
-- heartbeat (touch_channel) every ~30 seconds; 75 seconds without one means that person has left.
-- When nobody is in the room any more the channel
--   * disappears from the landing page straight away, and
--   * its frequency is released so another channel can use it.
-- The channel itself is NOT deleted: members and chat history stay, and when someone enters again
-- it takes a free frequency again.
-- Private channels (their code is how people get invited) and Duo rooms are never released.

CREATE TABLE IF NOT EXISTS public.channel_presence (
  channel_id   uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (channel_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_channel_presence_recent ON public.channel_presence (channel_id, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_channel_presence_seen ON public.channel_presence (last_seen_at);

ALTER TABLE public.channel_presence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.channel_presence FROM anon, authenticated;   -- only the functions below touch it
GRANT ALL ON public.channel_presence TO service_role;

CREATE INDEX IF NOT EXISTS idx_channels_public_with_code
  ON public.channels (created_at) WHERE is_private = false AND is_duo = false AND frequency_code IS NOT NULL;

-- Frees the frequency of every public channel that has nobody in it. A brand-new channel gets
-- 3 minutes to be entered by its creator first.
CREATE OR REPLACE FUNCTION public.release_idle_frequencies()
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n int;
BEGIN
  DELETE FROM public.channel_presence WHERE last_seen_at < now() - interval '1 day';

  UPDATE public.channels c
  SET frequency_code = NULL
  WHERE c.is_private = false
    AND c.is_duo = false
    AND c.frequency_code IS NOT NULL
    AND c.created_at < now() - interval '3 minutes'
    AND NOT EXISTS (
      SELECT 1 FROM public.channel_presence p
      WHERE p.channel_id = c.id AND p.last_seen_at > now() - interval '75 seconds'
    );
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

-- New channels first reclaim idle frequencies, and allocation is serialised so two channels can
-- never be handed the same code. (Kept SECURITY DEFINER, as set by the earlier fix migration.)
CREATE OR REPLACE FUNCTION public.set_frequency_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.frequency_code IS NULL OR btrim(NEW.frequency_code) = '' THEN
    PERFORM pg_advisory_xact_lock(hashtext('frequency_alloc'));
    PERFORM public.release_idle_frequencies();
    NEW.frequency_code := public.generate_frequency_code();
  END IF;
  RETURN NEW;
END;
$$;

-- Heartbeat from an open room. Returns the channel's frequency, giving it a new one if it had been
-- released while the room was empty.
CREATE OR REPLACE FUNCTION public.touch_channel(_cid uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me   uuid := auth.uid();
  ch   public.channels;
  code text;
BEGIN
  IF me IS NULL OR NOT private.is_channel_member(_cid) THEN
    RAISE EXCEPTION 'You are not a member of this channel' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.channel_presence (channel_id, user_id, last_seen_at) VALUES (_cid, me, now())
  ON CONFLICT (channel_id, user_id) DO UPDATE SET last_seen_at = now();

  SELECT * INTO ch FROM public.channels WHERE id = _cid;
  IF NOT FOUND OR ch.is_private OR ch.is_duo OR ch.frequency_code IS NOT NULL THEN
    RETURN ch.frequency_code;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('frequency_alloc'));
  PERFORM public.release_idle_frequencies();
  UPDATE public.channels SET frequency_code = public.generate_frequency_code()
  WHERE id = _cid AND frequency_code IS NULL
  RETURNING frequency_code INTO code;
  IF code IS NULL THEN SELECT frequency_code INTO code FROM public.channels WHERE id = _cid; END IF;
  RETURN code;
END;
$$;

-- Called when you close the room, so the channel goes off air immediately instead of after the timeout.
CREATE OR REPLACE FUNCTION public.leave_channel_room(_cid uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.channel_presence WHERE channel_id = _cid AND user_id = auth.uid();
$$;

-- Landing page list: ONLY channels with someone in the room right now, busiest first.
DROP FUNCTION IF EXISTS public.list_public_channels(int);
CREATE FUNCTION public.list_public_channels(_limit int DEFAULT 12)
RETURNS TABLE (
  id uuid,
  name text,
  description text,
  language text,
  topic_tag text,
  frequency_code text,
  member_count int,
  max_members int,
  created_at timestamptz,
  live_count int
)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.release_idle_frequencies();   -- keeps frequencies tidy even if nothing else runs
  RETURN QUERY
  SELECT c.id, c.name, c.description, c.language, c.topic_tag, c.frequency_code,
         c.member_count, c.max_members, c.created_at,
         (SELECT count(*)::int FROM public.channel_presence p
           WHERE p.channel_id = c.id AND p.last_seen_at > now() - interval '75 seconds')
  FROM public.channels c
  WHERE c.is_private = false
    AND c.is_duo = false
    AND c.frequency_code IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.channel_presence p
      WHERE p.channel_id = c.id AND p.last_seen_at > now() - interval '75 seconds'
    )
  ORDER BY 10 DESC, c.created_at DESC
  LIMIT least(greatest(coalesce(_limit, 12), 1), 24);
END;
$$;

REVOKE ALL ON FUNCTION public.release_idle_frequencies() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.touch_channel(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leave_channel_room(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_public_channels(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.touch_channel(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_channel_room(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_channels(int) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.release_idle_frequencies() TO service_role;

-- Optional: also tidy once a minute if pg_cron is available (Database > Extensions). Without it,
-- frequencies are released whenever the landing page loads, a channel goes on air, or one is created.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule('release-idle-frequencies', '* * * * *', 'select public.release_idle_frequencies()');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron not enabled (%). Skipping the scheduled cleanup; it is optional.', SQLERRM;
END $$;
