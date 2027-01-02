-- Pruebas de RLS, grants y aislamiento para el esquema de caja.
-- Cubre: dueño de otro tenant, cajero de otra sede, anon, outsider,
-- configuración de tarifas/cupos y tenant suspendido.

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, private;

select plan(40);

-- ---------------------------------------------------------------------------
-- Fixtures (como postgres, que bypassa RLS)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'owner-a@caja.local', '{"full_name":"Owner A"}'),
  ('22222222-2222-2222-2222-222222222222', 'admin-a@caja.local', '{"full_name":"Admin A"}'),
  ('33333333-3333-3333-3333-333333333333', 'cashier-a1@caja.local', '{"full_name":"Cashier A1"}'),
  ('34444444-4444-4444-4444-444444444444', 'cashier-a2@caja.local', '{"full_name":"Cashier A2"}'),
  ('44444444-4444-4444-4444-444444444444', 'owner-b@caja.local', '{"full_name":"Owner B"}'),
  ('66666666-6666-6666-6666-666666666666', 'outsider@caja.local', '{"full_name":"Outsider"}');

insert into public.tenants (id, name, status) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Parqueadero A', 'trial'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Parqueadero B', 'trial');

insert into public.sedes (id, tenant_id, name, address, capacidad_total) values
  ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sede A1', 'Calle 1 # 1-01', 10),
  ('a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sede A2', 'Calle 2 # 2-02', 10),
  ('b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Sede B1', 'Carrera 3 # 3-03', 10);

insert into public.memberships (tenant_id, sede_id, user_id, role) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, '11111111-1111-1111-1111-111111111111', 'owner'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, '22222222-2222-2222-2222-222222222222', 'admin'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', '33333333-3333-3333-3333-333333333333', 'cashier'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', '34444444-4444-4444-4444-444444444444', 'cashier'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', null, '44444444-4444-4444-4444-444444444444', 'owner');

