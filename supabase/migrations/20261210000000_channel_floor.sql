-- Floor control for push-to-talk: exactly one speaker per channel at a time.
-- Only the `ptt-floor` edge function (service role) writes; members can read + subscribe via Realtime.

CREATE TABLE IF NOT EXISTS public.channel_floor (
  channel_id          uuid PRIMARY KEY REFERENCES public.channels(id) ON DELETE CASCADE,
  current_speaker_id  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  speaker_name        text,
  acquired_at         timestamptz,
  expires_at          timestamptz
);

ALTER TABLE public.channel_floor ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "members can read floor" ON public.channel_floor;
CREATE POLICY "members can read floor"
  ON public.channel_floor FOR SELECT TO authenticated
  USING (private.is_channel_member(channel_id));
-- No INSERT/UPDATE/DELETE policies on purpose: clients can never grant themselves the floor.

REVOKE ALL ON public.channel_floor FROM anon;
GRANT SELECT ON public.channel_floor TO authenticated;

-- Live floor changes for every member (RLS above filters who receives them).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'channel_floor'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.channel_floor;
  END IF;
END $$;

-- Atomically take the floor iff it is empty, expired, or already ours.
-- The single UPDATE ... WHERE takes a row lock, so two simultaneous callers can never both win.
CREATE OR REPLACE FUNCTION public.acquire_floor(
  _channel_id uuid,
  _user_id uuid,
  _name text,
  _ttl_seconds int DEFAULT 60
)
RETURNS TABLE (
  out_granted boolean,
  out_speaker_id uuid,
  out_speaker_name text,
  out_remaining_seconds numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  r public.channel_floor;
BEGIN
  INSERT INTO public.channel_floor (channel_id) VALUES (_channel_id)
  ON CONFLICT (channel_id) DO NOTHING;

  UPDATE public.channel_floor f
  SET current_speaker_id = _user_id,
      speaker_name = _name,
      -- re-acquiring while we already hold it does NOT extend the turn
      acquired_at = CASE WHEN f.current_speaker_id = _user_id AND f.expires_at > now()
                         THEN f.acquired_at ELSE now() END,
      expires_at  = CASE WHEN f.current_speaker_id = _user_id AND f.expires_at > now()
                         THEN f.expires_at ELSE now() + make_interval(secs => _ttl_seconds) END
  WHERE f.channel_id = _channel_id
    AND (
      f.current_speaker_id IS NULL
      OR f.expires_at IS NULL
      OR f.expires_at <= now()
      OR f.current_speaker_id = _user_id
    )
  RETURNING * INTO r;

  IF FOUND THEN
    RETURN QUERY SELECT true, r.current_speaker_id, r.speaker_name,
      GREATEST(0, EXTRACT(EPOCH FROM (r.expires_at - now())))::numeric;
  ELSE
    SELECT * INTO r FROM public.channel_floor f WHERE f.channel_id = _channel_id;
    RETURN QUERY SELECT false, r.current_speaker_id, r.speaker_name,
      GREATEST(0, EXTRACT(EPOCH FROM (r.expires_at - now())))::numeric;
  END IF;
END;
$$;

-- Release only if `_expected_speaker` still holds the floor (so a late release or a
-- "reap" can never clear someone else's fresh turn).
CREATE OR REPLACE FUNCTION public.release_floor(_channel_id uuid, _expected_speaker uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.channel_floor f
  SET current_speaker_id = NULL, speaker_name = NULL, acquired_at = NULL, expires_at = NULL
  WHERE f.channel_id = _channel_id AND f.current_speaker_id = _expected_speaker;
  RETURN FOUND;
END;
$$;

-- Callable only by the edge functions (service role), never directly by app users.
REVOKE ALL ON FUNCTION public.acquire_floor(uuid, uuid, text, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_floor(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_floor(uuid, uuid, text, int) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_floor(uuid, uuid) TO service_role;
