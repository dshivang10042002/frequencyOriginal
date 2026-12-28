drop policy "Users can leave, owners and moderators can remove" on public.channel_members;
create policy "Users can leave, owners and moderators can remove" on public.channel_members
for delete to authenticated using (
  (user_id = (select auth.uid()) and role <> 'owner' and not is_banned)
  or (user_id <> (select auth.uid()) and role <> 'owner' and private.has_channel_role(channel_id, array['owner','moderator'])));

revoke update on public.channel_members from anon, authenticated;
grant update (is_banned) on public.channel_members to authenticated;
drop policy "Owners and moderators can manage members" on public.channel_members;
create policy "Owners and moderators can manage members" on public.channel_members
for update to authenticated
using (user_id <> (select auth.uid()) and role <> 'owner' and private.has_channel_role(channel_id, array['owner','moderator']))
with check (role <> 'owner' and private.has_channel_role(channel_id, array['owner','moderator']));

-- clients can no longer choose is_verified; it just mirrors completed onboarding
create function private.guard_verified() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon','authenticated') then new.is_verified := new.username is not null; end if;
  return new;
end $$;
create trigger profiles_guard_verified before insert or update on public.profiles
for each row execute function private.guard_verified();

create table public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id));
create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 500),
  created_at timestamptz not null default now());
alter table public.user_blocks enable row level security;
alter table public.user_reports enable row level security;
create policy "own blocks" on public.user_blocks for all to authenticated
using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));
create policy "file own report" on public.user_reports for insert to authenticated
with check (reporter_id = (select auth.uid()));

create function private.is_blocked(_a uuid, _b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks where (blocker_id=_a and blocked_id=_b) or (blocker_id=_b and blocked_id=_a)) $$;

-- blocking also ends the friendship, which stops DMs
create function private.after_block() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships where (requester_id=new.blocker_id and addressee_id=new.blocked_id)
    or (requester_id=new.blocked_id and addressee_id=new.blocker_id);
  return new;
end $$;
create trigger user_blocks_cleanup after insert on public.user_blocks for each row execute function private.after_block();

create function private.guard_friendship() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_blocked(new.requester_id, new.addressee_id) then
    raise exception 'You can''t add this person' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger friendships_guard_block before insert or update on public.friendships for each row execute function private.guard_friendship();

-- Duo never pairs blocked users
do $$
declare d text := pg_get_functiondef('private.duo_try_pair(uuid)'::regprocedure);
        n text;
begin
  n := replace(d, 'AND q.mode = me.mode', 'AND q.mode = me.mode AND NOT private.is_blocked(_user_id, q.user_id)');
  if n = d then raise exception 'duo_try_pair not patched'; end if;
  execute n;
end $$;
