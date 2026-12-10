-- Text chat for channel rooms.
-- Only non-banned members of a channel can read or write its messages; access is decided by the
-- SECURITY DEFINER helper private.is_channel_member(), never by a cross-table subquery in the policy.

CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_channel_member(_channel_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.channel_members cm
    WHERE cm.channel_id = _channel_id AND cm.user_id = auth.uid() AND cm.is_banned = false
  );
$$;
REVOKE ALL ON FUNCTION private.is_channel_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_channel_member(uuid) TO authenticated;

CREATE TABLE IF NOT EXISTS public.messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id  uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  -- references profiles (which itself references auth.users) so the client can embed the sender
  user_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- must contain a non-whitespace character (btrim alone misses newlines/tabs) and be <= 500 chars
  content     text NOT NULL CHECK (content ~ '\S' AND char_length(content) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_channel_created
  ON public.messages (channel_id, created_at DESC);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.messages FROM anon, authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;   -- no UPDATE / DELETE for members
GRANT ALL ON public.messages TO service_role;

DROP POLICY IF EXISTS "members can read messages" ON public.messages;
CREATE POLICY "members can read messages"
  ON public.messages FOR SELECT TO authenticated
  USING (private.is_channel_member(channel_id));

DROP POLICY IF EXISTS "members can send messages as themselves" ON public.messages;
CREATE POLICY "members can send messages as themselves"
  ON public.messages FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND private.is_channel_member(channel_id));

-- Live delivery: Realtime applies the SELECT policy above to every subscriber.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
END $$;