insert into public.tipos_vehiculo (id, tenant_id, sede_id, codigo, nombre, capacidad, orden) values
  ('a1111111-1111-4111-8111-111111110001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'carro', 'Carro', 8, 1),
  ('a2111111-1111-4111-8111-111111110001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', 'carro', 'Carro', 8, 1),
  ('b1111111-1111-4111-8111-111111110001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', 'carro', 'Carro', 8, 1);

insert into public.tarifas (
  id, tenant_id, sede_id, tipo_vehiculo_id, nombre,
  precio_primer_tramo_cop, minutos_primer_tramo,
  precio_tramo_siguiente_cop, minutos_tramo_siguiente,
  vigente_desde
) values
  ('a1111111-1111-4111-8111-111111111001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'a1111111-1111-4111-8111-111111110001', 'Hora o fracción', 3500, 60, 3500, 60, '2026-01-01T00:00:00Z'),
  ('a2111111-1111-4111-8111-111111111001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', 'a2111111-1111-4111-8111-111111110001', 'Hora o fracción', 3500, 60, 3500, 60, '2026-01-01T00:00:00Z'),
  ('b1111111-1111-4111-8111-111111111001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', 'b1111111-1111-4111-8111-111111110001', 'Hora o fracción', 3000, 60, 3000, 60, '2026-01-01T00:00:00Z');

insert into public.mensualidades (
  id, tenant_id, sede_id, placa, vigente_desde, vigente_hasta
) values
  ('a1111111-1111-4111-8111-111111112001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'MNU111', '2026-01-01', '2030-12-31'),
  ('b1111111-1111-4111-8111-111111112001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', 'MNB111', '2026-01-01', '2030-12-31');

insert into public.turnos (id, tenant_id, sede_id, cajero_id, abierto_at, base_efectivo_cop, client_operation_id) values
  ('a1111111-1111-4111-8111-111111113001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', '33333333-3333-3333-3333-333333333333', now() - interval '3 hours', 100000, 'a1111111-1111-4111-8111-111111114001'),
  ('a2111111-1111-4111-8111-111111113001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', '34444444-4444-4444-4444-444444444444', now() - interval '3 hours', 100000, 'a2111111-1111-4111-8111-111111114001'),
  ('b1111111-1111-4111-8111-111111113001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', '44444444-4444-4444-4444-444444444444', now() - interval '3 hours', 50000, 'b1111111-1111-4111-8111-111111114001');

insert into public.tickets (
  id, tenant_id, sede_id, turno_entrada_id, turno_salida_id,
  tipo_vehiculo_id, tarifa_id, placa, tarifa,
  entrada_at, salida_at, estado, duracion_minutos, total_cop, total_calculado_cop,
  client_operation_id, created_by
) values
  (
    'a1111111-1111-4111-8111-111111115001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'a1111111-1111-4111-8111-111111113001',
    'a1111111-1111-4111-8111-111111113001', 'a1111111-1111-4111-8111-111111110001',
    'a1111111-1111-4111-8111-111111111001', 'RLA111',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":0}',
    now() - interval '2 hours', now() - interval '1 hour', 'cerrado', 60, 3500, 3500,
    'a1111111-1111-4111-8111-111111116001', '33333333-3333-3333-3333-333333333333'
  ),
  (
    'a2111111-1111-4111-8111-111111115001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', 'a2111111-1111-4111-8111-111111113001',
    'a2111111-1111-4111-8111-111111113001', 'a2111111-1111-4111-8111-111111110001',
    'a2111111-1111-4111-8111-111111111001', 'RLA222',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":0}',
    now() - interval '2 hours', now() - interval '1 hour', 'cerrado', 60, 3500, 3500,
    'a2111111-1111-4111-8111-111111116001', '34444444-4444-4444-4444-444444444444'
  ),
  (
    'b1111111-1111-4111-8111-111111115001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', 'b1111111-1111-4111-8111-111111113001',
    null, 'b1111111-1111-4111-8111-111111110001',
    'b1111111-1111-4111-8111-111111111001', 'RLB111',
    '{"precio_primer_tramo_cop":3000,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3000,"minutos_tramo_siguiente":60,"minutos_gracia":0}',
    now() - interval '30 minutes', null, 'abierto', null, null, null,
    'b1111111-1111-4111-8111-111111116001', '44444444-4444-4444-4444-444444444444'
  );

insert into public.pagos (
  id, tenant_id, sede_id, turno_id, ticket_id, tipo_movimiento, metodo,
  monto_cop, recibido_cop, cambio_cop, client_operation_id, created_by
) values
  ('a1111111-1111-4111-8111-111111117001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'a1111111-1111-4111-8111-111111113001', 'a1111111-1111-4111-8111-111111115001', 'cobro', 'efectivo', 3500, 5000, 1500, 'a1111111-1111-4111-8111-111111118001', '33333333-3333-3333-3333-333333333333'),
  ('a2111111-1111-4111-8111-111111117001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', 'a2111111-1111-4111-8111-111111113001', 'a2111111-1111-4111-8111-111111115001', 'cobro', 'transferencia', 3500, null, null, 'a2111111-1111-4111-8111-111111118001', '34444444-4444-4444-4444-444444444444');

-- 1. Todas las tablas nuevas tienen RLS habilitado.
select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('tipos_vehiculo', 'tarifas', 'mensualidades', 'turnos', 'tickets', 'pagos', 'turno_conteos')
      and c.relrowsecurity
  ),
  7,
  'las siete tablas de caja tienen RLS habilitado'
);

-- ---------------------------------------------------------------------------
-- Owner del tenant B (aislamiento total)
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '44444444-4444-4444-4444-444444444444', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select is((select count(*)::int from public.tipos_vehiculo), 1, 'owner B solo ve sus tipos de vehículo');
select is((select count(*)::int from public.tarifas), 1, 'owner B solo ve sus tarifas');
select is((select count(*)::int from public.mensualidades), 1, 'owner B solo ve sus mensualidades');
select is((select count(*)::int from public.turnos), 1, 'owner B solo ve sus turnos');
select is((select count(*)::int from public.tickets), 1, 'owner B solo ve sus tickets');
select is((select count(*)::int from public.pagos), 0, 'owner B no ve pagos de otro tenant');

with actualizadas as (
  update public.tarifas
  set precio_primer_tramo_cop = 1
  where id = 'a1111111-1111-4111-8111-111111111001'
  returning 1
)
select is((select count(*)::int from actualizadas), 0, 'owner B no puede actualizar tarifas del tenant A');

select throws_ok(
  $$ insert into public.tipos_vehiculo (tenant_id, sede_id, codigo, nombre)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'pirata', 'Tipo pirata') $$,
  '42501',
  null,
  'owner B no puede crear tipos de vehículo en el tenant A'
);

select throws_ok(
  $$ insert into public.mensualidades (tenant_id, sede_id, placa, vigente_desde, vigente_hasta)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'PIR999', '2026-01-01', '2030-12-31') $$,
  '42501',
  null,
  'owner B no puede crear mensualidades en el tenant A'
);

