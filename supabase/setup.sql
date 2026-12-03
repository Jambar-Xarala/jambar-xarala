create table if not exists public.team_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.team_profiles (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  position text not null,
  bio text not null default '',
  cv_url text,
  linkedin_url text,
  portfolio_url text,
  avatar_path text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_settings (
  id integer primary key check (id = 1),
  cover_path text,
  updated_at timestamptz not null default now()
);

insert into public.team_settings (id)
values (1)
on conflict (id) do nothing;

create or replace function public.is_team_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.team_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_team_admin() from public;
grant execute on function public.is_team_admin() to authenticated;

alter table public.team_admins enable row level security;
alter table public.team_profiles enable row level security;
alter table public.team_settings enable row level security;

drop policy if exists "Admins can read their own team role" on public.team_admins;
create policy "Admins can read their own team role"
  on public.team_admins for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Anyone can read team profiles" on public.team_profiles;
create policy "Anyone can read team profiles"
  on public.team_profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "Team admins can insert profiles" on public.team_profiles;
create policy "Team admins can insert profiles"
  on public.team_profiles for insert
  to authenticated
  with check ((select public.is_team_admin()));

drop policy if exists "Team admins can update profiles" on public.team_profiles;
create policy "Team admins can update profiles"
  on public.team_profiles for update
  to authenticated
  using ((select public.is_team_admin()))
  with check ((select public.is_team_admin()));

drop policy if exists "Team admins can delete profiles" on public.team_profiles;
create policy "Team admins can delete profiles"
  on public.team_profiles for delete
  to authenticated
  using ((select public.is_team_admin()));

drop policy if exists "Anyone can read team settings" on public.team_settings;
create policy "Anyone can read team settings"
  on public.team_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Team admins can update team settings" on public.team_settings;
create policy "Team admins can update team settings"
  on public.team_settings for update
  to authenticated
  using ((select public.is_team_admin()))
  with check ((select public.is_team_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'team-media',
  'team-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can read team media" on storage.objects;
create policy "Anyone can read team media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'team-media');

drop policy if exists "Team admins can upload team media" on storage.objects;
create policy "Team admins can upload team media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'team-media' and (select public.is_team_admin()));

drop policy if exists "Team admins can update team media" on storage.objects;
create policy "Team admins can update team media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'team-media' and (select public.is_team_admin()))
  with check (bucket_id = 'team-media' and (select public.is_team_admin()));

drop policy if exists "Team admins can delete team media" on storage.objects;
create policy "Team admins can delete team media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'team-media' and (select public.is_team_admin()));

grant select on public.team_profiles, public.team_settings to anon, authenticated;
grant insert, update, delete on public.team_profiles, public.team_settings to authenticated;
grant select on public.team_admins to authenticated;
