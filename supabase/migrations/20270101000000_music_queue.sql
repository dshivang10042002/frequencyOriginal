create table public.music_queue (
  id uuid primary key default gen_random_uuid(),
  room text not null,
  added_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('youtube','spotify')),
  ref text not null check ((kind = 'youtube' and ref ~ '^[A-Za-z0-9_-]{11}$') or (kind = 'spotify' and ref ~ '^(track|album|playlist)/[A-Za-z0-9]{22}$')),
  title text not null check (char_length(title) between 1 and 150),
  approved boolean not null default false,
  created_at timestamptz not null default now());
create table public.music_votes (
  track_id uuid not null references public.music_queue(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (track_id, user_id));
create index on public.music_queue (room, created_at);
alter table public.music_queue enable row level security;
alter table public.music_votes enable row level security;
revoke all on public.music_queue, public.music_votes from anon, authenticated;
grant select, delete on public.music_queue, public.music_votes to authenticated;
grant insert (room, kind, ref, title), update (approved) on public.music_queue to authenticated;
grant insert (track_id) on public.music_votes to authenticated;

create function private.is_room_host(_room text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ambient_rooms where id::text = _room and owner_id = auth.uid()) $$;
create policy "see queue" on public.music_queue for select to authenticated using (
  private.can_enter_ambient(room, (select auth.uid())) and not private.is_blocked((select auth.uid()), added_by));
create policy "add" on public.music_queue for insert to authenticated with check (added_by = (select auth.uid()) and private.can_enter_ambient(room, (select auth.uid())));
create policy "host approves" on public.music_queue for update to authenticated using (private.is_room_host(room)) with check (private.is_room_host(room));
create policy "remove" on public.music_queue for delete to authenticated using (added_by = (select auth.uid()) or private.is_room_host(room));
create policy "see votes" on public.music_votes for select to authenticated using (exists (select 1 from public.music_queue q where q.id = track_id));
create policy "vote" on public.music_votes for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.music_queue q where q.id = track_id and q.approved));
create policy "unvote" on public.music_votes for delete to authenticated using (user_id = (select auth.uid()));

-- rooms with a host need approval; official rooms have none
create function private.queue_rules() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.added_by::text));
  if (select count(*) from public.music_queue where room = new.room and added_by = new.added_by) >= 20 then
    raise exception 'You can queue up to 20 songs' using errcode = 'P0001'; end if;
  new.approved := not exists (select 1 from public.ambient_rooms where id::text = new.room and owner_id <> new.added_by);
  return new;
end $$;
create trigger queue_rules before insert on public.music_queue for each row execute function private.queue_rules();