reset role;

select is(
  (select precio_primer_tramo_cop from public.tarifas where id = 'a1111111-1111-4111-8111-111111111001'),
  3500,
  'la tarifa del tenant A permanece intacta tras el intento de owner B'
);

-- ---------------------------------------------------------------------------
-- Cashier A1 (solo su sede, sin permisos de administración)
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '33333333-3333-3333-3333-333333333333', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select is((select count(*)::int from public.tipos_vehiculo), 1, 'cashier A1 solo ve tipos de su sede');
select is((select count(*)::int from public.tarifas), 1, 'cashier A1 solo ve tarifas de su sede');
select is((select count(*)::int from public.mensualidades), 1, 'cashier A1 solo ve mensualidades de su sede');
select is((select count(*)::int from public.turnos), 1, 'cashier A1 solo ve turnos de su sede');
-- Arqueo a ciegas (issue #15): el turno de A1 está abierto y sin conteo, así que el cajero no
-- puede leer por la API el ticket cobrado ni el pago para sumar el esperado.
select is((select count(*)::int from public.tickets), 0, 'cashier A1 no lee tickets cobrados en su turno abierto sin conteo');
select is((select count(*)::int from public.pagos), 0, 'cashier A1 no lee pagos de su turno abierto sin conteo');
select is(
  (select coalesce(sum(monto_cop), 0)::int from public.pagos),
  0,
  'cashier A1 no puede sumar los cobros del turno abierto por la API'
);

reset role;
-- Con el conteo registrado, los montos del turno ya se pueden ver.
insert into public.turno_conteos (
  turno_id, tenant_id, sede_id, contado_efectivo_cop, contado_transferencia_cop, contado_otro_cop,
  registrado_por, client_operation_id
) values (
  'a1111111-1111-4111-8111-111111113001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 103500, 0, 0,
  '33333333-3333-3333-3333-333333333333', 'a1111111-1111-4111-8111-111111119001'
);
set local role authenticated;

select is((select count(*)::int from public.tickets), 1, 'cashier A1 ve los tickets de su sede después de contar');
select is((select count(*)::int from public.pagos), 1, 'cashier A1 ve solo los pagos de su sede después de contar');

select throws_ok(
  $$ insert into public.tipos_vehiculo (tenant_id, sede_id, codigo, nombre)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'moto', 'Moto') $$,
  '42501',
  null,
  'cashier A1 no puede crear tipos de vehículo'
);

select throws_ok(
  $$ insert into public.tarifas (tenant_id, sede_id, tipo_vehiculo_id, nombre, precio_primer_tramo_cop, minutos_primer_tramo, precio_tramo_siguiente_cop, minutos_tramo_siguiente)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'a1111111-1111-4111-8111-111111110001', 'Tarifa pirata', 1, 60, 1, 60) $$,
  '42501',
  null,
  'cashier A1 no puede crear tarifas'
);

with actualizadas as (
  update public.tarifas
  set precio_primer_tramo_cop = 1
  where id = 'a1111111-1111-4111-8111-111111111001'
  returning 1
)
select is((select count(*)::int from actualizadas), 0, 'cashier A1 no puede actualizar tarifas');

select throws_ok(
  $$ insert into public.turnos (tenant_id, sede_id, cajero_id, base_efectivo_cop, client_operation_id)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', '33333333-3333-3333-3333-333333333333', 0, 'a1111111-1111-4111-8111-111111114099') $$,
  '42501',
  null,
  'cashier A1 no puede insertar turnos directamente'
);

