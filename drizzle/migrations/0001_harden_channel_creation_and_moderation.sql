CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.is_channel_member(_channel_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (
  SELECT 1 FROM public.channel_members
  WHERE channel_id = _channel_id AND user_id = auth.uid() AND is_banned = false
); $$;
CREATE OR REPLACE FUNCTION private.has_channel_role(_channel_id uuid, _roles text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (
  SELECT 1 FROM public.channel_members
  WHERE channel_id = _channel_id AND user_id = auth.uid()
    AND is_banned = false AND role = ANY(_roles)
); $$;
CREATE OR REPLACE FUNCTION private.is_banned_from_channel(_channel_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (
  SELECT 1 FROM public.channel_members
  WHERE channel_id = _channel_id AND user_id = auth.uid() AND is_banned = true
); $$;
GRANT EXECUTE ON FUNCTION private.is_channel_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_channel_role(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_banned_from_channel(uuid) TO authenticated;
REVOKE ALL ON FUNCTION private.is_channel_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_channel_role(uuid, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_banned_from_channel(uuid) FROM PUBLIC, anon;

DROP POLICY IF EXISTS "Public channels are viewable, private only by members" ON public.channels;
DROP POLICY IF EXISTS "Owners can update their channel" ON public.channels;
DROP POLICY IF EXISTS "Owners can delete their channel" ON public.channels;
DROP POLICY IF EXISTS "Members can view membership of their channels" ON public.channel_members;
DROP POLICY IF EXISTS "Users can join public channels themselves" ON public.channel_members;
DROP POLICY IF EXISTS "Owners and moderators can manage members" ON public.channel_members;
DROP POLICY IF EXISTS "Users can leave, owners and moderators can remove" ON public.channel_members;

CREATE POLICY "Public channels are viewable, private only by members"
  ON public.channels FOR SELECT TO authenticated
  USING (is_private = false OR private.is_channel_member(id));
CREATE POLICY "Owners can update their channel"
  ON public.channels FOR UPDATE TO authenticated
  USING (private.has_channel_role(id, ARRAY['owner']))
  WITH CHECK (private.has_channel_role(id, ARRAY['owner']));
CREATE POLICY "Owners and moderators can delete their channel"
  ON public.channels FOR DELETE TO authenticated
  USING (private.has_channel_role(id, ARRAY['owner','moderator']));
CREATE POLICY "Members can view membership of their channels"
  ON public.channel_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.is_channel_member(channel_id));
CREATE POLICY "Users can join public channels themselves"
  ON public.channel_members FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND role = 'member' AND is_banned = false
    AND NOT private.is_banned_from_channel(channel_id)
    AND EXISTS (
      SELECT 1 FROM public.channels c
      WHERE c.id = channel_id AND c.is_private = false
        AND c.member_count < c.max_members
    )
  );
CREATE POLICY "Owners and moderators can manage members"
  ON public.channel_members FOR UPDATE TO authenticated
  USING (private.has_channel_role(channel_id, ARRAY['owner','moderator']))
  WITH CHECK (private.has_channel_role(channel_id, ARRAY['owner','moderator']));
CREATE POLICY "Users can leave, owners and moderators can remove"
  ON public.channel_members FOR DELETE TO authenticated
  USING (
    (user_id = auth.uid() AND role <> 'owner')
    OR private.has_channel_role(channel_id, ARRAY['owner','moderator'])
  );

CREATE UNIQUE INDEX IF NOT EXISTS channels_frequency_code_case_insensitive
  ON public.channels (lower(frequency_code));

CREATE OR REPLACE FUNCTION public.set_frequency_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE candidate text;
BEGIN
  PERFORM pg_advisory_xact_lock(74382915);
  LOOP
    candidate := 'FQ-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.channels WHERE lower(frequency_code) = lower(candidate)
    );
  END LOOP;
  NEW.frequency_code := candidate;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.set_frequency_code() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.join_channel_by_code(_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE ch public.channels; uid uuid := auth.uid(); existing public.channel_members;
BEGIN
  IF uid IS NULL THEN RETURN jsonb_build_object('status', 'unauthenticated'); END IF;
  IF length(btrim(_code)) < 3 OR length(btrim(_code)) > 40 THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;
  SELECT * INTO ch FROM public.channels
    WHERE lower(frequency_code) = lower(btrim(_code)) LIMIT 1 FOR UPDATE;
  IF ch.id IS NULL THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
  SELECT * INTO existing FROM public.channel_members
    WHERE channel_id = ch.id AND user_id = uid;
  IF existing.id IS NOT NULL THEN
    IF existing.is_banned THEN RETURN jsonb_build_object('status', 'banned'); END IF;
    RETURN jsonb_build_object('status', 'already_member', 'channel_id', ch.id,
      'name', ch.name, 'frequency_code', ch.frequency_code);
  END IF;
  IF ch.member_count >= ch.max_members THEN RETURN jsonb_build_object('status', 'full'); END IF;
  INSERT INTO public.channel_members (channel_id, user_id, role)
    VALUES (ch.id, uid, 'member');
  RETURN jsonb_build_object('status', 'joined', 'channel_id', ch.id,
    'name', ch.name, 'frequency_code', ch.frequency_code);
END;
$$;
REVOKE ALL ON FUNCTION private.join_channel_by_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.join_channel_by_code(text) TO authenticated;
CREATE OR REPLACE FUNCTION public.join_channel_by_code(_code text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = public
AS $$ SELECT private.join_channel_by_code(_code); $$;
REVOKE ALL ON FUNCTION public.join_channel_by_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_channel_by_code(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_channel_member_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE room_max integer; active_count integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'member' THEN
      SELECT max_members INTO room_max FROM public.channels WHERE id = NEW.channel_id FOR UPDATE;
      IF room_max IS NULL THEN RAISE EXCEPTION 'Channel not found'; END IF;
      IF private.is_banned_from_channel(NEW.channel_id) THEN
        RAISE EXCEPTION 'You cannot rejoin this channel';
      END IF;
      SELECT count(*) INTO active_count FROM public.channel_members
        WHERE channel_id = NEW.channel_id AND is_banned = false;
      IF active_count >= room_max THEN RAISE EXCEPTION 'This channel is full'; END IF;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.channel_id <> OLD.channel_id OR NEW.user_id <> OLD.user_id THEN
      RAISE EXCEPTION 'Channel and member identities cannot be changed';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role AND (
      OLD.role = 'owner' OR NEW.role = 'owner'
      OR NOT private.has_channel_role(OLD.channel_id, ARRAY['owner'])
    ) THEN RAISE EXCEPTION 'Only the owner can change member roles'; END IF;
    IF NEW.is_banned IS DISTINCT FROM OLD.is_banned AND (
      OLD.role = 'owner' OR OLD.user_id = auth.uid()
      OR NOT private.has_channel_role(OLD.channel_id, ARRAY['owner','moderator'])
    ) THEN RAISE EXCEPTION 'Only an owner or moderator can ban another member'; END IF;
    IF NEW.is_banned IS DISTINCT FROM OLD.is_banned AND OLD.is_banned AND NOT NEW.is_banned THEN
      SELECT max_members INTO room_max FROM public.channels WHERE id = NEW.channel_id FOR UPDATE;
      SELECT count(*) INTO active_count FROM public.channel_members
        WHERE channel_id = NEW.channel_id AND is_banned = false;
      IF active_count >= room_max THEN RAISE EXCEPTION 'This channel is full'; END IF;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.role = 'owner' AND EXISTS (SELECT 1 FROM public.channels WHERE id = OLD.channel_id) THEN
      RAISE EXCEPTION 'The channel owner cannot leave or be removed';
    END IF;
    IF OLD.user_id <> auth.uid()
      AND NOT private.has_channel_role(OLD.channel_id, ARRAY['owner','moderator'])
      AND EXISTS (SELECT 1 FROM public.channels WHERE id = OLD.channel_id) THEN
      RAISE EXCEPTION 'Only an owner or moderator can remove another member';
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_channel_member_changes() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS channel_members_guard ON public.channel_members;
CREATE TRIGGER channel_members_guard BEFORE INSERT OR UPDATE OR DELETE ON public.channel_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_channel_member_changes();

CREATE OR REPLACE FUNCTION public.guard_channel_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.member_count <> 0 THEN RAISE EXCEPTION 'Member count is maintained automatically'; END IF;
    IF NEW.max_members < 2 OR NEW.max_members > 500 THEN
      RAISE EXCEPTION 'Channel capacity must be between 2 and 500';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.id <> OLD.id OR NEW.created_by <> OLD.created_by
    OR NEW.frequency_code IS DISTINCT FROM OLD.frequency_code THEN
    RAISE EXCEPTION 'Channel identity and frequency code cannot be changed';
  END IF;
  IF NEW.member_count IS DISTINCT FROM OLD.member_count AND pg_trigger_depth() = 1 THEN
    RAISE EXCEPTION 'Member count is maintained automatically';
  END IF;
  IF NEW.max_members < NEW.member_count OR NEW.max_members < 2 OR NEW.max_members > 500 THEN
    RAISE EXCEPTION 'Channel capacity must be between current membership and 500';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_channel_changes() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS channels_guard_changes ON public.channels;
CREATE TRIGGER channels_guard_changes BEFORE INSERT OR UPDATE ON public.channels
  FOR EACH ROW EXECUTE FUNCTION public.guard_channel_changes();