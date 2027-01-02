-- ZonaParkCol · Esquema de operación de caja
-- Sprint 1 · issues #3 (esquema/RLS) y #6 (cupos)
--
-- Principios:
--   · Dinero en enteros COP (integer) con restricciones CHECK >= 0.
--   · Fechas en timestamptz UTC; las vigencias de mensualidad son fechas locales
--     de America/Bogota.
--   · Las tarifas se congelan en el ticket al entrar (snapshot JSONB + tarifa_id).
--   · Turnos cerrados, tickets cerrados y pagos son inmutables por trigger.
--   · Las escrituras transaccionales de caja se hacen por RPC security definer
--     (migración siguiente); a authenticated solo se le conceden lecturas y la
--     administración de catálogos.

-- ---------------------------------------------------------------------------
-- Tipos y columnas nuevas en sedes
-- ---------------------------------------------------------------------------

create type public.estado_turno as enum ('abierto', 'cerrado');
create type public.estado_ticket as enum ('abierto', 'cerrado');
create type public.metodo_pago as enum ('efectivo', 'transferencia', 'otro', 'mensualidad');
create type public.tipo_movimiento_caja as enum ('cobro', 'devolucion', 'ajuste');

alter table public.sedes
  add column capacidad_total integer
    check (capacidad_total is null or capacidad_total between 1 and 100000),
  add column permite_sobrecupo boolean not null default false;

comment on column public.sedes.capacidad_total is
  'Cupo total de vehículos estacionados simultáneamente. NULL = sin límite configurado.';
comment on column public.sedes.permite_sobrecupo is
  'Si es true, el dueño/administrador autoriza registrar entradas por encima de la capacidad (se advierte en caja).';

-- ---------------------------------------------------------------------------
-- Catálogos por sede: tipos de vehículo, tarifas y mensualidades
-- ---------------------------------------------------------------------------

create table public.tipos_vehiculo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  sede_id uuid not null,
  codigo text not null check (codigo ~ '^[a-z0-9_]{2,30}$'),
  nombre text not null check (char_length(btrim(nombre)) between 2 and 60),
  capacidad integer check (capacidad is null or capacidad between 1 and 100000),
  activo boolean not null default true,
  orden smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tipos_vehiculo_sede_tenant_fkey
    foreign key (sede_id, tenant_id)
    references public.sedes (id, tenant_id)
    on delete cascade,
  constraint tipos_vehiculo_sede_codigo_key unique (sede_id, codigo),
  constraint tipos_vehiculo_id_sede_key unique (id, sede_id)
);

comment on table public.tipos_vehiculo is
  'Tipos de vehículo configurados por sede (carro, moto, camioneta, etc.) con cupo opcional por tipo.';

create index tipos_vehiculo_sede_id_idx on public.tipos_vehiculo (sede_id);
create index tipos_vehiculo_tenant_id_idx on public.tipos_vehiculo (tenant_id);

create table public.tarifas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  sede_id uuid not null,
  tipo_vehiculo_id uuid not null,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 80),
  precio_primer_tramo_cop integer not null
    check (precio_primer_tramo_cop between 0 and 1000000000),
  minutos_primer_tramo integer not null
    check (minutos_primer_tramo between 1 and 525600),
  precio_tramo_siguiente_cop integer not null
    check (precio_tramo_siguiente_cop between 0 and 1000000000),
  minutos_tramo_siguiente integer not null
    check (minutos_tramo_siguiente between 1 and 525600),
  minutos_gracia integer not null default 0
    check (minutos_gracia between 0 and 525600),
  vigente_desde timestamptz not null default now(),
  vigente_hasta timestamptz,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tarifas_sede_tenant_fkey
    foreign key (sede_id, tenant_id)
    references public.sedes (id, tenant_id)
    on delete cascade,
  constraint tarifas_tipo_sede_fkey
    foreign key (tipo_vehiculo_id, sede_id)
    references public.tipos_vehiculo (id, sede_id)
    on delete cascade,
  constraint tarifas_vigencia_coherente
    check (vigente_hasta is null or vigente_hasta > vigente_desde),
  constraint tarifas_id_sede_key unique (id, sede_id)
);

