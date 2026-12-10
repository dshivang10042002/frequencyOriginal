CREATE OR REPLACE FUNCTION public.join_channel_by_code(_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ch public.channels;
  uid uuid := auth.uid();
  existing public.channel_members;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('status', 'unauthenticated');
  END IF;

  SELECT * INTO ch FROM public.channels
  WHERE lower(frequency_code) = lower(btrim(_code)) LIMIT 1;

  IF ch.id IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT * INTO existing FROM public.channel_members
  WHERE channel_id = ch.id AND user_id = uid;

  IF existing.id IS NOT NULL THEN
    IF existing.is_banned THEN
      RETURN jsonb_build_object('status', 'banned');
    END IF;
    RETURN jsonb_build_object(
      'status', 'already_member',
      'channel_id', ch.id,
      'name', ch.name,
      'frequency_code', ch.frequency_code
    );
  END IF;

  IF ch.member_count >= ch.max_members THEN
    RETURN jsonb_build_object('status', 'full');
  END IF;

  INSERT INTO public.channel_members (channel_id, user_id, role)
  VALUES (ch.id, uid, 'member');

  RETURN jsonb_build_object(
    'status', 'joined',
    'channel_id', ch.id,
    'name', ch.name,
    'frequency_code', ch.frequency_code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.join_channel_by_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_channel_by_code(text) TO authenticated;