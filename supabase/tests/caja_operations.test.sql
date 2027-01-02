-- Pruebas de operación transaccional de caja (issues #4, #5 y #6).
-- Cubre: cálculo SQL, vigencia de mensualidad, apertura de turno, entradas con cupos,
-- tarifa congelada, idempotencia, cobro, excepciones, cierre con arqueo, inmutabilidad,
-- autorización de admin con tickets abiertos y regla de oro de suspensión.

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, private;

select plan(119);

-- ---------------------------------------------------------------------------
-- Fixtures (como postgres, que bypassa RLS)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data) values
  ('c1111111-1111-4111-8111-111111111111', 'cashier1@ops.local', '{"full_name":"Cajero Uno"}'),
  ('c2222222-2222-4222-8222-222222222222', 'cashier2@ops.local', '{"full_name":"Cajero Dos"}'),
  ('ad000000-0000-4000-8000-000000000003', 'admin@ops.local', '{"full_name":"Admin Ops"}'),
  ('0a000000-0000-4000-8000-000000000001', 'owner@ops.local', '{"full_name":"Owner Ops"}');

insert into public.tenants (id, name, status) values
  ('aa000000-0000-4000-8000-000000000001', 'Parqueadero Operaciones', 'trial');

insert into public.sedes (id, tenant_id, name, address, capacidad_total) values
  ('a1000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000001', 'Sede Centro', 'Calle 5 # 4-21', 3),
  ('a1000000-0000-4000-8000-000000000002', 'aa000000-0000-4000-8000-000000000001', 'Sede Terminal', 'Carrera 1 # 12-40', 20);

