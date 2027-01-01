create table public.music_taste (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  genres text[] not null default '{}' check (cardinality(genres) <= 8 and char_length(array_to_string(genres, '')) <= 200),
  artists text[] not null default '{}' check (cardinality(artists) <= 10 and char_length(array_to_string(artists, '')) <= 400),
  visible boolean not null default false,
  updated_at timestamptz not null default now());
alter table public.music_taste enable row level security;
revoke all on public.music_taste from anon, authenticated;
grant select, insert, update, delete on public.music_taste to authenticated;
create policy "own taste" on public.music_taste for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "shared taste" on public.music_taste for select to authenticated
using (visible and not private.is_blocked((select auth.uid()), user_id));
