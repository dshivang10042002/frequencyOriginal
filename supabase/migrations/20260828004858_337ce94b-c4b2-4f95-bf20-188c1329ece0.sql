-- Channels ("frequencies")
CREATE TABLE public.channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  frequency_code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  topic_tag text,
  language text NOT NULL DEFAULT 'hinglish',
  is_private boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_count integer NOT NULL DEFAULT 0,
  max_members integer NOT NULL DEFAULT 50,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.channel_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner','moderator','member')),
  is_banned boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel_id, user_id)
);

CREATE INDEX idx_channels_public ON public.channels (is_private, created_at DESC);
CREATE INDEX idx_channels_language ON public.channels (language);
CREATE INDEX idx_channel_members_user ON public.channel_members (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.channels TO authenticated;
GRANT ALL ON public.channels TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.channel_members TO authenticated;
GRANT ALL ON public.channel_members TO service_role;

-- Helper functions (security definer to avoid recursive RLS)
CREATE OR REPLACE FUNCTION public.is_channel_member(_channel_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.channel_members
    WHERE channel_id = _channel_id AND user_id = _user_id AND is_banned = false
  );
$$;

CREATE OR REPLACE FUNCTION public.has_channel_role(_channel_id uuid, _user_id uuid, _roles text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.channel_members
    WHERE channel_id = _channel_id AND user_id = _user_id
      AND is_banned = false AND role = ANY(_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_banned_from_channel(_channel_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.channel_members
    WHERE channel_id = _channel_id AND user_id = _user_id AND is_banned = true
  );
$$;

-- Frequency code generation with collision check
CREATE OR REPLACE FUNCTION public.generate_frequency_code()
RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  candidate text;
  tries int := 0;
BEGIN
  LOOP
    candidate := to_char(80 + floor(random() * 28)::int, 'FM999') || '.' || floor(random() * 10)::int;
    IF NOT EXISTS (SELECT 1 FROM public.channels WHERE frequency_code = candidate) THEN
      RETURN candidate;
    END IF;
    tries := tries + 1;
    IF tries > 40 THEN
      candidate := to_char(80 + floor(random() * 28)::int, 'FM999') || '.'
        || floor(random() * 10)::int || '-' || substr(md5(random()::text), 1, 4);
      IF NOT EXISTS (SELECT 1 FROM public.channels WHERE frequency_code = candidate) THEN
        RETURN candidate;
      END IF;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_frequency_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.frequency_code IS NULL OR btrim(NEW.frequency_code) = '' THEN
    NEW.frequency_code := public.generate_frequency_code();
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE public.channels ALTER COLUMN frequency_code DROP NOT NULL;

CREATE TRIGGER channels_set_frequency_code
  BEFORE INSERT ON public.channels
  FOR EACH ROW EXECUTE FUNCTION public.set_frequency_code();

CREATE TRIGGER channels_updated_at
  BEFORE UPDATE ON public.channels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Creator becomes owner automatically (security definer bypasses member insert policy)
CREATE OR REPLACE FUNCTION public.add_channel_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.channel_members (channel_id, user_id, role)
  VALUES (NEW.id, NEW.created_by, 'owner')
  ON CONFLICT (channel_id, user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER channels_add_owner
  AFTER INSERT ON public.channels
  FOR EACH ROW EXECUTE FUNCTION public.add_channel_owner();

-- Maintain member_count
CREATE OR REPLACE FUNCTION public.sync_channel_member_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  target uuid := COALESCE(NEW.channel_id, OLD.channel_id);
BEGIN
  UPDATE public.channels c
  SET member_count = (
    SELECT count(*) FROM public.channel_members m
    WHERE m.channel_id = target AND m.is_banned = false
  )
  WHERE c.id = target;
  RETURN NULL;
END;
$$;

CREATE TRIGGER channel_members_count
  AFTER INSERT OR UPDATE OR DELETE ON public.channel_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_channel_member_count();

-- RLS
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channel_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public channels are viewable, private only by members"
  ON public.channels FOR SELECT TO authenticated
  USING (is_private = false OR public.is_channel_member(id, auth.uid()));

CREATE POLICY "Users can create channels they own"
  ON public.channels FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "Owners can update their channel"
  ON public.channels FOR UPDATE TO authenticated
  USING (public.has_channel_role(id, auth.uid(), ARRAY['owner']))
  WITH CHECK (public.has_channel_role(id, auth.uid(), ARRAY['owner']));

CREATE POLICY "Owners can delete their channel"
  ON public.channels FOR DELETE TO authenticated
  USING (public.has_channel_role(id, auth.uid(), ARRAY['owner']));

CREATE POLICY "Members can view membership of their channels"
  ON public.channel_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_channel_member(channel_id, auth.uid()));

CREATE POLICY "Users can join public channels themselves"
  ON public.channel_members FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND role = 'member'
    AND is_banned = false
    AND NOT public.is_banned_from_channel(channel_id, auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.channels c
      WHERE c.id = channel_id
        AND c.is_private = false
        AND c.member_count < c.max_members
    )
  );

CREATE POLICY "Owners and moderators can manage members"
  ON public.channel_members FOR UPDATE TO authenticated
  USING (public.has_channel_role(channel_id, auth.uid(), ARRAY['owner','moderator']))
  WITH CHECK (public.has_channel_role(channel_id, auth.uid(), ARRAY['owner','moderator']));

CREATE POLICY "Users can leave, owners and moderators can remove"
  ON public.channel_members FOR DELETE TO authenticated
  USING (
    (user_id = auth.uid() AND role <> 'owner')
    OR public.has_channel_role(channel_id, auth.uid(), ARRAY['owner','moderator'])
  );