select throws_ok(
  $$ insert into public.tickets (tenant_id, sede_id, turno_entrada_id, tipo_vehiculo_id, tarifa_id, placa, tarifa, entrada_at, client_operation_id, created_by)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'a1111111-1111-4111-8111-111111113001', 'a1111111-1111-4111-8111-111111110001', 'a1111111-1111-4111-8111-111111111001', 'DIR111', '{}', now(), 'a1111111-1111-4111-8111-111111116099', '33333333-3333-3333-3333-333333333333') $$,
  '42501',
  null,
  'cashier A1 no puede insertar tickets directamente'
);

select throws_ok(
  $$ insert into public.pagos (tenant_id, sede_id, turno_id, ticket_id, metodo, monto_cop, client_operation_id, created_by)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'a1111111-1111-4111-8111-111111113001', 'a1111111-1111-4111-8111-111111115001', 'efectivo', 100, 'a1111111-1111-4111-8111-111111118099', '33333333-3333-3333-3333-333333333333') $$,
  '42501',
  null,
  'cashier A1 no puede insertar pagos directamente'
);

select throws_ok(
  $$ select public.obtener_estado_caja('a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2') $$,
  'ZP014',
  null,
  'cashier A1 no puede consultar el estado de caja de otra sede'
);

select throws_ok(
  $$ select public.abrir_turno('a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', 1000, 'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a29999') $$,
  'ZP014',
  null,
  'cashier A1 no puede abrir turno en otra sede'
);

reset role;

-- ---------------------------------------------------------------------------
-- Anónimo
-- ---------------------------------------------------------------------------

set local role anon;

select throws_ok(
  $$ select * from public.tarifas $$,
  '42501',
  null,
  'anon no tiene privilegios sobre tarifas'
);

select throws_ok(
  $$ select * from public.tickets $$,
  '42501',
  null,
  'anon no tiene privilegios sobre tickets'
);

reset role;

-- ---------------------------------------------------------------------------
-- Tenant A suspendido: sin cambios de administración, operación de lectura sigue
-- ---------------------------------------------------------------------------

update public.tenants
set status = 'suspended'
where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

with actualizadas as (
  update public.tarifas
  set precio_primer_tramo_cop = 9999
  where id = 'a1111111-1111-4111-8111-111111111001'
  returning 1
)
select is((select count(*)::int from actualizadas), 0, 'owner A suspendido no puede actualizar tarifas');

select throws_ok(
  $$ insert into public.tarifas (tenant_id, sede_id, tipo_vehiculo_id, nombre, precio_primer_tramo_cop, minutos_primer_tramo, precio_tramo_siguiente_cop, minutos_tramo_siguiente)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'a1111111-1111-4111-8111-111111110001', 'Tarifa suspendida', 1000, 60, 1000, 60) $$,
  '42501',
  null,
  'owner A suspendido no puede crear tarifas'
);

select throws_ok(
  $$ update public.tenants set status = 'active' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  '42501',
  null,
  'owner A no puede reactivar su propio tenant cambiando status'
);

-- El dueño sí ve los cobros de un turno abierto sin conteo (sede A2), incluso suspendido.
select is(
  (select count(*)::int from public.pagos where sede_id = 'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2'),
  1,
  'owner A ve los pagos de un turno abierto sin conteo'
);
select is(
  (select count(*)::int from public.tickets where sede_id = 'a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2'),
  1,
  'owner A ve los tickets cobrados de un turno abierto sin conteo'
);

reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '33333333-3333-3333-3333-333333333333', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select is((select count(*)::int from public.tickets), 1, 'cashier A1 sigue leyendo tickets con el tenant suspendido');
select is(
  public.obtener_estado_caja('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1') -> 'sede' ->> 'tenant_estado',
  'suspended',
  'obtener_estado_caja informa el estado suspendido sin bloquear la operación'
);
select is(
  (public.obtener_cupos_sede('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1') ->> 'capacidad_total')::int,
  10,
  'obtener_cupos_sede funciona para el cajero de la sede'
);

reset role;

-- ---------------------------------------------------------------------------
-- Outsider sin membresía
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '66666666-6666-6666-6666-666666666666', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select is((select count(*)::int from public.tarifas), 0, 'outsider no ve tarifas');
select is((select count(*)::int from public.tickets), 0, 'outsider no ve tickets');

reset role;

select * from finish();

rollback;
