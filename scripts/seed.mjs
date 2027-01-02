#!/usr/bin/env node
/**
 * Seed de desarrollo para ZonaParkCol.
 *
 * Crea (o actualiza) usuarios demo en Supabase Auth y su tenancy asociada:
 *   - Parqueadero El Centro (tenant A) con dos sedes y tres roles
 *   - Parqueadero La Tatacoa (tenant B) para probar aislamiento
 *   - Un super-admin de plataforma sin parqueadero
 *   - Catálogos de caja: tipos de vehículo, tarifas, cupos y una mensualidad demo
 *   - Un turno histórico cerrado en La Terminal (sin tickets) para mostrar el
 *     último cierre en caja; se omite si ya existe para respetar la inmutabilidad.
 *
 * Uso: npm run db:seed  (requiere `npm run db:reset` antes la primera vez)
 * Solo debe ejecutarse contra el entorno local: usa la service_role key.
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error(
    "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY. Ejecuta con: npm run db:seed",
  );
  process.exit(1);
}

if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url)) {
  console.error("Este seed es solo para desarrollo local (URL de Supabase no local detectada).");
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_PASSWORD = "ZonaPark2026";

const TENANTS = {
  centro: {
    id: "a0000000-0000-4000-8000-000000000001",
    name: "Parqueadero El Centro",
    legal_name: "Parqueadero El Centro S.A.S.",
    contact_name: "Marcela Ramírez",
    contact_email: "dueno@zonaparkcol.co",
    contact_phone: "+57 310 000 0001",
    status: "trial",
  },
  tatacoa: {
    id: "b0000000-0000-4000-8000-000000000002",
    name: "Parqueadero La Tatacoa",
    legal_name: null,
    contact_name: "Luis Perdomo",
    contact_email: "dueno2@zonaparkcol.co",
    contact_phone: "+57 310 000 0004",
    status: "trial",
  },
};

const SEDES = [
  {
    id: "a1000000-0000-4000-8000-000000000001",
    tenant_id: TENANTS.centro.id,
    name: "Centro",
    address: "Calle 5 # 4-21, Centro",
    city: "Neiva",
    department: "Huila",
    capacidad_total: 40,
    permite_sobrecupo: false,
  },
  {
    id: "a1000000-0000-4000-8000-000000000002",
    tenant_id: TENANTS.centro.id,
    name: "La Terminal",
    address: "Carrera 1 # 12-40, frente a la Terminal",
    city: "Neiva",
    department: "Huila",
    capacidad_total: 18,
    permite_sobrecupo: true,
  },
  {
    id: "b1000000-0000-4000-8000-000000000001",
    tenant_id: TENANTS.tatacoa.id,
    name: "Principal",
    address: "Carrera 7 # 8-15",
    city: "Neiva",
    department: "Huila",
    capacidad_total: 10,
    permite_sobrecupo: false,
  },
];

const SEDE_CENTRO = SEDES[0].id;
const SEDE_TERMINAL = SEDES[1].id;
const SEDE_TATACOA = SEDES[2].id;

const TIPOS_VEHICULO = [
  {
    id: "a2000000-0000-4000-8000-000000000001",
    tenant_id: TENANTS.centro.id,
    sede_id: SEDE_CENTRO,
    codigo: "carro",
    nombre: "Carro",
    capacidad: 24,
    activo: true,
    orden: 1,
  },
  {
    id: "a2000000-0000-4000-8000-000000000002",
    tenant_id: TENANTS.centro.id,
    sede_id: SEDE_CENTRO,
    codigo: "moto",
    nombre: "Moto",
    capacidad: 12,
    activo: true,
    orden: 2,
  },
  {
    id: "a2000000-0000-4000-8000-000000000003",
    tenant_id: TENANTS.centro.id,
    sede_id: SEDE_CENTRO,
    codigo: "camioneta",
    nombre: "Camioneta",
    capacidad: 4,
    activo: true,
    orden: 3,
  },
  {
    id: "a2000000-0000-4000-8000-000000000011",
    tenant_id: TENANTS.centro.id,
    sede_id: SEDE_TERMINAL,
    codigo: "carro",
    nombre: "Carro",
    capacidad: 12,
    activo: true,
    orden: 1,
  },
  {
    id: "a2000000-0000-4000-8000-000000000012",
    tenant_id: TENANTS.centro.id,
    sede_id: SEDE_TERMINAL,
    codigo: "moto",
    nombre: "Moto",
    capacidad: 6,
    activo: true,
    orden: 2,
  },
  {
    id: "b2000000-0000-4000-8000-000000000001",
    tenant_id: TENANTS.tatacoa.id,
    sede_id: SEDE_TATACOA,
    codigo: "carro",
    nombre: "Carro",
    capacidad: 7,
    activo: true,
    orden: 1,
  },
  {
    id: "b2000000-0000-4000-8000-000000000002",
    tenant_id: TENANTS.tatacoa.id,
    sede_id: SEDE_TATACOA,
    codigo: "moto",
    nombre: "Moto",
    capacidad: 3,
    activo: true,
    orden: 2,
  },
];

function tarifa(definition) {
  return {
    tenant_id: TENANTS.centro.id,
    precio_primer_tramo_cop: 3_500,
    minutos_primer_tramo: 60,
    precio_tramo_siguiente_cop: 3_500,
    minutos_tramo_siguiente: 60,
    minutos_gracia: 0,
    vigente_desde: "2026-01-01T00:00:00.000Z",
    vigente_hasta: null,
    activa: true,
    ...definition,
  };
}

const TARIFAS = [
  tarifa({
    id: "a3000000-0000-4000-8000-000000000001",
    sede_id: SEDE_CENTRO,
    tipo_vehiculo_id: "a2000000-0000-4000-8000-000000000001",
    nombre: "Hora o fracción · Carro",
    precio_primer_tramo_cop: 3_500,
    precio_tramo_siguiente_cop: 3_500,
  }),
  tarifa({
    id: "a3000000-0000-4000-8000-000000000002",
    sede_id: SEDE_CENTRO,
    tipo_vehiculo_id: "a2000000-0000-4000-8000-000000000002",
    nombre: "Hora o fracción · Moto",
    precio_primer_tramo_cop: 2_000,
    precio_tramo_siguiente_cop: 2_000,
  }),
  tarifa({
    id: "a3000000-0000-4000-8000-000000000003",
    sede_id: SEDE_CENTRO,
    tipo_vehiculo_id: "a2000000-0000-4000-8000-000000000003",
    nombre: "Hora o fracción · Camioneta",
    precio_primer_tramo_cop: 4_500,
    precio_tramo_siguiente_cop: 4_500,
  }),
  tarifa({
    id: "a3000000-0000-4000-8000-000000000011",
    sede_id: SEDE_TERMINAL,
    tipo_vehiculo_id: "a2000000-0000-4000-8000-000000000011",
    nombre: "Hora o fracción · Carro",
    precio_primer_tramo_cop: 3_000,
    precio_tramo_siguiente_cop: 3_000,
  }),
  tarifa({
    id: "a3000000-0000-4000-8000-000000000012",
    sede_id: SEDE_TERMINAL,
    tipo_vehiculo_id: "a2000000-0000-4000-8000-000000000012",
    nombre: "Hora o fracción · Moto",
    precio_primer_tramo_cop: 1_800,
    precio_tramo_siguiente_cop: 1_800,
  }),
  tarifa({
    id: "b3000000-0000-4000-8000-000000000001",
    tenant_id: TENANTS.tatacoa.id,
    sede_id: SEDE_TATACOA,
    tipo_vehiculo_id: "b2000000-0000-4000-8000-000000000001",
    nombre: "Hora o fracción · Carro",
    precio_primer_tramo_cop: 3_000,
    precio_tramo_siguiente_cop: 3_000,
  }),
  tarifa({
    id: "b3000000-0000-4000-8000-000000000002",
    tenant_id: TENANTS.tatacoa.id,
    sede_id: SEDE_TATACOA,
    tipo_vehiculo_id: "b2000000-0000-4000-8000-000000000002",
    nombre: "Hora o fracción · Moto",
    precio_primer_tramo_cop: 1_500,
    precio_tramo_siguiente_cop: 1_500,
  }),
];

const DIA_MS = 86_400_000;
const hoy = new Date();
const mensualidadDesde = new Date(hoy.getTime() - 30 * DIA_MS).toISOString().slice(0, 10);
const mensualidadHasta = new Date(hoy.getTime() + 60 * DIA_MS).toISOString().slice(0, 10);

const MENSUALIDADES = [
  {
    id: "a4000000-0000-4000-8000-000000000001",
    tenant_id: TENANTS.centro.id,
    sede_id: SEDE_CENTRO,
    placa: "MNU123",
    titular: "Mensualidad demo · El Centro",
    vigente_desde: mensualidadDesde,
    vigente_hasta: mensualidadHasta,
    activa: true,
  },
  {
    id: "b4000000-0000-4000-8000-000000000001",
    tenant_id: TENANTS.tatacoa.id,
    sede_id: SEDE_TATACOA,
    placa: "MNU456",
    titular: "Mensualidad demo · La Tatacoa",
    vigente_desde: mensualidadDesde,
    vigente_hasta: mensualidadHasta,
    activa: true,
  },
];

const TURNO_HISTORICO = {
  id: "a5000000-0000-4000-8000-000000000001",
  tenant_id: TENANTS.centro.id,
  sede_id: SEDE_TERMINAL,
  estado: "cerrado",
  abierto_at: "2026-12-29T13:00:00.000Z",
  cerrado_at: "2026-12-29T21:00:00.000Z",
  base_efectivo_cop: 80_000,
  client_operation_id: "01000000-0000-4000-8000-000000000099",
  cierre_client_operation_id: "01000000-0000-4000-8000-000000000098",
  contado_efectivo_cop: 80_000,
  contado_transferencia_cop: 0,
  contado_otro_cop: 0,
  esperado_efectivo_cop: 80_000,
  esperado_transferencia_cop: 0,
  esperado_otro_cop: 0,
  diferencia_efectivo_cop: 0,
  diferencia_transferencia_cop: 0,
  diferencia_otro_cop: 0,
  total_vehiculos: 0,
  total_mensualidades: 0,
  total_ventas_cop: 0,
  observacion: "Turno de ejemplo cerrado sin novedades.",
  autorizo_tickets_abiertos: false,
  motivo_autorizacion: null,
};

const USERS = [
  {
    email: "dueno@zonaparkcol.co",
    fullName: "Marcela Ramírez",
    memberships: [{ tenant: TENANTS.centro, sedeId: null, role: "owner" }],
    platformAdmin: false,
    description: "Dueña · Parqueadero El Centro (todas las sedes)",
  },
  {
    email: "admin@zonaparkcol.co",
    fullName: "Andrea Rojas",
    memberships: [{ tenant: TENANTS.centro, sedeId: null, role: "admin" }],
    platformAdmin: false,
    description: "Administradora · Parqueadero El Centro (todas las sedes)",
  },
  {
    email: "cajero@zonaparkcol.co",
    fullName: "Jhon Perdomo",
    memberships: [
      { tenant: TENANTS.centro, sedeId: "a1000000-0000-4000-8000-000000000001", role: "cashier" },
    ],
    platformAdmin: false,
    description: "Cajero · Parqueadero El Centro / Sede Centro",
  },
  {
    email: "dueno2@zonaparkcol.co",
    fullName: "Luis Perdomo",
    memberships: [{ tenant: TENANTS.tatacoa, sedeId: null, role: "owner" }],
    platformAdmin: false,
    description: "Dueño · Parqueadero La Tatacoa (tenant distinto)",
  },
  {
    email: "plataforma@zonaparkcol.co",
    fullName: "Cristian Tafur",
    memberships: [],
    platformAdmin: true,
    description: "Super-admin de plataforma (sin parqueadero)",
  },
];

function assertNoError(error, context) {
  if (error) {
    throw new Error(`${context}: ${error.message ?? JSON.stringify(error)}`);
  }
}

async function listAllUsers() {
  const users = [];
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    assertNoError(error, "No se pudieron listar usuarios de Auth");
    users.push(...data.users);
    if (data.users.length < 1000) {
      break;
    }
  }
  return users;
}

async function ensureUser(existingByEmail, { email, fullName }) {
  const existing = existingByEmail.get(email);

  if (existing) {
    const { data, error } = await supabase.auth.admin.updateUserById(existing.id, {
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    assertNoError(error, `No se pudo actualizar ${email}`);
    return data.user;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  assertNoError(error, `No se pudo crear ${email}`);
  return data.user;
}

async function main() {
  console.log("Sembrando datos demo de ZonaParkCol…\n");

  const { error: tenantError } = await supabase
    .from("tenants")
    .upsert(Object.values(TENANTS), { onConflict: "id" });
  assertNoError(tenantError, "No se pudieron crear los tenants");

  const { error: sedeError } = await supabase.from("sedes").upsert(SEDES, { onConflict: "id" });
  assertNoError(sedeError, "No se pudieron crear las sedes");

  const { error: tiposError } = await supabase
    .from("tipos_vehiculo")
    .upsert(TIPOS_VEHICULO, { onConflict: "id" });
  assertNoError(tiposError, "No se pudieron crear los tipos de vehículo");

  const { error: tarifasError } = await supabase
    .from("tarifas")
    .upsert(TARIFAS, { onConflict: "id" });
  assertNoError(tarifasError, "No se pudieron crear las tarifas");

  const { error: mensualidadesError } = await supabase
    .from("mensualidades")
    .upsert(MENSUALIDADES, { onConflict: "id" });
  assertNoError(mensualidadesError, "No se pudieron crear las mensualidades demo");

  const existingByEmail = new Map((await listAllUsers()).map((user) => [user.email, user]));

  const membershipRows = [];
  const demoSummary = [];

  for (const definition of USERS) {
    const user = await ensureUser(existingByEmail, definition);
    if (!user) {
      throw new Error(`No se obtuvo usuario para ${definition.email}`);
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ id: user.id, full_name: definition.fullName, email: definition.email });
    assertNoError(profileError, `No se pudo actualizar el perfil de ${definition.email}`);

    for (const membership of definition.memberships) {
      membershipRows.push({
        tenant_id: membership.tenant.id,
        sede_id: membership.sedeId,
        user_id: user.id,
        role: membership.role,
        active: true,
      });
    }

    if (definition.platformAdmin) {
      const { error } = await supabase
        .from("platform_admins")
        .upsert({ user_id: user.id }, { onConflict: "user_id" });
      assertNoError(error, `No se pudo dar rol de plataforma a ${definition.email}`);
    } else {
      const { error } = await supabase.from("platform_admins").delete().eq("user_id", user.id);
      assertNoError(error, `No se pudo limpiar rol de plataforma de ${definition.email}`);
    }

    demoSummary.push({ ...definition, userId: user.id });
  }

  // Reemplazamos las membresías de los usuarios demo para que el seed sea idempotente
  // (el índice único usa coalesce(sede_id), que no se puede usar con upsert de PostgREST).
  const demoUserIds = demoSummary.map((user) => user.userId);
  const { error: deleteError } = await supabase
    .from("memberships")
    .delete()
    .in("user_id", demoUserIds);
  assertNoError(deleteError, "No se pudieron limpiar membresías previas");

  if (membershipRows.length > 0) {
    const { error: membershipError } = await supabase.from("memberships").insert(membershipRows);
    assertNoError(membershipError, "No se pudieron crear las membresías");
  }

  // Turno histórico cerrado: no se actualiza ni elimina (trigger de inmutabilidad).
  // Solo se inserta la primera vez; si ya existe, el seed sigue siendo idempotente.
  const adminUser = demoSummary.find((user) => user.email === "admin@zonaparkcol.co");
  if (!adminUser) {
    throw new Error("No se encontró la usuaria administradora demo para el turno histórico.");
  }

  const { data: existingTurno, error: turnoQueryError } = await supabase
    .from("turnos")
    .select("id")
    .eq("id", TURNO_HISTORICO.id)
    .maybeSingle();
  assertNoError(turnoQueryError, "No se pudo consultar el turno histórico");

  let historicalTurnoCreated = false;
  if (!existingTurno) {
    const { error: turnoError } = await supabase.from("turnos").insert({
      ...TURNO_HISTORICO,
      cajero_id: adminUser.userId,
      cerrado_por: adminUser.userId,
    });
    assertNoError(turnoError, "No se pudo crear el turno histórico");
    historicalTurnoCreated = true;
  }

  const { count: leadCount, error: leadError } = await supabase
    .from("demo_requests")
    .select("id", { count: "exact", head: true });
  assertNoError(leadError, "No se pudieron contar solicitudes de demo");

  console.log("Usuarios demo listos (contraseña para todos: " + DEMO_PASSWORD + "):\n");
  for (const user of demoSummary) {
    console.log(`  • ${user.email.padEnd(28)} ${user.description}`);
  }
  console.log("\nDatos creados:");
  console.log(`  • ${Object.keys(TENANTS).length} parqueaderos (tenants)`);
  console.log(`  • ${SEDES.length} sedes con cupos configurados`);
  console.log(`  • ${TIPOS_VEHICULO.length} tipos de vehículo`);
  console.log(`  • ${TARIFAS.length} tarifas vigentes`);
  console.log(`  • ${MENSUALIDADES.length} mensualidades demo`);
  console.log(
    `  • Turno histórico de La Terminal: ${historicalTurnoCreated ? "creado" : "ya existía"}`,
  );
  console.log(`  • ${membershipRows.length} membresías`);
  console.log(`  • ${leadCount ?? 0} solicitudes de demo existentes\n`);
  console.log("Listo. Inicia sesión en http://localhost:3000/login");
}

main().catch((error) => {
  console.error("\nEl seed falló:", error.message);
  process.exitCode = 1;
});