comment on table public.tarifas is
  'Reglas de cobro en enteros COP por sede y tipo de vehículo. El ticket guarda una copia congelada al entrar.';

create index tarifas_busqueda_idx
  on public.tarifas (sede_id, tipo_vehiculo_id, activa, vigente_desde desc);
create index tarifas_tenant_id_idx on public.tarifas (tenant_id);

create table public.mensualidades (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  sede_id uuid not null,
  placa text not null check (placa ~ '^[A-Z0-9]{4,10}$'),
  titular text check (titular is null or char_length(btrim(titular)) between 2 and 120),
  vigente_desde date not null,
  vigente_hasta date not null,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mensualidades_sede_tenant_fkey
    foreign key (sede_id, tenant_id)
    references public.sedes (id, tenant_id)
    on delete cascade,
  constraint mensualidades_vigencia_coherente check (vigente_hasta >= vigente_desde)
);

comment on table public.mensualidades is
  'Mensualidades mínimas por sede y placa. La vigencia se evalúa por día calendario en America/Bogota.';

create unique index mensualidades_activa_por_placa_key
  on public.mensualidades (sede_id, placa)
  where activa;
create index mensualidades_sede_id_idx on public.mensualidades (sede_id);

-- ---------------------------------------------------------------------------
-- Turnos, tickets y pagos
-- ---------------------------------------------------------------------------

create table public.turnos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  sede_id uuid not null,
  cajero_id uuid not null references auth.users (id) on delete restrict,
  abierto_at timestamptz not null default now(),
  base_efectivo_cop integer not null check (base_efectivo_cop >= 0),
  estado public.estado_turno not null default 'abierto',
  client_operation_id uuid not null unique default gen_random_uuid(),

  -- Campos de cierre: NULL mientras el turno está abierto.
  cerrado_at timestamptz,
  cerrado_por uuid references auth.users (id) on delete restrict,
  cierre_client_operation_id uuid,
  contado_efectivo_cop integer check (contado_efectivo_cop is null or contado_efectivo_cop >= 0),
  contado_transferencia_cop integer
    check (contado_transferencia_cop is null or contado_transferencia_cop >= 0),
  contado_otro_cop integer check (contado_otro_cop is null or contado_otro_cop >= 0),
  esperado_efectivo_cop integer,
  esperado_transferencia_cop integer,
  esperado_otro_cop integer,
  diferencia_efectivo_cop integer,
  diferencia_transferencia_cop integer,
  diferencia_otro_cop integer,
  total_vehiculos integer check (total_vehiculos is null or total_vehiculos >= 0),
  total_mensualidades integer check (total_mensualidades is null or total_mensualidades >= 0),
  total_ventas_cop integer check (total_ventas_cop is null or total_ventas_cop >= 0),
  observacion text check (observacion is null or char_length(observacion) <= 600),
  autorizo_tickets_abiertos boolean not null default false,
  motivo_autorizacion text
    check (motivo_autorizacion is null or char_length(btrim(motivo_autorizacion)) between 3 and 300),

  constraint turnos_sede_tenant_fkey
    foreign key (sede_id, tenant_id)
    references public.sedes (id, tenant_id)
    on delete cascade,
  constraint turnos_id_sede_key unique (id, sede_id),
  constraint turnos_cierre_coherente check (
    (
      estado = 'abierto'
      and cerrado_at is null
      and cerrado_por is null
      and cierre_client_operation_id is null
      and contado_efectivo_cop is null
      and contado_transferencia_cop is null
      and contado_otro_cop is null
      and esperado_efectivo_cop is null
      and esperado_transferencia_cop is null
      and esperado_otro_cop is null
      and diferencia_efectivo_cop is null
      and diferencia_transferencia_cop is null
      and diferencia_otro_cop is null
      and total_vehiculos is null
      and total_mensualidades is null
      and total_ventas_cop is null
      and observacion is null
      and autorizo_tickets_abiertos = false
      and motivo_autorizacion is null
    )
    or (
      estado = 'cerrado'
      and cerrado_at is not null
      and cerrado_at >= abierto_at
      and cerrado_por is not null
      and cierre_client_operation_id is not null
      and contado_efectivo_cop is not null
      and contado_transferencia_cop is not null
      and contado_otro_cop is not null
      and esperado_efectivo_cop is not null
      and esperado_transferencia_cop is not null
      and esperado_otro_cop is not null
      and diferencia_efectivo_cop = contado_efectivo_cop - esperado_efectivo_cop
      and diferencia_transferencia_cop = contado_transferencia_cop - esperado_transferencia_cop
      and diferencia_otro_cop = contado_otro_cop - esperado_otro_cop
      and total_vehiculos is not null
      and total_mensualidades is not null
      and total_ventas_cop is not null
      and (
        (
          diferencia_efectivo_cop = 0
          and diferencia_transferencia_cop = 0
          and diferencia_otro_cop = 0
        )
        or char_length(btrim(coalesce(observacion, ''))) > 0
      )
      and (
        (
          autorizo_tickets_abiertos = true
          and motivo_autorizacion is not null
          and char_length(btrim(motivo_autorizacion)) >= 3
        )
        or (autorizo_tickets_abiertos = false and motivo_autorizacion is null)
      )
    )
  )
);

