REVOKE ALL ON TABLE public.channels FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.channel_members FROM anon, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.channels TO authenticated;
GRANT ALL ON TABLE public.channels TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.channel_members TO authenticated;
GRANT ALL ON TABLE public.channel_members TO service_role;