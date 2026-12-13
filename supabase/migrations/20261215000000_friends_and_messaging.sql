-- Friends + direct messages + group chats.
--
-- Rules enforced HERE (not just in the UI):
--   * People become friends by request + accept. Nobody can add a stranger without their consent.
--   * A 1-to-1 chat can only be started, and only sent in, between current friends.
--   * A group can only be created from your own friends list.
--   * Only members of a conversation can read it; removed/left members lose access.
-- All writes go through SECURITY DEFINER functions that read auth.uid() themselves (they never take
-- "who am I" as a parameter), so a client can't act as someone else.

CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- ============================ friendships ================================================
CREATE TABLE IF NOT EXISTS public.friendships (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  responded_at  timestamptz,
  CHECK (requester_id <> addressee_id)
);
-- one row per pair of people, whichever way round the request went
CREATE UNIQUE INDEX IF NOT EXISTS friendships_pair_uniq
  ON public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON public.friendships (requester_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON public.friendships (addressee_id, status);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.friendships FROM anon, authenticated;
GRANT SELECT ON public.friendships TO authenticated;
GRANT ALL ON public.friendships TO service_role;
DROP POLICY IF EXISTS "see your own friendships" ON public.friendships;
CREATE POLICY "see your own friendships"
  ON public.friendships FOR SELECT TO authenticated
  USING (auth.uid() IN (requester_id, addressee_id));

CREATE OR REPLACE FUNCTION private.are_friends(_a uuid, _b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.friendships f
    WHERE f.status = 'accepted'
      AND ((f.requester_id = _a AND f.addressee_id = _b) OR (f.requester_id = _b AND f.addressee_id = _a))
  );
$$;

-- Returns: sent | accepted | already_friends | already_sent | declined | not_found | limit
CREATE OR REPLACE FUNCTION public.send_friend_request(_to uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me uuid := auth.uid();
  f  public.friendships;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first' USING ERRCODE = 'P0001'; END IF;
  IF _to IS NULL OR _to = me THEN RAISE EXCEPTION 'You can''t add yourself' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _to AND username IS NOT NULL) THEN
    RETURN 'not_found';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(least(me, _to)::text || greatest(me, _to)::text, 0));

  SELECT * INTO f FROM public.friendships
  WHERE least(requester_id, addressee_id) = least(me, _to)
    AND greatest(requester_id, addressee_id) = greatest(me, _to);

  IF FOUND THEN
    IF f.status = 'accepted' THEN RETURN 'already_friends'; END IF;
    IF f.status = 'pending' AND f.requester_id = me THEN RETURN 'already_sent'; END IF;
    IF f.status = 'pending' THEN                      -- they already asked me: that's a yes
      UPDATE public.friendships SET status = 'accepted', responded_at = now() WHERE id = f.id;
      RETURN 'accepted';
    END IF;
    -- declined
    IF f.requester_id = me THEN RETURN 'declined'; END IF;   -- they said no to me: I can't keep asking
  END IF;

  IF (SELECT count(*) FROM public.friendships WHERE requester_id = me AND status = 'pending') >= 30 THEN
    RETURN 'limit';
  END IF;

  IF FOUND THEN   -- I had declined them earlier; my own request replaces that
    UPDATE public.friendships
    SET requester_id = me, addressee_id = _to, status = 'pending', created_at = now(), responded_at = NULL
    WHERE id = f.id;
  ELSE
    INSERT INTO public.friendships (requester_id, addressee_id) VALUES (me, _to);
  END IF;
  RETURN 'sent';
END;
$$;