comment on table public.turnos is
  'Turno de caja por sede. Solo puede existir uno abierto por sede; al cerrarse guarda arqueo y totales inmutables.';

create unique index turnos_un_abierto_por_sede_key
  on public.turnos (sede_id)
  where estado = 'abierto';
create index turnos_sede_abierto_at_idx on public.turnos (sede_id, abierto_at desc);
create index turnos_cajero_id_idx on public.turnos (cajero_id);

-- Arqueo a ciegas: el conteo físico se registra una sola vez, antes de que el servidor revele
-- el esperado al cajero. Queda fijo (append-only) y cerrar_turno lo usa tal cual.
create table public.turno_conteos (
  turno_id uuid primary key,
  tenant_id uuid not null,
  sede_id uuid not null,
  contado_efectivo_cop integer not null
    check (contado_efectivo_cop between 0 and 2000000000),
  contado_transferencia_cop integer not null
    check (contado_transferencia_cop between 0 and 2000000000),
  contado_otro_cop integer not null check (contado_otro_cop between 0 and 2000000000),
  registrado_por uuid not null references auth.users (id) on delete restrict,
  registrado_at timestamptz not null default now(),
  client_operation_id uuid not null unique,

  constraint turno_conteos_turno_sede_fkey
    foreign key (turno_id, sede_id)
    references public.turnos (id, sede_id)
    on delete cascade,
  constraint turno_conteos_sede_tenant_fkey
    foreign key (sede_id, tenant_id)
    references public.sedes (id, tenant_id)
    on delete cascade
);

comment on table public.turno_conteos is
  'Conteo físico del arqueo a ciegas: uno por turno, registrado antes de ver el esperado e inmutable.';

