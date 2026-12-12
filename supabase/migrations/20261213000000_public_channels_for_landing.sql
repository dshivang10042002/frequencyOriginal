-- Lets the landing page (visitors who are not signed in) list PUBLIC channels.
--
-- The `channels` table stays locked to signed-in users. This function is the only door for
-- anonymous visitors and it returns just the columns the card needs: no creator id, no private
-- channels, no Duo rooms.
CREATE OR REPLACE FUNCTION public.list_public_channels(_limit int DEFAULT 12)
RETURNS TABLE (
  id uuid,
  name text,
  description text,
  language text,
  topic_tag text,
  frequency_code text,
  member_count int,
  max_members int,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT c.id, c.name, c.description, c.language, c.topic_tag, c.frequency_code,
         c.member_count, c.max_members, c.created_at
  FROM public.channels c
  WHERE c.is_private = false
    AND c.is_duo = false
  ORDER BY c.member_count DESC, c.created_at DESC
  LIMIT least(greatest(coalesce(_limit, 12), 1), 24);
$$;

REVOKE ALL ON FUNCTION public.list_public_channels(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_public_channels(int) TO anon, authenticated, service_role;
