DROP POLICY "Public channels are viewable, private only by members" ON public.channels;
CREATE POLICY "Public channels are viewable, private only by members"
  ON public.channels FOR SELECT TO authenticated
  USING (is_private = false OR created_by = auth.uid() OR private.is_channel_member(id));