create index turno_conteos_sede_id_idx on public.turno_conteos (sede_id);
create index turno_conteos_registrado_por_idx on public.turno_conteos (registrado_por);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  -- Consecutivo por sede (#1, #2, …). El trigger tickets_asignar_numero lo asigna siempre
  -- (ignora cualquier valor enviado); el default solo evita exigirlo al insertar.
  numero bigint not null default 0 check (numero > 0),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  sede_id uuid not null,
  turno_entrada_id uuid not null,
  turno_salida_id uuid,
  tipo_vehiculo_id uuid not null,
  tarifa_id uuid not null references public.tarifas (id) on delete restrict,
  placa text not null check (placa ~ '^[A-Z0-9]{4,10}$'),
  tarifa jsonb not null,
  entrada_at timestamptz not null,
  salida_at timestamptz,
  estado public.estado_ticket not null default 'abierto',
  duracion_minutos integer check (duracion_minutos is null or duracion_minutos >= 0),
  total_cop integer check (total_cop is null or total_cop >= 0),
  total_calculado_cop integer check (total_calculado_cop is null or total_calculado_cop >= 0),
  es_mensualidad boolean not null default false,
  motivo_excepcion text
    check (motivo_excepcion is null or char_length(btrim(motivo_excepcion)) between 3 and 300),
  client_operation_id uuid not null unique,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),

  constraint tickets_sede_tenant_fkey
    foreign key (sede_id, tenant_id)
    references public.sedes (id, tenant_id)
    on delete restrict,
  constraint tickets_tipo_sede_fkey
    foreign key (tipo_vehiculo_id, sede_id)
    references public.tipos_vehiculo (id, sede_id)
    on delete restrict,
  constraint tickets_turno_entrada_sede_fkey
    foreign key (turno_entrada_id, sede_id)
    references public.turnos (id, sede_id)
    on delete restrict,
  constraint tickets_turno_salida_sede_fkey
    foreign key (turno_salida_id, sede_id)
    references public.turnos (id, sede_id)
    on delete restrict,
  constraint tickets_id_sede_key unique (id, sede_id),
  constraint tickets_sede_numero_key unique (sede_id, numero),
  constraint tickets_tarifa_snapshot_check check (
    jsonb_typeof(tarifa) = 'object'
    and tarifa ? 'precio_primer_tramo_cop'
    and tarifa ? 'minutos_primer_tramo'
    and tarifa ? 'precio_tramo_siguiente_cop'
    and tarifa ? 'minutos_tramo_siguiente'
    and tarifa ? 'minutos_gracia'
  ),
  constraint tickets_cierre_coherente check (
    (
      estado = 'abierto'
      and salida_at is null
      and turno_salida_id is null
      and duracion_minutos is null
      and total_cop is null
      and total_calculado_cop is null
      and es_mensualidad = false
      and motivo_excepcion is null
    )
    or (
      estado = 'cerrado'
      and salida_at is not null
      and salida_at >= entrada_at
      and turno_salida_id is not null
      and duracion_minutos is not null
      and total_cop is not null
      and total_calculado_cop is not null
      and (not es_mensualidad or total_cop = 0)
      and (
        total_cop = total_calculado_cop
        or (
          motivo_excepcion is not null
          and char_length(btrim(motivo_excepcion)) >= 3
        )
      )
    )
  )
);

comment on table public.tickets is
  'Ticket de vehículo. Guarda la tarifa congelada al entrar; al cerrar registra total y hora de salida.';

-- Numeración de tiquetes por sede. Una secuencia global expondría a cada cliente el volumen
-- de toda la plataforma y haría que el primer tiquete de una sede no fuera el #1.
-- El contador vive en `private` (no expuesto por la API) y se incrementa en la misma
-- transacción que el insert: si la entrada falla, el número se revierte (sin huecos), y dos
-- cajas simultáneas se serializan sobre la fila del contador (sin duplicados).
create table private.sede_ticket_contadores (
  sede_id uuid primary key references public.sedes (id) on delete cascade,
  ultimo_numero bigint not null default 0 check (ultimo_numero >= 0)
);

create or replace function private.asignar_numero_ticket()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.sede_ticket_contadores as c (sede_id, ultimo_numero)
  values (new.sede_id, 1)
  on conflict (sede_id) do update set ultimo_numero = c.ultimo_numero + 1
  returning c.ultimo_numero into new.numero;

  return new;
end;
$$;

create unique index tickets_placa_abierta_por_sede_key
  on public.tickets (sede_id, placa)
  where estado = 'abierto';
