create table public.ambient_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 40),
  description text not null default '' check (char_length(description) <= 140),
  category text not null check (category in ('study','chill','night','gaming','music')),
  kind text not null check (kind in ('quick','community')),
  visibility text not null check (visibility in ('public','friends','invite')),
  voice_enabled boolean not null default true,
  text_enabled boolean not null default true,
  closed boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now());
create table public.ambient_room_codes (
  room_id uuid primary key references public.ambient_rooms(id) on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text,'-',''));
create table public.ambient_room_members (
  room_id uuid not null references public.ambient_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (room_id, user_id));

create function private.can_enter_ambient(_room text, _user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select _user is not null and (_room in ('study','chill','night','gaming','music') or exists (
    select 1 from public.ambient_rooms r where r.id::text = _room and not r.closed
      and (r.expires_at is null or r.expires_at > now())
      and not private.is_blocked(_user, r.owner_id)
      and (r.owner_id = _user or r.visibility = 'public'
        or exists (select 1 from public.ambient_room_members m where m.room_id = r.id and m.user_id = _user)
        or (r.visibility = 'friends' and exists (select 1 from public.friendships f where f.status = 'accepted'
          and ((f.requester_id = _user and f.addressee_id = r.owner_id) or (f.addressee_id = _user and f.requester_id = r.owner_id))))))) $$;

alter table public.ambient_rooms enable row level security;
alter table public.ambient_room_codes enable row level security;
alter table public.ambient_room_members enable row level security;
revoke all on public.ambient_rooms, public.ambient_room_codes, public.ambient_room_members from anon, authenticated;
grant select on public.ambient_rooms, public.ambient_room_codes to authenticated;
grant update (closed) on public.ambient_rooms to authenticated;
create policy "see enterable" on public.ambient_rooms for select to authenticated
using (owner_id = (select auth.uid()) or private.can_enter_ambient(id::text, (select auth.uid())));
create policy "owner closes" on public.ambient_rooms for update to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner reads code" on public.ambient_room_codes for select to authenticated
using (exists (select 1 from public.ambient_rooms r where r.id = room_id and r.owner_id = (select auth.uid())));

create function public.create_ambient_room(_name text, _description text, _category text, _kind text, _visibility text, _voice boolean, _text boolean)
returns public.ambient_rooms language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r public.ambient_rooms;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if (select count(*) from public.ambient_rooms where owner_id = uid and not closed
      and (expires_at is null or expires_at > now())) >= 2 then
    raise exception 'You already have 2 open rooms. Close one first.'; end if;
  if exists (select 1 from public.ambient_rooms where owner_id = uid and created_at > now() - interval '1 minute') then
    raise exception 'Wait a minute before creating another room.'; end if;
  if _kind = 'community' and not exists (select 1 from public.profiles where id = uid and created_at < now() - interval '7 days') then
    raise exception 'Community rooms need an account at least 7 days old.'; end if;
  insert into public.ambient_rooms (owner_id,name,description,category,kind,visibility,voice_enabled,text_enabled,expires_at)
  values (uid,btrim(_name),btrim(_description),_category,_kind,_visibility,_voice,_text,
    case when _kind = 'quick' then now() + interval '3 hours' end) returning * into r;
  insert into public.ambient_room_codes (room_id) values (r.id);
  return r;
end $$;

create function public.join_ambient_room(_code text) returns public.ambient_rooms
language plpgsql security definer set search_path = '' as $$
declare r public.ambient_rooms;
begin
  select a.* into r from public.ambient_rooms a join public.ambient_room_codes c on c.room_id = a.id
  where c.code = _code and not a.closed and (a.expires_at is null or a.expires_at > now());
  if r.id is null or auth.uid() is null or private.is_blocked(auth.uid(), r.owner_id) then
    raise exception 'This invite is no longer valid'; end if;
  insert into public.ambient_room_members values (r.id, auth.uid()) on conflict do nothing;
  return r;
end $$;

create function public.ambient_access(_room text, _user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_enter_ambient(_room, _user)
    and not exists (select 1 from public.ambient_rooms where id::text = _room and not voice_enabled) $$;

revoke execute on function public.create_ambient_room(text,text,text,text,text,boolean,boolean), public.join_ambient_room(text), public.ambient_access(text,uuid) from public, anon, authenticated;
grant execute on function public.create_ambient_room(text,text,text,text,text,boolean,boolean), public.join_ambient_room(text) to authenticated;
grant execute on function public.ambient_access(text,uuid) to service_role;

alter table public.ambient_messages drop constraint ambient_messages_room_check;
alter policy "read recent unblocked" on public.ambient_messages using (created_at > now() - interval '24 hours'
  and private.can_enter_ambient(room, (select auth.uid())) and not private.is_blocked((select auth.uid()), user_id));
alter policy "send own" on public.ambient_messages with check (user_id = (select auth.uid())
  and private.can_enter_ambient(room, (select auth.uid()))
  and not exists (select 1 from public.ambient_rooms r where r.id::text = room and not r.text_enabled));
alter policy "world_receive" on realtime.messages using (extension in ('presence','broadcast')
  and (select realtime.topic()) like 'world:%' and private.can_enter_ambient(substr((select realtime.topic()), 7), (select auth.uid())));
alter policy "world_send" on realtime.messages with check (extension in ('presence','broadcast')
  and (select realtime.topic()) like 'world:%' and private.can_enter_ambient(substr((select realtime.topic()), 7), (select auth.uid())));
