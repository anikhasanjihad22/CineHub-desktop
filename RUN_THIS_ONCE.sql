-- CineHub: Supabase setup for project bqcttwgojanboncuqtqp
-- Supabase Dashboard -> SQL Editor -> New query -> paste -> Run

-- 1) profiles (login-er por role check hoy ekhan theke)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'user',
  created_at timestamptz not null default now()
);

-- 2) servers
create table if not exists public.cinehub_servers (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  source_url text not null,
  manifest_url text,
  provider_value text,
  logo_url text,
  position int not null default 0,
  enabled boolean not null default true,
  hidden_providers text[] default '{}',
  created_at timestamptz not null default now()
);

-- 3) app settings (Live TV links)
create table if not exists public.app_settings (
  key text primary key,
  value text
);

-- 4) naya user signup korle auto profile toiri
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- already ache emon user der jonno profile backfill
insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- 5) admin check helper (RLS recursion e na porar jonno)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- 6) RLS
alter table public.profiles enable row level security;
alter table public.cinehub_servers enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles for select using (auth.uid() = id);

-- user nijer display_name/avatar change korte pare, kintu role na (role niche trigger e lock kora)
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.lock_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end $$;
drop trigger if exists lock_role_trg on public.profiles;
create trigger lock_role_trg before update on public.profiles
  for each row execute function public.lock_role();

drop policy if exists "servers read" on public.cinehub_servers;
create policy "servers read" on public.cinehub_servers for select using (true);
drop policy if exists "servers admin write" on public.cinehub_servers;
create policy "servers admin write" on public.cinehub_servers for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "settings read" on public.app_settings;
create policy "settings read" on public.app_settings for select using (true);
drop policy if exists "settings admin write" on public.app_settings;
create policy "settings admin write" on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

-- 7) NIJEKE ADMIN BANAO: email ta bodlao, tarpor ei line run koro
-- update public.profiles set role = 'admin'
-- where id = (select id from auth.users where email = 'tomar-email@example.com');
