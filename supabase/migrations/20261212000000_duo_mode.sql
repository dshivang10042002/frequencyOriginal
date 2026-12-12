-- Duo mode: match two users 1-on-1 by shared interest tags into a temporary private channel.
-- Everything that changes state is a service-role-only function called by the `duo-match` edge
-- function; clients can only read their own queue row (for live "you've been matched" updates).

CREATE SCHEMA IF NOT EXISTS private;

-- 1. Editable interest tags on profiles ------------------------------------------------------
-- Tags are stored normalised (trimmed + lower-case), max 10 per user, 1-24 chars each.
CREATE OR REPLACE FUNCTION public.valid_interest_tags(_tags text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(cardinality(_tags) <= 10, false)
     AND coalesce(
           (SELECT bool_and(t = lower(btrim(t)) AND char_length(t) BETWEEN 1 AND 24)
            FROM unnest(_tags) AS t),
           true);
$$;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS interest_tags text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_interest_tags_valid;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_interest_tags_valid CHECK (public.valid_interest_tags(interest_tags));

-- 2. Duo channels are flagged so they can be cleaned up -------------------------------------
ALTER TABLE public.channels ADD COLUMN IF NOT EXISTS is_duo boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_channels_duo ON public.channels (created_at) WHERE is_duo;

-- 3. The queue ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.duo_queue (
  user_id            uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  interest_tags      text[] NOT NULL CHECK (cardinality(interest_tags) >= 1),
  queued_at          timestamptz NOT NULL DEFAULT now(),
  -- set when someone else's search paired with this row; the waiting user picks it up and the row is deleted
  matched_channel_id uuid REFERENCES public.channels(id) ON DELETE SET NULL,
  shared_tags        text[]
);
CREATE INDEX IF NOT EXISTS idx_duo_queue_tags ON public.duo_queue USING gin (interest_tags);
CREATE INDEX IF NOT EXISTS idx_duo_queue_waiting ON public.duo_queue (queued_at) WHERE matched_channel_id IS NULL;

ALTER TABLE public.duo_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.duo_queue FROM anon, authenticated;
GRANT SELECT ON public.duo_queue TO authenticated;
GRANT ALL ON public.duo_queue TO service_role;

DROP POLICY IF EXISTS "users can see their own queue row" ON public.duo_queue;
CREATE POLICY "users can see their own queue row"
  ON public.duo_queue FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'duo_queue'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.duo_queue;
  END IF;
END $$;

-- 4. Pairing --------------------------------------------------------------------------------
-- Finds the waiting user who shares the most tags with `_user_id` (ties: waited longest), creates
-- a private 2-person channel with both as members, marks the OTHER user's row as matched, and
-- consumes the caller's row. Callers hold the 'duo_pair' advisory lock, so two searches can never
-- both grab the same person.
CREATE OR REPLACE FUNCTION private.duo_try_pair(_user_id uuid)
RETURNS TABLE (out_channel_id uuid, out_shared text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
    AND q.interest_tags && me.interest_tags
  ORDER BY (SELECT count(*) FROM unnest(q.interest_tags) t WHERE t = ANY (me.interest_tags)) DESC,
           q.queued_at ASC
  LIMIT 1;
  IF NOT FOUND THEN RETURN; END IF;

  shared := ARRAY(
    SELECT t FROM unnest(me.interest_tags) t WHERE t = ANY (other.interest_tags) ORDER BY t
  );

  -- the user who waited longer is the (technical) owner; the room is private and max 2 people
  INSERT INTO public.channels (name, description, language, is_private, max_members, created_by, is_duo)
  VALUES ('Duo chat', 'Matched on: ' || array_to_string(shared[1:5], ', '), 'hinglish', true, 2, other.user_id, true)
  RETURNING id INTO ch;   -- the add_channel_owner trigger makes `other` the owner

  INSERT INTO public.channel_members (channel_id, user_id, role) VALUES (ch, _user_id, 'member');

  -- no frequency code: nobody can walk into a duo by typing a code on Discover
  UPDATE public.channels SET frequency_code = NULL WHERE id = ch;

  UPDATE public.duo_queue SET matched_channel_id = ch, shared_tags = shared WHERE user_id = other.user_id;
  DELETE FROM public.duo_queue WHERE user_id = _user_id;

  out_channel_id := ch;
  out_shared := shared;
  RETURN NEXT;
END;
$$;

-- Queue the caller (tags are read from their profile, never from the client) and try to pair.
CREATE OR REPLACE FUNCTION public.duo_join(_user_id uuid)
RETURNS TABLE (out_status text, out_channel_id uuid, out_queued_at timestamptz, out_shared text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  my_tags  text[];
  q        public.duo_queue;
  v_ch     uuid;
  v_shared text[];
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

  INSERT INTO public.duo_queue (user_id, interest_tags) VALUES (_user_id, my_tags)
  ON CONFLICT (user_id) DO UPDATE SET interest_tags = EXCLUDED.interest_tags;  -- keeps queued_at (your place in line)

  SELECT t.out_channel_id, t.out_shared INTO v_ch, v_shared FROM private.duo_try_pair(_user_id) t;
  IF v_ch IS NOT NULL THEN
    RETURN QUERY SELECT 'matched', v_ch, now(), v_shared;
    RETURN;
  END IF;

  SELECT * INTO q FROM public.duo_queue WHERE user_id = _user_id;
  RETURN QUERY SELECT 'queued', NULL::uuid, q.queued_at, NULL::text[];
END;
$$;

-- Has someone matched me yet? (Consumes the match, so it is handed over exactly once.)
CREATE OR REPLACE FUNCTION public.duo_poll(_user_id uuid)
RETURNS TABLE (out_status text, out_channel_id uuid, out_queued_at timestamptz, out_shared text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  q public.duo_queue;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('duo_pair'));
  DELETE FROM public.duo_queue WHERE matched_channel_id IS NULL AND queued_at < now() - interval '5 minutes';

  SELECT * INTO q FROM public.duo_queue WHERE user_id = _user_id;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'idle', NULL::uuid, NULL::timestamptz, NULL::text[];
  ELSIF q.matched_channel_id IS NOT NULL THEN
    DELETE FROM public.duo_queue WHERE user_id = _user_id;
    RETURN QUERY SELECT 'matched', q.matched_channel_id, q.queued_at, q.shared_tags;
  ELSE
    RETURN QUERY SELECT 'queued', NULL::uuid, q.queued_at, NULL::text[];
  END IF;
END;
$$;

-- Leave the queue. If a match landed a split second earlier, return it instead of losing it.
CREATE OR REPLACE FUNCTION public.duo_cancel(_user_id uuid)
RETURNS TABLE (out_status text, out_channel_id uuid, out_queued_at timestamptz, out_shared text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  q public.duo_queue;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('duo_pair'));
  SELECT * INTO q FROM public.duo_queue WHERE user_id = _user_id;
  IF FOUND AND q.matched_channel_id IS NOT NULL THEN
    DELETE FROM public.duo_queue WHERE user_id = _user_id;
    RETURN QUERY SELECT 'matched', q.matched_channel_id, q.queued_at, q.shared_tags;
    RETURN;
  END IF;
  DELETE FROM public.duo_queue WHERE user_id = _user_id;
  RETURN QUERY SELECT 'cancelled', NULL::uuid, NULL::timestamptz, NULL::text[];
END;
$$;

-- Leave a duo. The last person out deletes the channel (messages and floor rows cascade).
-- The LiveKit room is not touched: it closes by itself once empty.
CREATE OR REPLACE FUNCTION public.duo_leave(_user_id uuid, _channel_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  is_duo_channel boolean;
BEGIN
  SELECT c.is_duo INTO is_duo_channel FROM public.channels c WHERE c.id = _channel_id FOR UPDATE;
  IF NOT FOUND OR NOT is_duo_channel THEN RETURN 'not_found'; END IF;

  DELETE FROM public.channel_members WHERE channel_id = _channel_id AND user_id = _user_id;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.channel_members WHERE channel_id = _channel_id) THEN
    DELETE FROM public.channels WHERE id = _channel_id;
    RETURN 'deleted';
  END IF;
  RETURN 'left';
END;
$$;

REVOKE ALL ON FUNCTION private.duo_try_pair(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.duo_join(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.duo_poll(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.duo_cancel(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.duo_leave(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.duo_join(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.duo_poll(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.duo_cancel(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.duo_leave(uuid, uuid) TO service_role;