insert into public.memberships (tenant_id, sede_id, user_id, role) values
  ('aa000000-0000-4000-8000-000000000001', null, '0a000000-0000-4000-8000-000000000001', 'owner'),
  ('aa000000-0000-4000-8000-000000000001', null, 'ad000000-0000-4000-8000-000000000003', 'admin'),
  ('aa000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'c1111111-1111-4111-8111-111111111111', 'cashier'),
  ('aa000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'c2222222-2222-4222-8222-222222222222', 'cashier');

insert into public.tipos_vehiculo (id, tenant_id, sede_id, codigo, nombre, capacidad, orden) values
  ('c1000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'carro', 'Carro', 2, 1),
  ('c1000000-0000-4000-8000-000000000002', 'aa000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'moto', 'Moto', 3, 2),
  ('c2000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'carro', 'Carro', null, 1);

insert into public.tarifas (
  id, tenant_id, sede_id, tipo_vehiculo_id, nombre,
  precio_primer_tramo_cop, minutos_primer_tramo,
  precio_tramo_siguiente_cop, minutos_tramo_siguiente, minutos_gracia
) values
  ('f1000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001', 'Hora o fracción', 3500, 60, 3500, 60, 5),
  ('f1000000-0000-4000-8000-000000000002', 'aa000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000002', 'Hora o fracción moto', 2000, 60, 2000, 60, 0),
  ('f2000000-0000-4000-8000-000000000001', 'aa000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000001', 'Hora o fracción', 4000, 60, 4000, 60, 0);

insert into public.mensualidades (tenant_id, sede_id, placa, vigente_desde, vigente_hasta) values
  (
    'aa000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    'MNO123',
    (now() at time zone 'America/Bogota')::date,
    (now() at time zone 'America/Bogota')::date + 30
  );

-- ---------------------------------------------------------------------------
-- Cálculo SQL y vigencia de mensualidad
-- ---------------------------------------------------------------------------

select is(
  (select total_cop from private.calcular_cobro_ticket(
    timestamptz '2026-12-30T10:00:00Z',
    timestamptz '2026-12-30T10:05:00Z',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb
  )),
  0,
  '5 minutos con 5 de gracia no generan cobro'
);

select is(
  (select total_cop from private.calcular_cobro_ticket(
    timestamptz '2026-12-30T10:00:00Z',
    timestamptz '2026-12-30T10:06:00Z',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb
  )),
  3500,
  '6 minutos ya cobran el primer tramo'
);

select is(
  (select total_cop from private.calcular_cobro_ticket(
    timestamptz '2026-12-30T10:00:00Z',
    timestamptz '2026-12-30T11:00:00Z',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb
  )),
  3500,
  '60 minutos exactos cobran un solo tramo'
);

select is(
  (select total_cop from private.calcular_cobro_ticket(
    timestamptz '2026-12-30T10:00:00Z',
    timestamptz '2026-12-30T11:01:00Z',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb
  )),
  7000,
  '61 minutos cobran dos tramos (hora o fracción)'
);

select is(
  (select total_cop from private.calcular_cobro_ticket(
    timestamptz '2026-12-30T10:00:00Z',
    timestamptz '2026-12-30T12:28:00Z',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb
  )),
  10500,
  '148 minutos (2 h 28 min) cobran tres tramos'
);

-- Cambio de día y de año en hora Colombia (UTC-5, sin horario de verano): el cobro depende solo
-- de los minutos entre instantes UTC, no del calendario local.
select is(
  (select row(duracion_minutos, total_cop)::text from private.calcular_cobro_ticket(
    timestamptz '2026-12-30T23:30:00-05:00',
    timestamptz '2026-12-31T00:45:00-05:00',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb
  )),
  '(75,7000)',
  'una estadía que cruza la medianoche en Colombia cobra por minutos reales (75 min = 2 tramos)'
);

select is(
  (select row(duracion_minutos, total_cop)::text from private.calcular_cobro_ticket(
    timestamptz '2026-12-31T22:00:00-05:00',
    timestamptz '2027-01-01T08:00:00-05:00',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb
  )),
  '(600,35000)',
  'una estadía nocturna de fin de año cobra 10 horas exactas como 10 tramos'
);

select is(
  pg_typeof((select total_cop from private.calcular_cobro_ticket(
    timestamptz '2026-12-30T10:00:00Z',
    timestamptz '2026-12-30T10:07:30Z',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb
  )))::text,
  'integer',
  'el total del cobro es un entero de pesos, nunca decimal'
);

select is(
  private.es_mensualidad_vigente(
    'a1000000-0000-4000-8000-000000000001'::uuid,
    'MNO123',
    ((now() at time zone 'America/Bogota')::date::timestamp at time zone 'America/Bogota') - interval '1 second'
  ),
  false,
  'la mensualidad no cubre el segundo previo a su inicio en hora Colombia'
);

select is(
  private.es_mensualidad_vigente(
    'a1000000-0000-4000-8000-000000000001'::uuid,
    'MNO123',
    ((now() at time zone 'America/Bogota')::date::timestamp at time zone 'America/Bogota')
  ),
  true,
  'la mensualidad cubre desde la medianoche local de inicio'
);

select is(
  private.es_mensualidad_vigente(
    'a1000000-0000-4000-8000-000000000001'::uuid,
    'MNO123',
    (((now() at time zone 'America/Bogota')::date + 30)::timestamp at time zone 'America/Bogota')
      + interval '23 hours 59 minutes 59 seconds'
  ),
  true,
  'la mensualidad cubre el último día completo en hora Colombia'
);

select is(
  private.es_mensualidad_vigente(
    'a1000000-0000-4000-8000-000000000001'::uuid,
    'MNO123',
    (((now() at time zone 'America/Bogota')::date + 31)::timestamp at time zone 'America/Bogota')
  ),
  false,
  'la mensualidad no cubre desde el día siguiente al vencimiento'
);

-- ---------------------------------------------------------------------------
-- Cajero 1: abrir turno en Sede Centro
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'c1111111-1111-4111-8111-111111111111', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select set_config(
  'test.apertura_a1',
  public.abrir_turno(
    'a1000000-0000-4000-8000-000000000001',
    100000,
    '01000000-0000-4000-8000-000000000001'
  )::text,
  true
);
select set_config('test.turno_a1', current_setting('test.apertura_a1')::jsonb -> 'turno' ->> 'id', true);

select is(
  current_setting('test.apertura_a1')::jsonb -> 'turno' ->> 'estado',
  'abierto',
  'el cajero abre el turno de su sede'
);

select is(
  (select count(*)::int from public.turnos where cajero_id = 'c1111111-1111-4111-8111-111111111111'),
  1,
  'se crea exactamente un turno para el cajero'
);

select is(
  public.abrir_turno(
    'a1000000-0000-4000-8000-000000000001',
    100000,
    '01000000-0000-4000-8000-000000000001'
  ) -> 'idempotente',
  'true'::jsonb,
  'repetir abrir_turno con el mismo client_operation_id devuelve el turno original'
);

select throws_ok(
  $$ select public.abrir_turno(
       'a1000000-0000-4000-8000-000000000001',
       50000,
       '01000000-0000-4000-8000-000000000002'
     ) $$,
  'ZP006',
  null,
  'no se puede abrir un segundo turno en la misma sede'
);

select throws_ok(
  $$ select public.abrir_turno(
       'a1000000-0000-4000-8000-000000000001',
       -1,
       '01000000-0000-4000-8000-000000000003'
     ) $$,
  'ZP017',
  null,
  'la base de efectivo no puede ser negativa'
);

-- ---------------------------------------------------------------------------
-- Entradas, validación de placa, duplicados y cupos
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select public.registrar_entrada(
       'a1000000-0000-4000-8000-000000000001',
       '12',
       'c1000000-0000-4000-8000-000000000001',
       '02000000-0000-4000-8000-000000000002'
     ) $$,
  'ZP005',
  null,
  'una placa inválida se rechaza'
);

select throws_ok(
  $$ select public.registrar_entrada(
       'a1000000-0000-4000-8000-000000000001',
       'EX-77A',
       'c1000000-0000-4000-8000-000000000001',
       '02000000-0000-4000-8000-000000000003',
       null,
       true
     ) $$,
  'ZP014',
  null,
  'un cajero no puede autorizar placas especiales'
);

select is(
  public.registrar_entrada(
    'a1000000-0000-4000-8000-000000000001',
    'abc-123',
    'c1000000-0000-4000-8000-000000000001',
    '02000000-0000-4000-8000-000000000001'
  ) ->> 'placa',
  'ABC123',
  'la entrada normaliza la placa y crea el ticket'
);

select is(
  (select (tarifa ->> 'precio_primer_tramo_cop')::int
   from public.tickets
   where client_operation_id = '02000000-0000-4000-8000-000000000001'),
  3500,
  'el ticket guarda la tarifa congelada al entrar'
);

select is(
  public.registrar_entrada(
    'a1000000-0000-4000-8000-000000000001',
    'ZZZ999',
    'c1000000-0000-4000-8000-000000000001',
    '02000000-0000-4000-8000-000000000001'
  ) -> 'idempotente',
  'true'::jsonb,
  'repetir la entrada con el mismo client_operation_id es idempotente'
);

select is(
  (select count(*)::int from public.tickets
   where client_operation_id = '02000000-0000-4000-8000-000000000001'),
  1,
  'el reintento idempotente no duplica el ticket'
);

select throws_ok(
  $$ select public.registrar_entrada(
       'a1000000-0000-4000-8000-000000000001',
       'ABC123',
       'c1000000-0000-4000-8000-000000000001',
       '02000000-0000-4000-8000-000000000004'
     ) $$,
  'ZP002',
  null,
  'una placa con ticket abierto no puede entrar de nuevo en la sede'
);

select is(
  public.registrar_entrada(
    'a1000000-0000-4000-8000-000000000001',
    'MOT12D',
    'c1000000-0000-4000-8000-000000000002',
    '02000000-0000-4000-8000-000000000005'
  ) ->> 'placa',
  'MOT12D',
  'se registra una moto con placa ABC12D'
);

select is(
  public.registrar_entrada(
    'a1000000-0000-4000-8000-000000000001',
    'CAR222',
    'c1000000-0000-4000-8000-000000000001',
    '02000000-0000-4000-8000-000000000006'
  ) ->> 'estado',
  'abierto',
  'se registra el segundo carro y se llena el cupo de carros'
);

select throws_ok(
  $$ select public.registrar_entrada(
       'a1000000-0000-4000-8000-000000000001',
       'CAR333',
       'c1000000-0000-4000-8000-000000000001',
       '02000000-0000-4000-8000-000000000007'
     ) $$,
  'ZP003',
  null,
  'no se permite un tercer carro cuando el cupo de carros está lleno'
);

select throws_ok(
  $$ select public.registrar_entrada(
       'a1000000-0000-4000-8000-000000000001',
       'MOT34E',
       'c1000000-0000-4000-8000-000000000002',
       '02000000-0000-4000-8000-000000000008'
     ) $$,
  'ZP003',
  null,
  'no se permite una moto cuando el cupo total de la sede está lleno'
);

reset role;

update public.sedes
set permite_sobrecupo = true
where id = 'a1000000-0000-4000-8000-000000000001';

set local role authenticated;

select is(
  public.registrar_entrada(
    'a1000000-0000-4000-8000-000000000001',
    'MOT34E',
    'c1000000-0000-4000-8000-000000000002',
    '02000000-0000-4000-8000-000000000008'
  ) ->> 'placa',
  'MOT34E',
  'con sobrecupo autorizado se permite la entrada por encima de la capacidad'
);

select is(
  (public.obtener_cupos_sede('a1000000-0000-4000-8000-000000000001') ->> 'ocupados')::int,
  4,
  'la ocupación refleja los cuatro tickets abiertos'
);

select is(
  public.obtener_cupos_sede('a1000000-0000-4000-8000-000000000001') -> 'sobrecupo',
  'true'::jsonb,
  'la consulta de cupos marca sobrecupo cuando se supera la capacidad'
);

select throws_ok(
  $$ select public.obtener_cupos_sede('a1000000-0000-4000-8000-000000000002') $$,
  'ZP014',
  null,
  'el cajero no puede consultar cupos de otra sede'
);

-- Un administrador sí puede autorizar una placa especial (la sede ya permite sobrecupo).
select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'ad000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text,
  true
);

select is(
  public.registrar_entrada(
    'a1000000-0000-4000-8000-000000000001',
    'EX-77A',
    'c1000000-0000-4000-8000-000000000002',
    '02000000-0000-4000-8000-000000000009',
    null,
    true
  ) ->> 'placa',
  'EX77A',
  'un administrador puede autorizar una placa especial justificada'
);

-- ---------------------------------------------------------------------------
-- Fixtures de tickets con estadía previa (para probar tarifa congelada y cobro)
-- ---------------------------------------------------------------------------

reset role;

update public.tarifas
set precio_primer_tramo_cop = 9999,
    precio_tramo_siguiente_cop = 9999
where id = 'f1000000-0000-4000-8000-000000000001';

insert into public.tickets (
  id, tenant_id, sede_id, turno_entrada_id, tipo_vehiculo_id, tarifa_id, placa, tarifa,
  entrada_at, estado, client_operation_id, created_by
) values
  (
    'd1000000-0000-4000-8000-000000000001',
    'aa000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    current_setting('test.turno_a1')::uuid,
    'c1000000-0000-4000-8000-000000000001',
    'f1000000-0000-4000-8000-000000000001',
    'JKL123',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb,
    now() - interval '148 minutes',
    'abierto',
    '03000000-0000-4000-8000-000000000001',
    'c1111111-1111-4111-8111-111111111111'
  ),
  (
    'd1000000-0000-4000-8000-000000000002',
    'aa000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    current_setting('test.turno_a1')::uuid,
    'c1000000-0000-4000-8000-000000000001',
    'f1000000-0000-4000-8000-000000000001',
    'PQR123',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb,
    now() - interval '130 minutes',
    'abierto',
    '03000000-0000-4000-8000-000000000002',
    'c1111111-1111-4111-8111-111111111111'
  ),
  (
    'd1000000-0000-4000-8000-000000000003',
    'aa000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    current_setting('test.turno_a1')::uuid,
    'c1000000-0000-4000-8000-000000000001',
    'f1000000-0000-4000-8000-000000000001',
    'MNO123',
    '{"precio_primer_tramo_cop":3500,"minutos_primer_tramo":60,"precio_tramo_siguiente_cop":3500,"minutos_tramo_siguiente":60,"minutos_gracia":5}'::jsonb,
    now() - interval '90 minutes',
    'abierto',
    '03000000-0000-4000-8000-000000000003',
    'c1111111-1111-4111-8111-111111111111'
  );

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Cotización, cobro con tarifa congelada, idempotencia y excepciones
-- ---------------------------------------------------------------------------

select is(
  (public.cotizar_salida('d1000000-0000-4000-8000-000000000001') ->> 'duracion_minutos')::int,
  148,
  'la cotización calcula 148 minutos de estadía'
);

select is(
  (public.cotizar_salida('d1000000-0000-4000-8000-000000000001') ->> 'total_cop')::int,
  10500,
  'la cotización usa la tarifa congelada aunque la tarifa vigente haya cambiado'
);

select is(
  (public.registrar_salida(
    'd1000000-0000-4000-8000-000000000001',
    'efectivo',
    '04000000-0000-4000-8000-000000000001',
    null,
    20000
  ) ->> 'total_cop')::int,
  10500,
  'el cobro en efectivo registra el total calculado'
);

select is(
  (public.registrar_salida(
    'd1000000-0000-4000-8000-000000000001',
    'efectivo',
    '04000000-0000-4000-8000-000000000001',
    null,
    20000
  ) -> 'pago' ->> 'cambio_cop')::int,
  9500,
  'el cambio en efectivo se calcula como recibido menos total'
);

select is(
  (select metodo::text from public.pagos
   where ticket_id = 'd1000000-0000-4000-8000-000000000001'),
  'efectivo',
  'el pago queda registrado con su método'
);

select is(
  public.registrar_salida(
    'd1000000-0000-4000-8000-000000000001',
    'efectivo',
    '04000000-0000-4000-8000-000000000001',
    null,
    20000
  ) -> 'idempotente',
  'true'::jsonb,
  'reintentar el cobro con el mismo client_operation_id devuelve el resultado original'
);

select is(
  (select count(*)::int from public.pagos
   where ticket_id = 'd1000000-0000-4000-8000-000000000001'),
  1,
  'el reintento idempotente no duplica el pago'
);

select throws_ok(
  $$ select public.registrar_salida(
       'd1000000-0000-4000-8000-000000000001',
       'efectivo',
       '04000000-0000-4000-8000-000000000099',
       null,
       20000
     ) $$,
  'ZP007',
  null,
  'un ticket cerrado no se puede cobrar dos veces'
);

-- PQR123: total calculado 10500 (130 min).
select throws_ok(
  $$ select public.registrar_salida(
       'd1000000-0000-4000-8000-000000000002',
       'efectivo',
       '04000000-0000-4000-8000-000000000020',
       null,
       5000
     ) $$,
  'ZP013',
  null,
  'el efectivo recibido debe alcanzar el total'
);

select throws_ok(
  $$ select public.registrar_salida(
       'd1000000-0000-4000-8000-000000000002',
       'efectivo',
       '04000000-0000-4000-8000-000000000021',
       null,
       5000,
       null,
       8000,
       'Convenio empresa'
     ) $$,
  'ZP013',
  null,
  'el efectivo recibido también debe cubrir un total excepcional'
);

-- Un cajero no puede cobrar un valor distinto, aunque escriba el motivo.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'c1111111-1111-4111-8111-111111111111', 'role', 'authenticated')::text,
  true
);

select throws_ok(
  $$ select public.registrar_salida(
       'd1000000-0000-4000-8000-000000000002',
       'transferencia',
       '04000000-0000-4000-8000-000000000022',
       null,
       null,
       'NEQUI-123',
       0,
       'Cortesía'
     ) $$,
  'ZP020',
  null,
  'un cajero no puede cobrar un valor distinto al calculado'
);

select is(
  (select estado::text from public.tickets
   where id = 'd1000000-0000-4000-8000-000000000002'),
  'abierto',
  'el intento rechazado del cajero no cierra el ticket'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'ad000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text,
  true
);

select throws_ok(
  $$ select public.registrar_salida(
       'd1000000-0000-4000-8000-000000000002',
       'transferencia',
       '04000000-0000-4000-8000-000000000002',
       null,
       null,
       'NEQUI-123',
       8000,
       null
     ) $$,
  'ZP018',
  null,
  'un cobro excepcional sin motivo se rechaza'
);

select is(
  (public.registrar_salida(
    'd1000000-0000-4000-8000-000000000002',
    'transferencia',
    '04000000-0000-4000-8000-000000000002',
    null,
    null,
    'NEQUI-123',
    8000,
    'Convenio empresa'
  ) ->> 'total_cop')::int,
  8000,
  'un cobro excepcional con motivo registra el total autorizado'
);

select is(
  (select total_calculado_cop from public.tickets
   where id = 'd1000000-0000-4000-8000-000000000002'),
  10500,
  'el total calculado original se conserva junto al total excepcional'
);

select is(
  (select motivo_excepcion from public.tickets
   where id = 'd1000000-0000-4000-8000-000000000002'),
  'Convenio empresa',
  'el motivo del cobro excepcional queda auditado en el ticket'
);

select is(
  (select metodo::text from public.pagos
   where ticket_id = 'd1000000-0000-4000-8000-000000000002'),
  'transferencia',
  'el pago excepcional conserva el método transferencia'
);

-- MNO123: mensualidad vigente.
select is(
  (public.cotizar_salida('d1000000-0000-4000-8000-000000000003') ->> 'es_mensualidad')::boolean,
  true,
  'la cotización detecta una mensualidad vigente'
);

select is(
  (public.cotizar_salida('d1000000-0000-4000-8000-000000000003') ->> 'total_cop')::int,
  0,
  'una mensualidad vigente cotiza cero pesos'
);

select is(
  public.registrar_salida(
    'd1000000-0000-4000-8000-000000000003',
    'efectivo',
    '04000000-0000-4000-8000-000000000003',
    null,
    50000
  ) -> 'pago' ->> 'metodo',
  'mensualidad',
  'la salida de una mensualidad registra el pago con método mensualidad'
);

select is(
  (select monto_cop from public.pagos
   where ticket_id = 'd1000000-0000-4000-8000-000000000003'),
  0,
  'el pago de mensualidad no mueve efectivo'
);

select is(
  (select es_mensualidad from public.tickets
   where id = 'd1000000-0000-4000-8000-000000000003'),
  true,
  'el ticket cerrado queda marcado como mensualidad'
);

select throws_ok(
  $$ select public.registrar_salida(
       (select id from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000001'),
       'mensualidad',
       '04000000-0000-4000-8000-000000000098',
       (select entrada_at from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000001')
     ) $$,
  'ZP017',
  null,
  'el método mensualidad solo aplica a mensualidades vigentes'
);

-- Cerramos los cinco tickets creados por RPC (estadías de 0 minutos: total 0).
select public.registrar_salida(
  (select id from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000001'),
  'efectivo',
  '04000000-0000-4000-8000-000000000011',
  (select entrada_at from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000001')
);
select public.registrar_salida(
  (select id from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000005'),
  'efectivo',
  '04000000-0000-4000-8000-000000000012',
  (select entrada_at from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000005')
);
select public.registrar_salida(
  (select id from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000006'),
  'efectivo',
  '04000000-0000-4000-8000-000000000013',
  (select entrada_at from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000006')
);
select public.registrar_salida(
  (select id from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000008'),
  'efectivo',
  '04000000-0000-4000-8000-000000000014',
  (select entrada_at from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000008')
);
select public.registrar_salida(
  (select id from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000009'),
  'efectivo',
  '04000000-0000-4000-8000-000000000015',
  (select entrada_at from public.tickets where client_operation_id = '02000000-0000-4000-8000-000000000009')
);

select is(
  (select count(*)::int from public.pagos
   where turno_id = current_setting('test.turno_a1')::uuid),
  8,
  'el turno tiene ocho cobros: tres con estadía previa y cinco de estadía cero'
);

-- ---------------------------------------------------------------------------
-- Cierre de turno, arqueo e inmutabilidad
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'c2222222-2222-4222-8222-222222222222', 'role', 'authenticated')::text,
  true
);

select throws_ok(
  $$ select public.cerrar_turno(
       current_setting('test.turno_a1')::uuid,
       110500,
       8000,
       0,
       null,
       false,
       null,
       '05000000-0000-4000-8000-000000000001'
     ) $$,
  'ZP014',
  null,
  'un cajero de otra sede no puede cerrar el turno'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'c1111111-1111-4111-8111-111111111111', 'role', 'authenticated')::text,
  true
);

-- Arqueo a ciegas en el servidor
select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000001')
    -> 'turno_abierto' -> 'resumen' -> 'esperado',
  'null'::jsonb,
  'antes de contar, el cajero no recibe el efectivo esperado del turno'
);

select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000001')
    -> 'turno_abierto' -> 'resumen' -> 'ventas',
  'null'::jsonb,
  'antes de contar, el cajero no recibe las ventas del turno'
);

select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000001')
    -> 'turno_abierto' -> 'turno' -> 'total_ventas_cop',
  'null'::jsonb,
  'antes de contar, el cajero no recibe el total de ventas'
);

select throws_ok(
  $$ select public.cerrar_turno(
       current_setting('test.turno_a1')::uuid,
       110000, 8000, 0, 'probando cifras', false, null,
       '05000000-0000-4000-8000-000000000001'
     ) $$,
  'ZP023',
  null,
  'un cajero no puede cerrar sin registrar antes el conteo'
);

select is(
  public.registrar_conteo_turno(
    current_setting('test.turno_a1')::uuid,
    110000, 8000, 0,
    '07000000-0000-4000-8000-000000000001'
  ) -> 'resumen' -> 'diferencias' ->> 'efectivo',
  '-500',
  'al registrar el conteo el cajero ve la diferencia contra el esperado'
);

select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000001')
    -> 'turno_abierto' -> 'resumen' -> 'esperado' ->> 'efectivo',
  '110500',
  'después de contar, el estado de caja ya muestra el esperado'
);

select is(
  public.registrar_conteo_turno(
    current_setting('test.turno_a1')::uuid,
    999999, 0, 0,
    '07000000-0000-4000-8000-000000000001'
  ) -> 'idempotente',
  'true'::jsonb,
  'reintentar el registro del conteo con el mismo id es idempotente'
);

select throws_ok(
  $$ select public.registrar_conteo_turno(
       current_setting('test.turno_a1')::uuid,
       110500, 8000, 0,
       '07000000-0000-4000-8000-000000000002'
     ) $$,
  'ZP023',
  null,
  'el conteo registrado no se puede reemplazar por otro'
);

select throws_ok(
  $$ select public.cerrar_turno(
       current_setting('test.turno_a1')::uuid,
       110500, 8000, 0, null, false, null,
       '05000000-0000-4000-8000-000000000001'
     ) $$,
  'ZP023',
  null,
  'el cierre no acepta cifras distintas al conteo registrado'
);

select throws_ok(
  $$ update public.turno_conteos set contado_efectivo_cop = 110500 $$,
  '42501',
  null,
  'el cajero no puede modificar su conteo directamente en la tabla'
);

select throws_ok(
  $$ select public.cerrar_turno(
       current_setting('test.turno_a1')::uuid,
       110000,
       8000,
       0,
       null,
       false,
       null,
       '05000000-0000-4000-8000-000000000001'
     ) $$,
  'ZP009',
  null,
  'un cierre con diferencia exige observación'
);

select is(
  public.cerrar_turno(
    current_setting('test.turno_a1')::uuid,
    110000,
    8000,
    0,
    'Faltaron $500 en efectivo',
    false,
    null,
    '05000000-0000-4000-8000-000000000001'
  ) -> 'turno' ->> 'estado',
  'cerrado',
  'el turno se cierra con observación cuando hay diferencia'
);

select is(
  (select diferencia_efectivo_cop from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  -500,
  'la diferencia de efectivo es contado menos esperado'
);

select is(
  (select esperado_efectivo_cop from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  110500,
  'el esperado en efectivo es base más ventas en efectivo'
);

select is(
  (select esperado_transferencia_cop from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  8000,
  'el esperado en transferencia suma los cobros por ese método'
);

select is(
  (select total_ventas_cop from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  18500,
  'el total de ventas del turno es 10500 más 8000'
);

select is(
  (select total_vehiculos from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  8,
  'el cierre cuenta los ocho vehículos cobrados'
);

select is(
  (select total_mensualidades from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  1,
  'el cierre cuenta la mensualidad cobrada'
);

select is(
  (select contado_efectivo_cop from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  110000,
  'el conteo real de efectivo queda persistido'
);

select is(
  (select observacion from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  'Faltaron $500 en efectivo',
  'la observación del arqueo queda persistida'
);

select is(
  public.cerrar_turno(
    current_setting('test.turno_a1')::uuid,
    999999,
    0,
    0,
    'otro cierre',
    false,
    null,
    '05000000-0000-4000-8000-000000000001'
  ) -> 'idempotente',
  'true'::jsonb,
  'cerrar un turno ya cerrado devuelve el recibo original de forma idempotente'
);

select is(
  (select contado_efectivo_cop from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  110000,
  'el reintento de cierre no altera los totales del turno'
);

select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000001') -> 'turno_abierto',
  'null'::jsonb,
  'tras cerrar no queda turno abierto en la sede'
);

select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000001') -> 'ultimo_turno_cerrado' -> 'turno' ->> 'id',
  (select id::text from public.turnos where client_operation_id = '01000000-0000-4000-8000-000000000001'),
  'el estado de caja muestra el último turno cerrado'
);

select is(
  (public.obtener_estado_caja('a1000000-0000-4000-8000-000000000001') -> 'cupos' ->> 'ocupados')::int,
  0,
  'al cerrar los tickets se liberan todos los cupos'
);

-- Inmutabilidad incluso para el rol postgres (los triggers no distinguen rol).
reset role;

select throws_ok(
  $$ update public.turnos
     set observacion = 'intento de cambio'
     where client_operation_id = '01000000-0000-4000-8000-000000000001' $$,
  'ZP021',
  null,
  'un turno cerrado no se puede modificar'
);

select throws_ok(
  $$ delete from public.turnos
     where client_operation_id = '01000000-0000-4000-8000-000000000001' $$,
  'ZP021',
  null,
  'un turno cerrado no se puede eliminar'
);

select throws_ok(
  $$ update public.tickets
     set total_cop = 1
     where id = 'd1000000-0000-4000-8000-000000000001' $$,
  'ZP022',
  null,
  'un ticket cerrado no se puede modificar'
);

select throws_ok(
  $$ delete from public.tickets
     where id = 'd1000000-0000-4000-8000-000000000001' $$,
  'ZP022',
  null,
  'un ticket cerrado no se puede eliminar'
);

select throws_ok(
  $$ update public.pagos
     set monto_cop = 1
     where id = (select id from public.pagos limit 1) $$,
  'ZP022',
  null,
  'un pago no se puede modificar'
);

select throws_ok(
  $$ delete from public.pagos
     where id = (select id from public.pagos limit 1) $$,
  'ZP022',
  null,
  'un pago no se puede eliminar'
);

-- ---------------------------------------------------------------------------
-- Sede Terminal: admin cierra turno con tickets abiertos autorizados
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'c2222222-2222-4222-8222-222222222222', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select throws_ok(
  $$ select public.registrar_entrada(
       'a1000000-0000-4000-8000-000000000002',
       'SIN111',
       'c2000000-0000-4000-8000-000000000001',
       '06000000-0000-4000-8000-000000000099'
     ) $$,
  'ZP001',
  null,
  'no se puede registrar una entrada sin turno abierto'
);

select set_config(
  'test.apertura_a2',
  public.abrir_turno(
    'a1000000-0000-4000-8000-000000000002',
    50000,
    '01000000-0000-4000-8000-000000000010'
  )::text,
  true
);
select set_config('test.turno_a2', current_setting('test.apertura_a2')::jsonb -> 'turno' ->> 'id', true);

select is(
  current_setting('test.apertura_a2')::jsonb -> 'turno' ->> 'base_efectivo_cop',
  '50000',
  'el cajero 2 abre el turno de la Sede Terminal con su base'
);

select is(
  public.registrar_entrada(
    'a1000000-0000-4000-8000-000000000002',
    'RLA100',
    'c2000000-0000-4000-8000-000000000001',
    '06000000-0000-4000-8000-000000000001'
  ) ->> 'estado',
  'abierto',
  'queda un vehículo abierto en la Sede Terminal'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'c1111111-1111-4111-8111-111111111111', 'role', 'authenticated')::text,
  true
);

select throws_ok(
  $$ select public.cerrar_turno(
       current_setting('test.turno_a2')::uuid,
       50000,
       0,
       0,
       null,
       false,
       null,
       '05000000-0000-4000-8000-000000000010'
     ) $$,
  'ZP014',
  null,
  'el cajero 1 no puede cerrar el turno de la Sede Terminal'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'ad000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text,
  true
);

select throws_ok(
  $$ select public.cerrar_turno(
       current_setting('test.turno_a2')::uuid,
       50000,
       0,
       0,
       null,
       false,
       null,
       '05000000-0000-4000-8000-000000000010'
     ) $$,
  'ZP010',
  null,
  'el turno no se cierra con tickets abiertos sin autorización'
);

select throws_ok(
  $$ select public.cerrar_turno(
       current_setting('test.turno_a2')::uuid,
       50000,
       0,
       0,
       null,
       true,
       '',
       '05000000-0000-4000-8000-000000000010'
     ) $$,
  'ZP018',
  null,
  'autorizar el cierre con tickets abiertos exige motivo'
);

select is(
  public.cerrar_turno(
    current_setting('test.turno_a2')::uuid,
    50000,
    0,
    0,
    null,
    true,
    'Cajero salió antes de cerrar; queda pendiente el vehículo RLA100',
    '05000000-0000-4000-8000-000000000010'
  ) -> 'turno' ->> 'estado',
  'cerrado',
  'un administrador puede cerrar el turno de otro cajero con autorización'
);

select is(
  (select autorizo_tickets_abiertos from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000010'),
  true,
  'el cierre autorizado con tickets abiertos queda marcado'
);

select is(
  (select motivo_autorizacion from public.turnos
   where client_operation_id = '01000000-0000-4000-8000-000000000010'),
  'Cajero salió antes de cerrar; queda pendiente el vehículo RLA100',
  'el motivo de autorización queda auditado'
);

select is(
  (public.obtener_estado_caja('a1000000-0000-4000-8000-000000000002') -> 'cupos' ->> 'ocupados')::int,
  1,
  'el vehículo con ticket abierto sigue ocupando cupo tras el cierre autorizado'
);

select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000002') -> 'turno_abierto',
  'null'::jsonb,
  'la Sede Terminal queda sin turno abierto tras el cierre'
);

-- ---------------------------------------------------------------------------
-- Regla de oro: tenant suspendido permite cobrar la salida y operar caja
-- ---------------------------------------------------------------------------

reset role;

update public.tenants
set status = 'suspended'
where id = 'aa000000-0000-4000-8000-000000000001';

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'ad000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000002') ->> 'es_admin',
  'true',
  'el administrador sigue siendo reconocido como admin con el tenant suspendido'
);

select is(
  public.obtener_estado_caja('a1000000-0000-4000-8000-000000000002') ->> 'es_admin_activo',
  'false',
  'con el tenant suspendido el admin no tiene permisos de configuración activos'
);

select set_config(
  'request.jwt.claims',
  json_build_object('sub', 'c2222222-2222-4222-8222-222222222222', 'role', 'authenticated')::text,
  true
);

select is(
  public.abrir_turno(
    'a1000000-0000-4000-8000-000000000002',
    50000,
    '01000000-0000-4000-8000-000000000011'
  ) -> 'turno' ->> 'estado',
  'abierto',
  'con el tenant suspendido el cajero puede abrir un turno nuevo'
);

-- El ticket sigue abierto aquí; se guarda su id porque, una vez cobrado en este turno abierto,
-- el cajero ya no lo puede leer por la API (issue #15).
select set_config(
  'test.ticket_susp',
  (select id::text from public.tickets where client_operation_id = '06000000-0000-4000-8000-000000000001'),
  true
);

select is(
  public.registrar_salida(
    current_setting('test.ticket_susp')::uuid,
    'transferencia',
    '04000000-0000-4000-8000-000000000030',
    null,
    null,
    'TRANSF-001'
  ) ->> 'estado',
  'cerrado',
  'con el tenant suspendido se puede cobrar y cerrar la salida de un vehículo ya estacionado'
);

select is(
  (public.registrar_salida(
    current_setting('test.ticket_susp')::uuid,
    'transferencia',
    '04000000-0000-4000-8000-000000000030',
    null,
    null,
    'TRANSF-001'
  ) ->> 'total_cop')::int,
  0,
  'la salida cobrada bajo suspensión respeta el cálculo del servidor (estadía de 0 minutos)'
);

-- Verificación como superusuario: desde el issue #15 el cajero no lee pagos del turno abierto.
reset role;
select is(
  (select metodo::text from public.pagos
   where ticket_id = current_setting('test.ticket_susp')::uuid),
  'transferencia',
  'la salida cobrada bajo suspensión registra el pago con el método elegido'
);
set local role authenticated;

select is(
  public.registrar_salida(
    current_setting('test.ticket_susp')::uuid,
    'transferencia',
    '04000000-0000-4000-8000-000000000030',
    null,
    null,
    'TRANSF-001'
  ) -> 'idempotente',
  'true'::jsonb,
  'el reintento del cobro bajo suspensión es idempotente'
);

reset role;
select is(
  (select count(*)::int from public.pagos
   where ticket_id = current_setting('test.ticket_susp')::uuid),
  1,
  'el reintento del cobro bajo suspensión no duplica el pago'
);
set local role authenticated;

select is(
  public.registrar_entrada(
    'a1000000-0000-4000-8000-000000000002',
    'SUS123',
    'c2000000-0000-4000-8000-000000000001',
    '06000000-0000-4000-8000-000000000002'
  ) ->> 'estado',
  'abierto',
  'con el tenant suspendido también se pueden registrar entradas'
);

select is(
  (public.registrar_salida(
    (select id from public.tickets where client_operation_id = '06000000-0000-4000-8000-000000000002'),
    'efectivo',
    '04000000-0000-4000-8000-000000000031',
    (select entrada_at from public.tickets where client_operation_id = '06000000-0000-4000-8000-000000000002')
  ) ->> 'estado'),
  'cerrado',
  'con el tenant suspendido se puede cerrar la salida de un vehículo recién ingresado'
);

select public.registrar_entrada(
  'a1000000-0000-4000-8000-000000000002',
  'SUS124',
  'c2000000-0000-4000-8000-000000000001',
  '06000000-0000-4000-8000-000000000003'
);

select throws_ok(
  $$ select public.registrar_salida(
       (select id from public.tickets where client_operation_id = '06000000-0000-4000-8000-000000000003'),
       'efectivo',
       '04000000-0000-4000-8000-000000000030',
       (select entrada_at from public.tickets where client_operation_id = '06000000-0000-4000-8000-000000000003')
     ) $$,
  'ZP008',
  null,
  'reutilizar un client_operation_id de pago en otro ticket se rechaza'
);

select throws_ok(
  $$ select public.registrar_entrada(
       'a1000000-0000-4000-8000-000000000002',
       'ZZZ888',
       'c2000000-0000-4000-8000-000000000001',
       '02000000-0000-4000-8000-000000000001'
     ) $$,
  'ZP008',
  null,
  'reutilizar un client_operation_id de entrada en otra sede se rechaza'
);

-- ---------------------------------------------------------------------------
-- Numeración de tiquetes por sede
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select ultimo_numero from private.sede_ticket_contadores $$,
  '42501',
  null,
  'un usuario autenticado no puede leer los contadores internos de tiquetes'
);

reset role;

select ok(
  (select count(distinct sede_id) >= 2 from public.tickets),
  'hay tiquetes en al menos dos sedes para comparar la numeración'
);

select is(
  (
    select count(*)::int
    from (
      select sede_id
      from public.tickets
      group by sede_id
      having min(numero) <> 1
        or max(numero) <> count(*)
        or count(distinct numero) <> count(*)
    ) sedes_con_huecos
  ),
  0,
  'cada sede numera sus tiquetes de forma consecutiva desde 1, sin huecos ni repetidos'
);

select is(
  (select ultimo_numero from private.sede_ticket_contadores
   where sede_id = 'a1000000-0000-4000-8000-000000000002'),
  (select max(numero) from public.tickets
   where sede_id = 'a1000000-0000-4000-8000-000000000002'),
  'una entrada rechazada no consume número: el contador coincide con el último tiquete'
);

select throws_ok(
  $$ update public.tickets set numero = 999
     where id = 'd1000000-0000-4000-8000-000000000002' $$,
  'ZP022',
  null,
  'el número de un tiquete no se puede modificar'
);

-- Esperado = base + ventas − devoluciones/ajustes (issue #5). Aún no hay RPC de ajustes, así que
-- se insertan como superusuario en el turno abierto de la Sede Terminal.
create temp table esperado_antes as
  select t.id as turno_id, t.tenant_id, t.sede_id,
         private.turno_calculos_json(t.id) -> 'esperado' as esperado
  from public.turnos t
  where t.estado = 'abierto'
  limit 1;

insert into public.pagos (
  tenant_id, sede_id, turno_id, tipo_movimiento, metodo, monto_cop, recibido_cop, cambio_cop,
  client_operation_id, created_by
)
select tenant_id, sede_id, turno_id, 'devolucion'::public.tipo_movimiento_caja, 'efectivo'::public.metodo_pago, 2000, 2000, 0,
       '08000000-0000-4000-8000-000000000001'::uuid, 'c1111111-1111-4111-8111-111111111111'::uuid
from esperado_antes
union all
select tenant_id, sede_id, turno_id, 'ajuste'::public.tipo_movimiento_caja, 'transferencia'::public.metodo_pago, 700, null::integer, null::integer,
       '08000000-0000-4000-8000-000000000002'::uuid, 'c1111111-1111-4111-8111-111111111111'::uuid
from esperado_antes;

select is(
  (select (private.turno_calculos_json(turno_id) -> 'esperado' ->> 'efectivo')::int
     - (esperado ->> 'efectivo')::int from esperado_antes),
  -2000,
  'una devolución en efectivo se resta del efectivo esperado'
);

select is(
  (select (private.turno_calculos_json(turno_id) -> 'esperado' ->> 'transferencia')::int
     - (esperado ->> 'transferencia')::int from esperado_antes),
  -700,
  'un ajuste en transferencia se resta del esperado en transferencia'
);

select * from finish();

rollback;
