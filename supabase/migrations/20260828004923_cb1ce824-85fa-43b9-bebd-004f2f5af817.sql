REVOKE ALL ON FUNCTION public.is_channel_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_channel_role(uuid, uuid, text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_banned_from_channel(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.add_channel_owner() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_channel_member_count() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_frequency_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_frequency_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;