create index tickets_sede_estado_idx on public.tickets (sede_id, estado);
create index tickets_turno_entrada_idx on public.tickets (turno_entrada_id);
create index tickets_turno_salida_idx on public.tickets (turno_salida_id);
create index tickets_sede_entrada_idx on public.tickets (sede_id, entrada_at desc);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  sede_id uuid not null,
  turno_id uuid not null,
  ticket_id uuid,
  tipo_movimiento public.tipo_movimiento_caja not null default 'cobro',
  metodo public.metodo_pago not null,
  monto_cop integer not null check (monto_cop >= 0),
  recibido_cop integer check (recibido_cop is null or recibido_cop >= 0),
  cambio_cop integer check (cambio_cop is null or cambio_cop >= 0),
  referencia text check (referencia is null or char_length(referencia) <= 80),
  client_operation_id uuid not null unique,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),

  constraint pagos_sede_tenant_fkey
    foreign key (sede_id, tenant_id)
    references public.sedes (id, tenant_id)
    on delete restrict,
  constraint pagos_turno_sede_fkey
    foreign key (turno_id, sede_id)
    references public.turnos (id, sede_id)
    on delete restrict,
  constraint pagos_ticket_sede_fkey
    foreign key (ticket_id, sede_id)
    references public.tickets (id, sede_id)
    on delete restrict,
  constraint pagos_cobro_ticket_check check (tipo_movimiento <> 'cobro' or ticket_id is not null),
  constraint pagos_efectivo_check check (
    metodo <> 'efectivo'
    or (
      monto_cop = 0
      and (
        (recibido_cop is null and cambio_cop is null)
        or (
          recibido_cop is not null
          and recibido_cop >= 0
          and cambio_cop = recibido_cop - monto_cop
        )
      )
    )
    or (
      monto_cop > 0
      and recibido_cop is not null
      and recibido_cop >= monto_cop
      and cambio_cop = recibido_cop - monto_cop
    )
  ),
  constraint pagos_no_efectivo_check check (
    metodo = 'efectivo'
    or (recibido_cop is null and cambio_cop is null)
  ),
  constraint pagos_mensualidad_check check (
    metodo <> 'mensualidad'
    or (monto_cop = 0 and tipo_movimiento = 'cobro')
  )
);

comment on table public.pagos is
  'Movimientos de caja (cobros, devoluciones y ajustes) con idempotencia por client_operation_id. Inmutables.';

