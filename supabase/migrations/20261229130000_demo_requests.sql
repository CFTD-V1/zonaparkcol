-- ZonaParkCol · Solicitudes de demo desde la landing
--
-- Cualquier visitante (rol anon) puede crear una solicitud con los datos de
-- contacto. No puede leer, editar ni borrar solicitudes: eso queda para el
-- panel de plataforma (service_role) y para el futuro módulo de onboarding.

create type public.demo_request_status as enum ('new', 'contacted', 'converted', 'discarded');

create table public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  parking_name text not null check (char_length(btrim(parking_name)) between 2 and 120),
  city text not null default 'Neiva' check (char_length(btrim(city)) between 2 and 80),
  whatsapp text not null check (whatsapp ~ '^\+?[0-9][0-9 -]{6,19}$'),
  sede_count smallint not null default 1 check (sede_count between 1 and 500),
  message text check (message is null or char_length(message) <= 600),
  status public.demo_request_status not null default 'new'
);

comment on table public.demo_requests is
  'Solicitudes de demo enviadas desde la landing. Inserción pública (anon), lectura solo servidor.';

create index demo_requests_created_at_idx on public.demo_requests (created_at desc);
create index demo_requests_status_idx on public.demo_requests (status);

create trigger demo_requests_set_updated_at
  before update on public.demo_requests
  for each row execute function private.set_updated_at();

alter table public.demo_requests enable row level security;

-- Inserción pública. Los privilegios por columna impiden fijar status, id o fechas.
create policy "demo_requests_insert_public"
  on public.demo_requests for insert
  to anon, authenticated
  with check (true);

revoke all on table public.demo_requests from public, anon, authenticated;

grant insert (name, parking_name, city, whatsapp, sede_count, message)
  on public.demo_requests to anon, authenticated;

grant all on table public.demo_requests to service_role;
