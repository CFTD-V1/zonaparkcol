-- Pruebas de aislamiento multi-tenant (RLS) para identidad y tenancy.
-- Se ejecutan con `npm run db:test` (supabase test db).

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, private;

select plan(22);

-- ---------------------------------------------------------------------------
-- Fixtures (como postgres, que bypassa RLS)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'owner-a@test.local', '{"full_name":"Owner A"}'),
  ('22222222-2222-2222-2222-222222222222', 'admin-a@test.local', '{"full_name":"Admin A"}'),
  ('33333333-3333-3333-3333-333333333333', 'cashier-a@test.local', '{"full_name":"Cashier A"}'),
  ('44444444-4444-4444-4444-444444444444', 'owner-b@test.local', '{"full_name":"Owner B"}'),
  ('55555555-5555-5555-5555-555555555555', 'platform@test.local', '{"full_name":"Platform"}'),
  ('66666666-6666-6666-6666-666666666666', 'outsider@test.local', '{"full_name":"Outsider"}');

insert into public.tenants (id, name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Parqueadero A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Parqueadero B');

insert into public.sedes (id, tenant_id, name, address) values
  ('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sede A1', 'Calle 1 # 1-01'),
  ('a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sede A2', 'Calle 2 # 2-02'),
  ('b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Sede B1', 'Carrera 3 # 3-03');

insert into public.memberships (tenant_id, sede_id, user_id, role) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, '11111111-1111-1111-1111-111111111111', 'owner'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', null, '22222222-2222-2222-2222-222222222222', 'admin'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', '33333333-3333-3333-3333-333333333333', 'cashier'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', null, '44444444-4444-4444-4444-444444444444', 'owner');

insert into public.platform_admins (user_id) values
  ('55555555-5555-5555-5555-555555555555');

-- 1. El trigger de auth.users crea un perfil por usuario.
select is(
  (select count(*)::int from public.profiles),
  6,
  'handle_new_user crea un perfil por cada usuario de Auth'
);

-- ---------------------------------------------------------------------------
-- Owner del tenant A
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

-- 2-5. Solo ve su tenant, sus dos sedes y las tres membresías de su tenant.
select is((select count(*)::int from public.tenants), 1, 'owner A solo ve un tenant');
select is((select name from public.tenants), 'Parqueadero A', 'owner A ve su propio tenant');
select is((select count(*)::int from public.sedes), 2, 'owner A ve las dos sedes de su tenant');
select is((select count(*)::int from public.memberships), 3, 'owner A ve solo las membresías de su tenant');

reset role;

-- ---------------------------------------------------------------------------
-- Cashier del tenant A (asignado a Sede A1)
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '33333333-3333-3333-3333-333333333333', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

-- 6-9. Ve su tenant, solo su sede y solo su membresía; no puede crear sedes.
select is((select count(*)::int from public.tenants), 1, 'cashier A ve su tenant');
select is((select name from public.sedes), 'Sede A1', 'cashier A solo ve la sede asignada');
select is((select count(*)::int from public.memberships), 1, 'cashier A solo ve su propia membresía');

select throws_ok(
  $$ insert into public.sedes (tenant_id, name, address)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sede pirata', 'Calle 99') $$,
  '42501',
  null,
  'cashier A no puede crear sedes'
);

reset role;

-- ---------------------------------------------------------------------------
-- Admin del tenant A
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '22222222-2222-2222-2222-222222222222', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

-- 10-11. Admin ve las dos sedes y es reconocido como admin del tenant (no owner).
select is((select count(*)::int from public.sedes), 2, 'admin A ve las dos sedes de su tenant');
select is(
  private.is_tenant_admin('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid),
  true,
  'admin A es tenant admin de su tenant'
);

reset role;

-- ---------------------------------------------------------------------------
-- Owner del tenant B
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '44444444-4444-4444-4444-444444444444', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

-- 12-14. Aislamiento total frente al tenant A.
select is((select count(*)::int from public.tenants), 1, 'owner B solo ve un tenant');
select is((select name from public.tenants), 'Parqueadero B', 'owner B ve su propio tenant');
select is((select count(*)::int from public.sedes), 1, 'owner B solo ve su sede');

reset role;

-- ---------------------------------------------------------------------------
-- Platform admin (sin membresía en ningún tenant)
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '55555555-5555-5555-5555-555555555555', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

-- 15-16. Verifica su propio rol, pero RLS no le da acceso a datos de tenants:
-- el panel de plataforma usa service_role en el servidor tras autorizar y auditar.
select is((select count(*)::int from public.platform_admins), 1, 'platform admin ve su propia fila');
select is((select count(*)::int from public.tenants), 0, 'platform admin no accede a tenants vía RLS');

reset role;

-- ---------------------------------------------------------------------------
-- Usuario autenticado sin membresía (outsider)
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '66666666-6666-6666-6666-666666666666', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

-- 17-19. No ve datos de negocio; solo su propio perfil.
select is((select count(*)::int from public.tenants), 0, 'outsider no ve tenants');
select is((select count(*)::int from public.sedes), 0, 'outsider no ve sedes');
select is((select count(*)::int from public.profiles), 1, 'outsider solo ve su propio perfil');

reset role;

-- ---------------------------------------------------------------------------
-- Rol anónimo
-- ---------------------------------------------------------------------------

set local role anon;

-- 20. Sin grants ni políticas para anon: acceso denegado.
select throws_ok(
  $$ select * from public.tenants $$,
  '42501',
  null,
  'anon no tiene privilegios sobre tenants'
);

reset role;

-- ---------------------------------------------------------------------------
-- Intentos de escritura cruzada del owner A
-- ---------------------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '11111111-1111-1111-1111-111111111111', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

-- 21. No puede insertar una sede en el tenant B.
select throws_ok(
  $$ insert into public.sedes (tenant_id, name, address)
     values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Sede intrusa', 'Calle 99') $$,
  '42501',
  null,
  'owner A no puede crear sedes en el tenant B'
);

-- 22. No puede modificar el tenant B: RLS filtra la fila y el nombre no cambia.
update public.tenants
set name = 'Tenant hackeado'
where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

reset role;

select is(
  (select name from public.tenants where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  'Parqueadero B',
  'owner A no puede actualizar el tenant B'
);

select * from finish();

rollback;