create index pagos_turno_id_idx on public.pagos (turno_id);
create index pagos_ticket_id_idx on public.pagos (ticket_id);
create index pagos_sede_created_at_idx on public.pagos (sede_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers de autorización y triggers de dominio
-- ---------------------------------------------------------------------------

create or replace function private.is_active_tenant_admin(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    join public.tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant_id
      and m.user_id = (select auth.uid())
      and m.active
      and m.role in ('owner', 'admin')
      and t.status in ('trial', 'active')
  );
$$;

comment on function private.is_active_tenant_admin(uuid) is
  'Owner/admin activo de un tenant en estado trial/active. Bloquea cambios de administración cuando hay suspensión por mora.';

create or replace function private.turnos_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception using
      errcode = 'ZP021',
      message = 'Los turnos no se pueden eliminar; el cierre de caja es inmutable.';
  end if;

  if old.estado = 'cerrado' then
    raise exception using
      errcode = 'ZP021',
      message = 'Un turno cerrado no se puede modificar ni eliminar.';
  end if;

  if new.estado <> 'cerrado' then
    raise exception using
      errcode = 'ZP021',
      message = 'Un turno abierto solo puede cerrarse mediante la función cerrar_turno.';
  end if;

  if new.id is distinct from old.id
    or new.tenant_id is distinct from old.tenant_id
    or new.sede_id is distinct from old.sede_id
    or new.cajero_id is distinct from old.cajero_id
    or new.abierto_at is distinct from old.abierto_at
    or new.base_efectivo_cop is distinct from old.base_efectivo_cop
    or new.client_operation_id is distinct from old.client_operation_id then
    raise exception using
      errcode = 'ZP021',
      message = 'No se pueden modificar los datos de apertura del turno.';
  end if;

  return new;
end;
$$;

create or replace function private.turno_conteos_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = 'ZP021',
    message = 'El conteo del arqueo ya quedó registrado y no se puede modificar ni eliminar.';
end;
$$;

create or replace function private.tickets_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception using
      errcode = 'ZP022',
      message = 'Los tickets no se pueden eliminar; usa el cierre con pago.';
  end if;

  if old.estado = 'cerrado' then
    raise exception using
      errcode = 'ZP022',
      message = 'Un ticket cerrado no se puede modificar ni eliminar.';
  end if;

  if new.estado <> 'cerrado' then
    raise exception using
      errcode = 'ZP022',
      message = 'Un ticket abierto solo puede cerrarse mediante la función registrar_salida.';
  end if;

  if new.id is distinct from old.id
    or new.numero is distinct from old.numero
    or new.tenant_id is distinct from old.tenant_id
    or new.sede_id is distinct from old.sede_id
    or new.turno_entrada_id is distinct from old.turno_entrada_id
    or new.tipo_vehiculo_id is distinct from old.tipo_vehiculo_id
    or new.tarifa_id is distinct from old.tarifa_id
    or new.placa is distinct from old.placa
    or new.tarifa is distinct from old.tarifa
    or new.entrada_at is distinct from old.entrada_at
    or new.client_operation_id is distinct from old.client_operation_id
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at then
    raise exception using
      errcode = 'ZP022',
      message = 'No se pueden modificar los datos congelados del ticket al entrar.';
  end if;

  return new;
end;
$$;

create or replace function private.pagos_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = 'ZP022',
    message = 'Los pagos y movimientos de caja no se pueden modificar ni eliminar.';
end;
$$;

create trigger tipos_vehiculo_set_updated_at
  before update on public.tipos_vehiculo
  for each row execute function private.set_updated_at();

create trigger tarifas_set_updated_at
  before update on public.tarifas
  for each row execute function private.set_updated_at();

create trigger mensualidades_set_updated_at
  before update on public.mensualidades
  for each row execute function private.set_updated_at();

create trigger turnos_immutable_guard
  before update or delete on public.turnos
  for each row execute function private.turnos_immutable();

create trigger turno_conteos_immutable_guard
  before update or delete on public.turno_conteos
  for each row execute function private.turno_conteos_immutable();

create trigger tickets_asignar_numero
  before insert on public.tickets
  for each row execute function private.asignar_numero_ticket();

create trigger tickets_immutable_guard
  before update or delete on public.tickets
  for each row execute function private.tickets_immutable();

create trigger pagos_immutable_guard
  before update or delete on public.pagos
  for each row execute function private.pagos_immutable();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.tipos_vehiculo enable row level security;
alter table public.tarifas enable row level security;
alter table public.mensualidades enable row level security;
alter table public.turnos enable row level security;
alter table public.tickets enable row level security;
alter table public.pagos enable row level security;
alter table public.turno_conteos enable row level security;

-- Catálogos: lectura para miembros de la sede; escritura solo para owner/admin
-- de un tenant activo (no suspendido). Los cajeros no configuran tarifas ni cupos.
create policy "tipos_vehiculo_select_members"
  on public.tipos_vehiculo for select
  to authenticated
  using (private.is_sede_member(sede_id));

create policy "tipos_vehiculo_insert_active_admin"
  on public.tipos_vehiculo for insert
  to authenticated
  with check (private.is_active_tenant_admin(tenant_id));

create policy "tipos_vehiculo_update_active_admin"
  on public.tipos_vehiculo for update
  to authenticated
  using (private.is_active_tenant_admin(tenant_id))
  with check (private.is_active_tenant_admin(tenant_id));

create policy "tarifas_select_members"
  on public.tarifas for select
  to authenticated
  using (private.is_sede_member(sede_id));

create policy "tarifas_insert_active_admin"
  on public.tarifas for insert
  to authenticated
  with check (private.is_active_tenant_admin(tenant_id));

create policy "tarifas_update_active_admin"
  on public.tarifas for update
  to authenticated
  using (private.is_active_tenant_admin(tenant_id))
  with check (private.is_active_tenant_admin(tenant_id));

create policy "mensualidades_select_members"
  on public.mensualidades for select
  to authenticated
  using (private.is_sede_member(sede_id));

create policy "mensualidades_insert_active_admin"
  on public.mensualidades for insert
  to authenticated
  with check (private.is_active_tenant_admin(tenant_id));

create policy "mensualidades_update_active_admin"
  on public.mensualidades for update
  to authenticated
  using (private.is_active_tenant_admin(tenant_id))
  with check (private.is_active_tenant_admin(tenant_id));

-- Operación: lectura para miembros de la sede. Las escrituras solo ocurren por
-- funciones RPC security definer (o service_role para soporte/pruebas).
create policy "turnos_select_members"
  on public.turnos for select
  to authenticated
  using (private.is_sede_member(sede_id));

create policy "tickets_select_members"
  on public.tickets for select
  to authenticated
  using (private.is_sede_member(sede_id));

create policy "pagos_select_members"
  on public.pagos for select
  to authenticated
  using (private.is_sede_member(sede_id));

-- Sin políticas de escritura: el conteo solo se inserta con registrar_conteo_turno.
create policy "turno_conteos_select_members"
  on public.turno_conteos for select
  to authenticated
  using (private.is_sede_member(sede_id));

-- Endurecimiento de sedes: la configuración de cupos solo la cambia un admin
-- de tenant activo (no suspendido).
drop policy "sedes_insert_tenant_admin" on public.sedes;
drop policy "sedes_update_tenant_admin" on public.sedes;
drop policy "sedes_delete_tenant_admin" on public.sedes;

create policy "sedes_insert_tenant_admin"
  on public.sedes for insert
  to authenticated
  with check (private.is_active_tenant_admin(tenant_id));

create policy "sedes_update_tenant_admin"
  on public.sedes for update
  to authenticated
  using (private.is_active_tenant_admin(tenant_id))
  with check (private.is_active_tenant_admin(tenant_id));

create policy "sedes_delete_tenant_admin"
  on public.sedes for delete
  to authenticated
  using (private.is_active_tenant_admin(tenant_id));

-- ---------------------------------------------------------------------------
-- Privilegios
-- ---------------------------------------------------------------------------

revoke all on function private.is_active_tenant_admin(uuid) from public, anon;
grant execute on function private.is_active_tenant_admin(uuid) to authenticated, service_role;

revoke all on function private.turnos_immutable() from public, anon, authenticated;
revoke all on function private.tickets_immutable() from public, anon, authenticated;
revoke all on function private.asignar_numero_ticket() from public, anon, authenticated;
revoke all on table private.sede_ticket_contadores from public, anon, authenticated;
revoke all on function private.pagos_immutable() from public, anon, authenticated;
revoke all on function private.turno_conteos_immutable() from public, anon, authenticated;

-- El dueño puede editar los datos de contacto de su tenant, pero no su estado
-- comercial (evita que un tenant suspendido se reactive a sí mismo).
revoke update on table public.tenants from authenticated;
grant update (name, legal_name, contact_name, contact_email, contact_phone)
  on table public.tenants to authenticated;

revoke all on table
  public.tipos_vehiculo,
  public.tarifas,
  public.mensualidades,
  public.turnos,
  public.tickets,
  public.pagos,
  public.turno_conteos
from public, anon, authenticated;

grant select on table
  public.tipos_vehiculo,
  public.tarifas,
  public.mensualidades,
  public.turnos,
  public.tickets,
  public.pagos,
  public.turno_conteos
to authenticated;

grant insert, update on table
  public.tipos_vehiculo,
  public.tarifas,
  public.mensualidades
to authenticated;

grant all on table
  public.tipos_vehiculo,
  public.tarifas,
  public.mensualidades,
  public.turnos,
  public.tickets,
  public.pagos,
  public.turno_conteos
to service_role;

grant usage, select on all sequences in schema public to service_role;
