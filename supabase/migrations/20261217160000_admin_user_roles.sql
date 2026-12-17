-- ACM Student Chapter — UET New Campus
-- Database-backed Role-Based Access Control (RBAC) for /admin, replacing
-- static/env email allowlists with per-user roles & sponsor scoping.

create table if not exists public.admin_user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  email text not null unique check (email = lower(btrim(email)) and btrim(email) <> ''),
  role text not null check (
    role in ('super_admin', 'treasurer', 'registration_desk', 'sponsor_viewer')
  ),
  display_name text,
  sponsored_game_ids text[] not null default '{}',
  active boolean not null default true,
  granted_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_user_roles_sponsor_scope_check check (
    role = 'sponsor_viewer' or cardinality(sponsored_game_ids) = 0
  )
);

create index if not exists admin_user_roles_role_active_idx
  on public.admin_user_roles (role, active);

drop trigger if exists admin_user_roles_set_updated_at on public.admin_user_roles;
create trigger admin_user_roles_set_updated_at
  before update on public.admin_user_roles
  for each row execute function public.set_updated_at();

alter table public.admin_user_roles enable row level security;

revoke all on table public.admin_user_roles from anon, authenticated;
grant select, insert, update, delete on table public.admin_user_roles to service_role;

-- Zero-hardcoded-email bootstrap backfill for existing Supabase Auth users
insert into public.admin_user_roles (user_id, email, role, active, granted_by)
select u.id, lower(btrim(u.email)), 'super_admin', true, 'migration-bootstrap'
from auth.users u
where u.email is not null and btrim(u.email) <> ''
on conflict (email) do update
  set user_id = coalesce(public.admin_user_roles.user_id, excluded.user_id);

comment on table public.admin_user_roles is
  'Role assignments and optional sponsored-game scopes for authenticated /admin console users.';
comment on column public.admin_user_roles.role is
  'RBAC role: super_admin, treasurer, registration_desk, or sponsor_viewer.';
comment on column public.admin_user_roles.sponsored_game_ids is
  'When non-empty for sponsor_viewer, narrows visible sponsored games to this list; empty means all sponsored games.';
