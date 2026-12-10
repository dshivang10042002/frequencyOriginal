-- Realtime Presence authorization.
-- Topics used by the app:
--   room:<channel_uuid>  -> full presence for one channel room (members only)
--   lobby                -> lightweight {user_id, channel_id} presence used for live counts on Discover
-- Requires private.is_channel_member(uuid) from the earlier channel-security migrations.

CREATE OR REPLACE FUNCTION private.can_use_presence_topic(_topic text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF _topic = 'lobby' THEN
    RETURN true;
  END IF;

  -- Regex guard first so a malformed topic can never raise on the uuid cast.
  IF _topic ~ '^room:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
    RETURN private.is_channel_member(substring(_topic from 6)::uuid);
  END IF;

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION private.can_use_presence_topic(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_use_presence_topic(text) TO authenticated;

DROP POLICY IF EXISTS "presence_receive" ON realtime.messages;
CREATE POLICY "presence_receive"
  ON realtime.messages FOR SELECT TO authenticated
  USING (
    realtime.messages.extension = 'presence'
    AND private.can_use_presence_topic((SELECT realtime.topic()))
  );

DROP POLICY IF EXISTS "presence_track" ON realtime.messages;
CREATE POLICY "presence_track"
  ON realtime.messages FOR INSERT TO authenticated
  WITH CHECK (
    realtime.messages.extension = 'presence'
    AND private.can_use_presence_topic((SELECT realtime.topic()))
  );
