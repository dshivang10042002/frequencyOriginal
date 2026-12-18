-- Duo modes: "voice" (voice room + chat sidebar) or "chat" (text only, no microphone).
-- People are only matched with someone who picked the same mode.

ALTER TABLE public.duo_queue ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'voice';
ALTER TABLE public.duo_queue DROP CONSTRAINT IF EXISTS duo_queue_mode_check;
ALTER TABLE public.duo_queue ADD CONSTRAINT duo_queue_mode_check CHECK (mode IN ('voice', 'chat'));

ALTER TABLE public.channels ADD COLUMN IF NOT EXISTS duo_mode text;
UPDATE public.channels SET duo_mode = 'voice' WHERE is_duo AND duo_mode IS NULL;   -- Duos that already exist
ALTER TABLE public.channels DROP CONSTRAINT IF EXISTS channels_duo_mode_check;
ALTER TABLE public.channels ADD CONSTRAINT channels_duo_mode_check
  CHECK ((is_duo AND coalesce(duo_mode IN ('voice', 'chat'), false)) OR (NOT is_duo AND duo_mode IS NULL));

-- Pairing: same mode only (then most shared tags, then longest wait, as before).
CREATE OR REPLACE FUNCTION private.duo_try_pair(_user_id uuid)
RETURNS TABLE (out_channel_id uuid, out_shared text[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me     public.duo_queue;
  other  public.duo_queue;
  shared text[];
  ch     uuid;
BEGIN
  SELECT * INTO me FROM public.duo_queue WHERE user_id = _user_id AND matched_channel_id IS NULL;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT q.* INTO other
  FROM public.duo_queue q
  WHERE q.user_id <> _user_id
    AND q.matched_channel_id IS NULL
    AND q.mode = me.mode
    AND q.interest_tags && me.interest_tags
  ORDER BY (SELECT count(*) FROM unnest(q.interest_tags) t WHERE t = ANY (me.interest_tags)) DESC,
           q.queued_at ASC
  LIMIT 1;
  IF NOT FOUND THEN RETURN; END IF;

  shared := ARRAY(
    SELECT t FROM unnest(me.interest_tags) t WHERE t = ANY (other.interest_tags) ORDER BY t
  );

  INSERT INTO public.channels (name, description, language, is_private, max_members, created_by, is_duo, duo_mode)
  VALUES (
    CASE me.mode WHEN 'chat' THEN 'Duo chat' ELSE 'Duo voice' END,
    'Matched on: ' || array_to_string(shared[1:5], ', '),
    'hinglish', true, 2, other.user_id, true, me.mode
  )
  RETURNING id INTO ch;

  INSERT INTO public.channel_members (channel_id, user_id, role) VALUES (ch, _user_id, 'member');
  UPDATE public.channels SET frequency_code = NULL WHERE id = ch;   -- nobody can join a Duo by code

  UPDATE public.duo_queue SET matched_channel_id = ch, shared_tags = shared WHERE user_id = other.user_id;
  DELETE FROM public.duo_queue WHERE user_id = _user_id;

  out_channel_id := ch;
  out_shared := shared;
  RETURN NEXT;
END;
$$;

-- Same as before, plus the mode ('voice' unless 'chat' is asked for).
DROP FUNCTION IF EXISTS public.duo_join(uuid);
CREATE OR REPLACE FUNCTION public.duo_join(_user_id uuid, _mode text DEFAULT 'voice')
RETURNS TABLE (out_status text, out_channel_id uuid, out_queued_at timestamptz, out_shared text[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  my_tags  text[];
  q        public.duo_queue;
  v_ch     uuid;
  v_shared text[];
  v_mode   text := CASE WHEN _mode = 'chat' THEN 'chat' ELSE 'voice' END;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('duo_pair'));
  DELETE FROM public.duo_queue WHERE matched_channel_id IS NULL AND queued_at < now() - interval '5 minutes';

  SELECT * INTO q FROM public.duo_queue WHERE user_id = _user_id;
  IF FOUND AND q.matched_channel_id IS NOT NULL THEN       -- matched while away: hand it over
    DELETE FROM public.duo_queue WHERE user_id = _user_id;
    RETURN QUERY SELECT 'matched', q.matched_channel_id, q.queued_at, q.shared_tags;
    RETURN;
  END IF;

  SELECT p.interest_tags INTO my_tags FROM public.profiles p WHERE p.id = _user_id;
  IF my_tags IS NULL OR cardinality(my_tags) = 0 THEN
    RETURN QUERY SELECT 'no_tags', NULL::uuid, NULL::timestamptz, NULL::text[];
    RETURN;
  END IF;

  INSERT INTO public.duo_queue (user_id, interest_tags, mode) VALUES (_user_id, my_tags, v_mode)
  ON CONFLICT (user_id) DO UPDATE SET interest_tags = EXCLUDED.interest_tags, mode = EXCLUDED.mode;  -- keeps your place in line

  SELECT t.out_channel_id, t.out_shared INTO v_ch, v_shared FROM private.duo_try_pair(_user_id) t;
  IF v_ch IS NOT NULL THEN
    RETURN QUERY SELECT 'matched', v_ch, now(), v_shared;
    RETURN;
  END IF;

  SELECT * INTO q FROM public.duo_queue WHERE user_id = _user_id;
  RETURN QUERY SELECT 'queued', NULL::uuid, q.queued_at, NULL::text[];
END;
$$;

REVOKE ALL ON FUNCTION private.duo_try_pair(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.duo_join(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.duo_join(uuid, text) TO service_role;

-- Duo rooms now use the same "is anyone in the room" heartbeat as channels, so a chat-only Duo
-- (which never connects to the voice service) is not mistaken for an empty room. Both people gone
-- for 3 minutes deletes the Duo; leaving via "Leave Duo" still deletes it as soon as you're both out.
CREATE OR REPLACE FUNCTION public.cleanup_abandoned_channels()
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n int;
BEGIN
  DELETE FROM public.channels c
  WHERE c.created_at < now() - interval '3 minutes'
    AND NOT EXISTS (
      SELECT 1 FROM public.channel_presence p
      WHERE p.channel_id = c.id AND p.last_seen_at > now() - interval '3 minutes'
    );
  GET DIAGNOSTICS n = ROW_COUNT;

  DELETE FROM public.channel_presence WHERE last_seen_at < now() - interval '1 day';
  RETURN n;
END;
$$;