-- Returns accepted | declined | not_found
CREATE OR REPLACE FUNCTION public.respond_friend_request(_requester uuid, _accept boolean)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := auth.uid();
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first' USING ERRCODE = 'P0001'; END IF;
  UPDATE public.friendships
  SET status = CASE WHEN _accept THEN 'accepted' ELSE 'declined' END, responded_at = now()
  WHERE addressee_id = me AND requester_id = _requester AND status = 'pending';
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  RETURN CASE WHEN _accept THEN 'accepted' ELSE 'declined' END;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_friend_request(_to uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM public.friendships
  WHERE requester_id = auth.uid() AND addressee_id = _to AND status = 'pending';
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_friend(_user uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := auth.uid();
BEGIN
  DELETE FROM public.friendships
  WHERE status = 'accepted'
    AND ((requester_id = me AND addressee_id = _user) OR (requester_id = _user AND addressee_id = me));
  RETURN FOUND;
END;
$$;

-- ============================ conversations ==============================================
CREATE TABLE IF NOT EXISTS public.conversations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type                 text NOT NULL CHECK (type IN ('dm', 'group')),
  name                 text,
  dm_key               text UNIQUE,                      -- 'idA:idB' (sorted); only for 1-to-1 chats
  created_by           uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  members_changed_at   timestamptz NOT NULL DEFAULT now(),  -- bumped on add/remove so members get a live update
  last_message_at      timestamptz,
  last_message_text    text,
  last_message_sender  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  CHECK (
    (type = 'dm'    AND dm_key IS NOT NULL AND name IS NULL) OR
    (type = 'group' AND dm_key IS NULL AND name IS NOT NULL AND char_length(btrim(name)) BETWEEN 1 AND 60)
  )
);

CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role            text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at       timestamptz NOT NULL DEFAULT now(),
  last_read_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_conv_members_user ON public.conversation_members (user_id);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id       uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content         text NOT NULL CHECK (content ~ '\S' AND char_length(content) <= 2000),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON public.chat_messages (conversation_id, created_at DESC);

CREATE OR REPLACE FUNCTION private.is_conversation_member(_cid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id = _cid AND m.user_id = auth.uid());
$$;

-- Group: any member. 1-to-1: member AND still friends with the other person.
CREATE OR REPLACE FUNCTION private.can_send_in_conversation(_cid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members me
    JOIN public.conversations c ON c.id = me.conversation_id
    WHERE me.conversation_id = _cid AND me.user_id = auth.uid()
      AND (
        c.type = 'group'
        OR EXISTS (
          SELECT 1 FROM public.conversation_members o
          WHERE o.conversation_id = _cid AND o.user_id <> auth.uid()
            AND private.are_friends(auth.uid(), o.user_id)
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION private.are_friends(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_conversation_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_send_in_conversation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_conversation_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_send_in_conversation(uuid) TO authenticated;

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.conversations, public.conversation_members, public.chat_messages FROM anon, authenticated;
GRANT SELECT ON public.conversations, public.conversation_members TO authenticated;
GRANT SELECT ON public.chat_messages TO authenticated;
GRANT INSERT (conversation_id, sender_id, content) ON public.chat_messages TO authenticated;
GRANT ALL ON public.conversations, public.conversation_members, public.chat_messages TO service_role;

DROP POLICY IF EXISTS "members see their conversations" ON public.conversations;
CREATE POLICY "members see their conversations"
  ON public.conversations FOR SELECT TO authenticated
  USING (private.is_conversation_member(id));

DROP POLICY IF EXISTS "members see who is in their conversations" ON public.conversation_members;
CREATE POLICY "members see who is in their conversations"
  ON public.conversation_members FOR SELECT TO authenticated
  USING (private.is_conversation_member(conversation_id));

DROP POLICY IF EXISTS "members read messages" ON public.chat_messages;
CREATE POLICY "members read messages"
  ON public.chat_messages FOR SELECT TO authenticated
  USING (private.is_conversation_member(conversation_id));

DROP POLICY IF EXISTS "members send messages as themselves" ON public.chat_messages;
CREATE POLICY "members send messages as themselves"
  ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND private.can_send_in_conversation(conversation_id));

-- keeps the chat list sorted and previewed, and counts your own message as read
CREATE OR REPLACE FUNCTION public.chat_messages_after_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at,
      last_message_text = left(NEW.content, 120),
      last_message_sender = NEW.sender_id
  WHERE id = NEW.conversation_id;
  UPDATE public.conversation_members
  SET last_read_at = NEW.created_at
  WHERE conversation_id = NEW.conversation_id AND user_id = NEW.sender_id;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS chat_messages_after_insert ON public.chat_messages;
CREATE TRIGGER chat_messages_after_insert AFTER INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.chat_messages_after_insert();
REVOKE ALL ON FUNCTION public.chat_messages_after_insert() FROM PUBLIC, anon, authenticated;

-- ============================ starting chats & groups ====================================
CREATE OR REPLACE FUNCTION public.start_dm(_friend uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me uuid := auth.uid();
  k  text;
  cid uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first' USING ERRCODE = 'P0001'; END IF;
  IF _friend IS NULL OR _friend = me OR NOT private.are_friends(me, _friend) THEN
    RAISE EXCEPTION 'You can only message your friends' USING ERRCODE = 'P0001';
  END IF;
  k := least(me::text, _friend::text) || ':' || greatest(me::text, _friend::text);
  PERFORM pg_advisory_xact_lock(hashtextextended(k, 0));

  SELECT id INTO cid FROM public.conversations WHERE dm_key = k;
  IF FOUND THEN RETURN cid; END IF;

  INSERT INTO public.conversations (type, dm_key, created_by) VALUES ('dm', k, me) RETURNING id INTO cid;
  INSERT INTO public.conversation_members (conversation_id, user_id) VALUES (cid, me), (cid, _friend);
  RETURN cid;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_group(_name text, _members uuid[])
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me uuid := auth.uid();
  ids uuid[];
  cid uuid;
  u uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first' USING ERRCODE = 'P0001'; END IF;
  IF _name IS NULL OR char_length(btrim(_name)) NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'Give the group a name (up to 60 characters)' USING ERRCODE = 'P0001';
  END IF;
  SELECT coalesce(array_agg(DISTINCT x), '{}') INTO ids FROM unnest(_members) AS x WHERE x IS NOT NULL AND x <> me;
  IF cardinality(ids) < 2 THEN
    RAISE EXCEPTION 'Pick at least 2 friends for a group' USING ERRCODE = 'P0001';
  END IF;
  IF cardinality(ids) > 49 THEN
    RAISE EXCEPTION 'A group can have up to 50 people' USING ERRCODE = 'P0001';
  END IF;
  FOREACH u IN ARRAY ids LOOP
    IF NOT private.are_friends(me, u) THEN
      RAISE EXCEPTION 'You can only add people from your friends list' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  INSERT INTO public.conversations (type, name, created_by) VALUES ('group', btrim(_name), me) RETURNING id INTO cid;
  INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (cid, me, 'admin');
  INSERT INTO public.conversation_members (conversation_id, user_id) SELECT cid, x FROM unnest(ids) AS x;
  RETURN cid;
END;
$$;

CREATE OR REPLACE FUNCTION private.is_group_admin(_cid uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members m JOIN public.conversations c ON c.id = m.conversation_id
    WHERE m.conversation_id = _cid AND m.user_id = _uid AND m.role = 'admin' AND c.type = 'group'
  );
$$;
REVOKE ALL ON FUNCTION private.is_group_admin(uuid, uuid) FROM PUBLIC, anon;

-- returns how many people were added
CREATE OR REPLACE FUNCTION public.add_group_members(_cid uuid, _members uuid[])
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me uuid := auth.uid();
  u uuid;
  added int := 0;
BEGIN
  IF me IS NULL OR NOT private.is_group_admin(_cid, me) THEN
    RAISE EXCEPTION 'Only a group admin can add people' USING ERRCODE = 'P0001';
  END IF;
  FOR u IN SELECT DISTINCT x FROM unnest(_members) AS x WHERE x IS NOT NULL AND x <> me LOOP
    IF NOT private.are_friends(me, u) THEN
      RAISE EXCEPTION 'You can only add people from your friends list' USING ERRCODE = 'P0001';
    END IF;
    IF (SELECT count(*) FROM public.conversation_members WHERE conversation_id = _cid) >= 50 THEN
      RAISE EXCEPTION 'A group can have up to 50 people' USING ERRCODE = 'P0001';
    END IF;
    INSERT INTO public.conversation_members (conversation_id, user_id) VALUES (_cid, u) ON CONFLICT DO NOTHING;
    IF FOUND THEN added := added + 1; END IF;
  END LOOP;
  IF added > 0 THEN UPDATE public.conversations SET members_changed_at = now() WHERE id = _cid; END IF;
  RETURN added;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_group_member(_cid uuid, _user uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := auth.uid();
BEGIN
  IF me IS NULL OR NOT private.is_group_admin(_cid, me) THEN
    RAISE EXCEPTION 'Only a group admin can remove people' USING ERRCODE = 'P0001';
  END IF;
  IF _user = me THEN RAISE EXCEPTION 'Use "Leave group" to remove yourself' USING ERRCODE = 'P0001'; END IF;
  DELETE FROM public.conversation_members WHERE conversation_id = _cid AND user_id = _user;
  IF FOUND THEN
    UPDATE public.conversations SET members_changed_at = now() WHERE id = _cid;
    RETURN true;
  END IF;
  RETURN false;
END;
$$;

-- group only. If the admin leaves, the longest-standing member becomes admin; last one out deletes the group.
CREATE OR REPLACE FUNCTION public.leave_conversation(_cid uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := auth.uid();
BEGIN
  PERFORM 1 FROM public.conversations WHERE id = _cid AND type = 'group' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'You can only leave a group' USING ERRCODE = 'P0001'; END IF;
  DELETE FROM public.conversation_members WHERE conversation_id = _cid AND user_id = me;
  IF NOT FOUND THEN RAISE EXCEPTION 'You are not in this group' USING ERRCODE = 'P0001'; END IF;

  IF NOT EXISTS (SELECT 1 FROM public.conversation_members WHERE conversation_id = _cid) THEN
    DELETE FROM public.conversations WHERE id = _cid;
    RETURN 'deleted';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.conversation_members WHERE conversation_id = _cid AND role = 'admin') THEN
    UPDATE public.conversation_members SET role = 'admin'
    WHERE (conversation_id, user_id) = (
      SELECT conversation_id, user_id FROM public.conversation_members
      WHERE conversation_id = _cid ORDER BY joined_at, user_id LIMIT 1
    );
  END IF;
  UPDATE public.conversations SET members_changed_at = now() WHERE id = _cid;
  RETURN 'left';
END;
$$;

CREATE OR REPLACE FUNCTION public.rename_group(_cid uuid, _name text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_group_admin(_cid, auth.uid()) THEN
    RAISE EXCEPTION 'Only a group admin can rename the group' USING ERRCODE = 'P0001';
  END IF;
  IF _name IS NULL OR char_length(btrim(_name)) NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'Give the group a name (up to 60 characters)' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.conversations SET name = btrim(_name), members_changed_at = now() WHERE id = _cid;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_conversation_read(_cid uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.conversation_members SET last_read_at = now()
  WHERE conversation_id = _cid AND user_id = auth.uid();
$$;

-- The chat list: one row per conversation with preview, unread count, and (for 1-to-1) the other person.
-- Groups always show; a 1-to-1 chat shows once it has a message, or if you started it.
CREATE OR REPLACE FUNCTION public.my_conversations()
RETURNS TABLE (
  id uuid, type text, name text, created_at timestamptz, members_changed_at timestamptz,
  last_message_at timestamptz, last_message_text text, last_message_sender uuid,
  unread_count int, other_user_id uuid, member_count int, my_role text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT c.id, c.type, c.name, c.created_at, c.members_changed_at,
         c.last_message_at, c.last_message_text, c.last_message_sender,
         (SELECT count(*)::int FROM public.chat_messages m
           WHERE m.conversation_id = c.id AND m.created_at > cm.last_read_at AND m.sender_id <> auth.uid()),
         (SELECT o.user_id FROM public.conversation_members o
           WHERE c.type = 'dm' AND o.conversation_id = c.id AND o.user_id <> auth.uid() LIMIT 1),
         (SELECT count(*)::int FROM public.conversation_members x WHERE x.conversation_id = c.id),
         cm.role
  FROM public.conversation_members cm
  JOIN public.conversations c ON c.id = cm.conversation_id
  WHERE cm.user_id = auth.uid()
    AND (c.type = 'group' OR c.last_message_at IS NOT NULL OR c.created_by = auth.uid())
  ORDER BY coalesce(c.last_message_at, c.created_at) DESC;
$$;

-- ============================ typing / "in this chat" presence ===========================
-- Adds topic  typing:<conversation_id>  (members only) to the presence authorisation.
CREATE OR REPLACE FUNCTION private.can_use_presence_topic(_topic text)
RETURNS boolean
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  IF _topic = 'lobby' THEN RETURN true; END IF;
  IF _topic ~ '^room:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
    RETURN private.is_channel_member(substring(_topic from 6)::uuid);
  END IF;
  IF _topic ~ '^typing:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
    RETURN private.is_conversation_member(substring(_topic from 8)::uuid);
  END IF;
  RETURN false;
END;
$$;

-- ============================ permissions & realtime =====================================
REVOKE ALL ON FUNCTION
  public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid), public.remove_friend(uuid),
  public.start_dm(uuid), public.create_group(text, uuid[]), public.add_group_members(uuid, uuid[]),
  public.remove_group_member(uuid, uuid), public.leave_conversation(uuid), public.rename_group(uuid, text),
  public.mark_conversation_read(uuid), public.my_conversations()
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid), public.remove_friend(uuid),
  public.start_dm(uuid), public.create_group(text, uuid[]), public.add_group_members(uuid, uuid[]),
  public.remove_group_member(uuid, uuid), public.leave_conversation(uuid), public.rename_group(uuid, text),
  public.mark_conversation_read(uuid), public.my_conversations()
TO authenticated;

-- Live updates. conversation_members is deliberately NOT published: Realtime can't RLS-filter
-- DELETE events, so publishing it would leak who left which conversation. Membership changes reach
-- people through conversations.members_changed_at instead.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['friendships', 'conversations', 'chat_messages'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;
