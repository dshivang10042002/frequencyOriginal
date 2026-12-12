-- Messages from the public Contact page (works for visitors who are not signed in).
-- Visitors can only INSERT, and only the four content columns. Nobody can read the table through
-- the API: you read messages in the Supabase dashboard (Table Editor) or with the service role.

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  email      text NOT NULL CHECK (char_length(email) <= 254 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  topic      text NOT NULL CHECK (topic IN ('general', 'report', 'bug', 'partnership', 'feedback')),
  message    text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 10 AND 2000),
  user_id    uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,  -- filled automatically when signed in
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON public.contact_messages (created_at DESC);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Column-level grant: visitors cannot set id / user_id / created_at themselves.
REVOKE ALL ON public.contact_messages FROM anon, authenticated;
GRANT INSERT (name, email, topic, message) ON public.contact_messages TO anon, authenticated;
GRANT ALL ON public.contact_messages TO service_role;

DROP POLICY IF EXISTS "anyone can send a contact message" ON public.contact_messages;
CREATE POLICY "anyone can send a contact message"
  ON public.contact_messages FOR INSERT TO anon, authenticated
  WITH CHECK (true);
-- No SELECT / UPDATE / DELETE policies: the table is write-only for the public.

-- Basic flood protection (the form is open to everyone):
--   * at most 3 messages per email address per hour
--   * at most 20 messages in total per minute
CREATE OR REPLACE FUNCTION public.contact_messages_throttle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT count(*) FROM public.contact_messages
      WHERE lower(email) = lower(NEW.email) AND created_at > now() - interval '1 hour') >= 3 THEN
    RAISE EXCEPTION 'You have sent several messages recently. Please wait a while before sending another.'
      USING ERRCODE = 'P0001';
  END IF;
  IF (SELECT count(*) FROM public.contact_messages WHERE created_at > now() - interval '1 minute') >= 20 THEN
    RAISE EXCEPTION 'We are getting a lot of messages right now. Please try again in a minute.'
      USING ERRCODE = 'P0001';
  END IF;
  NEW.name := btrim(NEW.name);
  NEW.email := btrim(NEW.email);
  NEW.message := btrim(NEW.message);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contact_messages_throttle ON public.contact_messages;
CREATE TRIGGER contact_messages_throttle
  BEFORE INSERT ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.contact_messages_throttle();

REVOKE ALL ON FUNCTION public.contact_messages_throttle() FROM PUBLIC, anon, authenticated;
