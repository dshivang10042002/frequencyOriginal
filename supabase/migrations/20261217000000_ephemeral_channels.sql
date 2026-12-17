-- Channels live only while someone is in their room.
--
-- Once nobody has been in a channel's room for 3 minutes, the channel is DELETED (members, chat and
-- all), which also frees its frequency for the next channel. The landing page is faster than that:
-- a channel drops off it as soon as nobody has a live heartbeat (75 s, or immediately when the last
-- person closes the room). The 3-minute window only keeps an accidental refresh or a brief network
-- drop from destroying a room. Brand-new channels get 3 minutes for their creator to enter.
-- Duo rooms have their own cleanup and are untouched here.

CREATE OR REPLACE FUNCTION public.cleanup_abandoned_channels()
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n int;
BEGIN
  DELETE FROM public.channels c
  WHERE c.is_duo = false
    AND c.created_at < now() - interval '3 minutes'
    AND NOT EXISTS (
      SELECT 1 FROM public.channel_presence p
      WHERE p.channel_id = c.id AND p.last_seen_at > now() - interval '3 minutes'
    );
  GET DIAGNOSTICS n = ROW_COUNT;

  DELETE FROM public.channel_presence WHERE last_seen_at < now() - interval '1 day';
  RETURN n;
END;
$$;

-- Older code paths (channel creation, the landing list, the optional cron job) call this name.
CREATE OR REPLACE FUNCTION public.release_idle_frequencies()
RETURNS int
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.cleanup_abandoned_channels();
$$;

-- Cheap, throttled entry point: whoever calls it first runs the cleanup, then it sleeps for 20 s.
-- Heartbeats, the landing page, Discover and the Channel page all call it, so abandoned channels
-- disappear within moments of anyone looking, without a scheduled job.
CREATE TABLE IF NOT EXISTS public.maintenance_state (
  name     text PRIMARY KEY,
  last_run timestamptz NOT NULL
);
ALTER TABLE public.maintenance_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.maintenance_state FROM anon, authenticated;
GRANT ALL ON public.maintenance_state TO service_role;
INSERT INTO public.maintenance_state (name, last_run) VALUES ('channel_cleanup', 'epoch') ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.sweep_channels()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.maintenance_state SET last_run = now()
  WHERE name = 'channel_cleanup' AND last_run < now() - interval '20 seconds';
  IF FOUND THEN PERFORM public.cleanup_abandoned_channels(); END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.sweep_channels() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sweep_channels() TO anon, authenticated, service_role;

-- Heartbeat. A channel that has already closed can't be heartbeated.
CREATE OR REPLACE FUNCTION public.touch_channel(_cid uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me   uuid := auth.uid();
  ch   public.channels;
  code text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.channels WHERE id = _cid) THEN
    RAISE EXCEPTION 'This channel has closed' USING ERRCODE = 'P0001';
  END IF;
  IF me IS NULL OR NOT private.is_channel_member(_cid) THEN
    RAISE EXCEPTION 'You are not a member of this channel' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.channel_presence (channel_id, user_id, last_seen_at) VALUES (_cid, me, now())
  ON CONFLICT (channel_id, user_id) DO UPDATE SET last_seen_at = now();

  PERFORM public.sweep_channels();

  SELECT * INTO ch FROM public.channels WHERE id = _cid;
  IF NOT FOUND OR ch.is_duo OR ch.frequency_code IS NOT NULL THEN
    RETURN ch.frequency_code;
  END IF;

  -- (only reachable for a channel whose frequency was released by the previous version)
  PERFORM pg_advisory_xact_lock(hashtext('frequency_alloc'));
  UPDATE public.channels SET frequency_code = public.generate_frequency_code()
  WHERE id = _cid AND frequency_code IS NULL
  RETURNING frequency_code INTO code;
  IF code IS NULL THEN SELECT frequency_code INTO code FROM public.channels WHERE id = _cid; END IF;
  RETURN code;
END;
$$;

-- Leaving the room takes you off the landing page at once (your heartbeat is aged past the 75 s
-- "live" window) but keeps the 3-minute safety net before the channel is deleted.
CREATE OR REPLACE FUNCTION public.leave_channel_room(_cid uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.channel_presence
  SET last_seen_at = least(last_seen_at, now() - interval '80 seconds')
  WHERE channel_id = _cid AND user_id = auth.uid();
$$;

-- Landing page list (same as before; its cleanup is now the throttled one).
CREATE OR REPLACE FUNCTION public.list_public_channels(_limit int DEFAULT 12)
RETURNS TABLE (
  id uuid, name text, description text, language text, topic_tag text, frequency_code text,
  member_count int, max_members int, created_at timestamptz, live_count int
)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.sweep_channels();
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

REVOKE ALL ON FUNCTION public.cleanup_abandoned_channels() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_abandoned_channels() TO service_role;

-- Clear out channels that already exist and have nobody in them (e.g. ones created before this update).
DO $$
DECLARE n int;
BEGIN
  n := public.cleanup_abandoned_channels();
  RAISE NOTICE 'Removed % empty channel(s).', n;
END $$;
