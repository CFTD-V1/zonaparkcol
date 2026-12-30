-- Pruebas de la tabla pública de solicitudes de demo.
-- Regla: cualquiera puede insertar una solicitud válida; nadie con anon o
-- authenticated puede leer, editar, borrar ni manipular columnas internas.

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, private;

select plan(7);

insert into auth.users (id, email) values
  ('77777777-7777-7777-7777-777777777777', 'lead-tester@test.local');

-- ---------------------------------------------------------------------------
-- Visitante anónimo
-- ---------------------------------------------------------------------------

set local role anon;

-- 1. Un visitante puede registrar una solicitud válida con las columnas públicas.
select lives_ok(
  $$ insert into public.demo_requests (name, parking_name, city, whatsapp, sede_count, message)
     values ('Laura Gómez', 'Parqueadero El Centro', 'Neiva', '+573101234567', 2, 'Manejo mensualidades') $$,
  'anon puede registrar una solicitud de demo válida'
);

-- 2. No puede leer las solicitudes (no hay política SELECT ni grant).
select throws_ok(
  $$ select * from public.demo_requests $$,
  '42501',
  null,
  'anon no puede leer solicitudes de demo'
);

-- 3. No puede fijar el estado interno: la columna status no está en el grant de INSERT.
select throws_ok(
  $$ insert into public.demo_requests (name, parking_name, whatsapp, status)
     values ('Bot', 'Parqueadero X', '+573101234567', 'converted') $$,
  '42501',
  null,
  'anon no puede insertar la columna status'
);

-- 4. No puede actualizar solicitudes.
select throws_ok(
  $$ update public.demo_requests set status = 'discarded' $$,
  '42501',
  null,
  'anon no puede actualizar solicitudes'
);

-- 5. Las restricciones CHECK rechazan un WhatsApp inválido.
select throws_ok(
  $$ insert into public.demo_requests (name, parking_name, whatsapp)
     values ('Laura Gómez', 'Parqueadero El Centro', '12345') $$,
  '23514',
  null,
  'la base rechaza un WhatsApp con formato inválido'
);

reset role;

-- ---------------------------------------------------------------------------
-- Usuario autenticado sin rol de plataforma
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '77777777-7777-7777-7777-777777777777', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

-- 6. Puede insertar su propia solicitud.
select lives_ok(
  $$ insert into public.demo_requests (name, parking_name, city, whatsapp, sede_count)
     values ('Carlos Ruiz', 'Parqueadero La Terminal', 'Neiva', '+573109876543', 1) $$,
  'authenticated puede registrar una solicitud de demo'
);

-- 7. Pero no puede leer las solicitudes de otros.
select throws_ok(
  $$ select * from public.demo_requests $$,
  '42501',
  null,
  'authenticated no puede leer solicitudes de demo ajenas'
);

reset role;

select * from finish();

rollback;
