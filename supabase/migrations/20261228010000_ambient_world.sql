create policy "world_receive" on realtime.messages for select to authenticated
using (extension in ('presence','broadcast') and (select realtime.topic()) in ('world:study','world:chill','world:gaming','world:music'));
create policy "world_send" on realtime.messages for insert to authenticated
with check (extension in ('presence','broadcast') and (select realtime.topic()) in ('world:study','world:chill','world:gaming','world:music'));
