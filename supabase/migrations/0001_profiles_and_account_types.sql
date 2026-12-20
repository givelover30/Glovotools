-- Foundational auth: one profile row per Supabase auth user, with an account_type
-- (personal | business | admin). Guests have no row here at all — they are simply
-- unauthenticated visitors and are unaffected by anything in this migration.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  account_type text not null default 'personal' check (account_type in ('personal', 'business', 'admin')),
  full_name text,
  company_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Base table privilege: required in addition to RLS, or PostgREST returns "permission denied"
-- for every request regardless of policy. No insert/delete grant — rows are only created by
-- the trigger below (SECURITY DEFINER), and there is no delete UI in this phase.
grant select, update on public.profiles to authenticated;

-- Users can see only their own profile.
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

-- Users can update only their own profile row (account_type mutation is blocked separately below).
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- No insert/delete policy for regular users: rows are created only by the trigger below.

-- Auto-create a profile when someone signs up. account_type is read from signup metadata
-- but restricted to personal/business — "admin" can never be self-assigned at signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  requested_type text := coalesce(new.raw_user_meta_data->>'account_type', 'personal');
  safe_type text;
begin
  if requested_type in ('personal', 'business') then
    safe_type := requested_type;
  else
    safe_type := 'personal';
  end if;

  insert into public.profiles (id, account_type, full_name, company_name)
  values (
    new.id,
    safe_type,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'company_name'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block account_type changes made through the normal app API (anon/authenticated roles).
-- Changes made via the service_role key or directly in the Supabase SQL editor (where the
-- JWT role claim is absent or 'service_role') are still allowed — that is the trusted path
-- for provisioning an admin account.
create or replace function public.prevent_account_type_escalation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.account_type is distinct from old.account_type then
    if auth.role() in ('authenticated', 'anon') then
      raise exception 'account_type cannot be changed through the application API';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_profile_account_type_change on public.profiles;
create trigger on_profile_account_type_change
  before update on public.profiles
  for each row execute function public.prevent_account_type_escalation();
