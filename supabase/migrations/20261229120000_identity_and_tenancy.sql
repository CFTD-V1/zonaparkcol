-- ZonaParkCol · Fundación de identidad y multi-tenancy
-- Semana 1 / Sprint 0
--
-- Conceptos:
--   tenant: cliente/dueño de uno o más parqueaderos (cuenta de facturación)
--   sede:   parqueadero físico que pertenece a un tenant
--   membership: vínculo entre un usuario de Auth y un tenant/sede con un rol
--   platform_admin: administrador de ZonaParkCol (acceso vía servidor, auditado)

create schema if not exists private;

create type public.member_role as enum ('owner', 'admin', 'cashier');
create type public.tenant_status as enum ('trial', 'active', 'suspended', 'cancelled');

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  legal_name text,
  contact_name text,
  contact_email text check (
    contact_email is null
    or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  contact_phone text,
  status public.tenant_status not null default 'trial',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.tenants is 'Cliente/dueño de uno o más parqueaderos.';
comment on column public.tenants.status is 'Estado comercial del tenant; el cobro vive en suscripciones (Sprint 3).';

create table public.sedes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  address text not null check (char_length(btrim(address)) >= 5),
  city text not null default 'Neiva' check (char_length(btrim(city)) >= 2),
  department text not null default 'Huila' check (char_length(btrim(department)) >= 2),
  timezone text not null default 'America/Bogota',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sedes_tenant_name_key unique (tenant_id, name),
  constraint sedes_id_tenant_key unique (id, tenant_id)
);

comment on table public.sedes is 'Parqueadero físico. Un tenant puede tener varias sedes.';

create index sedes_tenant_id_idx on public.sedes (tenant_id);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Perfil público mínimo del usuario autenticado.';

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  sede_id uuid,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint memberships_sede_tenant_fkey
    foreign key (sede_id, tenant_id)
    references public.sedes (id, tenant_id)
    on delete cascade,
  constraint memberships_cashier_requires_sede
    check (role <> 'cashier' or sede_id is not null)
);

comment on table public.memberships is
  'Rol de un usuario dentro de un tenant. sede_id NULL = acceso a todas las sedes del tenant (owner/admin).';
comment on column public.memberships.sede_id is
  'Sede específica para roles operativos como cashier. NULL para owner/admin de todo el tenant.';

create unique index memberships_tenant_user_sede_key
  on public.memberships (tenant_id, user_id, coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid));

create index memberships_user_id_idx on public.memberships (user_id);
create index memberships_sede_id_idx on public.memberships (sede_id);

create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.platform_admins is
  'Administradores de la plataforma. No otorga acceso directo por RLS a datos de tenants: el servidor usa service_role tras verificar este rol y audita el acceso.';

-- ---------------------------------------------------------------------------
-- Funciones auxiliares (schema private, no expuesto por la API)
-- ---------------------------------------------------------------------------

create or replace function private.is_tenant_member(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.tenant_id = p_tenant_id
      and m.user_id = (select auth.uid())
      and m.active
  );
$$;

create or replace function private.is_tenant_admin(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.tenant_id = p_tenant_id
      and m.user_id = (select auth.uid())
      and m.active
      and m.role in ('owner', 'admin')
  );
$$;

create or replace function private.is_tenant_owner(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.tenant_id = p_tenant_id
      and m.user_id = (select auth.uid())
      and m.active
      and m.role = 'owner'
  );
$$;

create or replace function private.is_sede_member(p_sede_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    join public.sedes s on s.tenant_id = m.tenant_id
    where s.id = p_sede_id
      and m.user_id = (select auth.uid())
      and m.active
      and (m.sede_id is null or m.sede_id = s.id)
  );
$$;

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins pa
    where pa.user_id = (select auth.uid())
  );
$$;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    new.email
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger tenants_set_updated_at
  before update on public.tenants
  for each row execute function private.set_updated_at();

create trigger sedes_set_updated_at
  before update on public.sedes
  for each row execute function private.set_updated_at();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger memberships_set_updated_at
  before update on public.memberships
  for each row execute function private.set_updated_at();

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.tenants enable row level security;
alter table public.sedes enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.platform_admins enable row level security;

-- profiles: cada usuario ve y edita solo su propio perfil.
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- tenants: los miembros ven su tenant; solo el owner lo edita.
create policy "tenants_select_members"
  on public.tenants for select
  to authenticated
  using (private.is_tenant_member(id));

create policy "tenants_update_owner"
  on public.tenants for update
  to authenticated
  using (private.is_tenant_owner(id))
  with check (private.is_tenant_owner(id));

-- sedes: cada miembro ve sus sedes; owner/admin administran las sedes del tenant.
create policy "sedes_select_members"
  on public.sedes for select
  to authenticated
  using (private.is_sede_member(id));

create policy "sedes_insert_tenant_admin"
  on public.sedes for insert
  to authenticated
  with check (private.is_tenant_admin(tenant_id));

create policy "sedes_update_tenant_admin"
  on public.sedes for update
  to authenticated
  using (private.is_tenant_admin(tenant_id))
  with check (private.is_tenant_admin(tenant_id));

create policy "sedes_delete_tenant_admin"
  on public.sedes for delete
  to authenticated
  using (private.is_tenant_admin(tenant_id));

-- memberships: el usuario ve su membresía; owner/admin ven las de su tenant.
-- Solo el owner puede crear, editar o eliminar membresías.
create policy "memberships_select_own_or_admin"
  on public.memberships for select
  to authenticated
  using (user_id = (select auth.uid()) or private.is_tenant_admin(tenant_id));

create policy "memberships_insert_owner"
  on public.memberships for insert
  to authenticated
  with check (private.is_tenant_owner(tenant_id));

create policy "memberships_update_owner"
  on public.memberships for update
  to authenticated
  using (private.is_tenant_owner(tenant_id))
  with check (private.is_tenant_owner(tenant_id));

create policy "memberships_delete_owner"
  on public.memberships for delete
  to authenticated
  using (private.is_tenant_owner(tenant_id));

-- platform_admins: el usuario solo puede verificar su propia fila.
-- La gestión de administradores es exclusivamente por service_role.
create policy "platform_admins_select_own"
  on public.platform_admins for select
  to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Privilegios (defensa en profundidad: grants explícitos + RLS)
-- ---------------------------------------------------------------------------

revoke all on schema private from public;
grant usage on schema private to authenticated, service_role, supabase_auth_admin;

revoke all on all functions in schema private from public, anon;
grant execute on function private.is_tenant_member(uuid) to authenticated, service_role;
grant execute on function private.is_tenant_admin(uuid) to authenticated, service_role;
grant execute on function private.is_tenant_owner(uuid) to authenticated, service_role;
grant execute on function private.is_sede_member(uuid) to authenticated, service_role;
grant execute on function private.is_platform_admin() to authenticated, service_role;
grant execute on function private.set_updated_at() to authenticated, service_role;
grant execute on function private.handle_new_user() to supabase_auth_admin, service_role;

revoke all on table
  public.tenants,
  public.sedes,
  public.profiles,
  public.memberships,
  public.platform_admins
from public, anon, authenticated;

grant select, update on public.tenants to authenticated;
grant select, insert, update, delete on public.sedes to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.memberships to authenticated;
grant select on public.platform_admins to authenticated;

grant all on table
  public.tenants,
  public.sedes,
  public.profiles,
  public.memberships,
  public.platform_admins
to service_role;
