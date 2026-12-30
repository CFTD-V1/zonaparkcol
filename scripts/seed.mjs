#!/usr/bin/env node
/**
 * Seed de desarrollo para ZonaParkCol.
 *
 * Crea (o actualiza) usuarios demo en Supabase Auth y su tenancy asociada:
 *   - Parqueadero El Centro (tenant A) con dos sedes y tres roles
 *   - Parqueadero La Tatacoa (tenant B) para probar aislamiento
 *   - Un super-admin de plataforma sin parqueadero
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
  },
  {
    id: "a1000000-0000-4000-8000-000000000002",
    tenant_id: TENANTS.centro.id,
    name: "La Terminal",
    address: "Carrera 1 # 12-40, frente a la Terminal",
    city: "Neiva",
    department: "Huila",
  },
  {
    id: "b1000000-0000-4000-8000-000000000001",
    tenant_id: TENANTS.tatacoa.id,
    name: "Principal",
    address: "Carrera 7 # 8-15",
    city: "Neiva",
    department: "Huila",
  },
];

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
  console.log(`  • ${SEDES.length} sedes`);
  console.log(`  • ${membershipRows.length} membresías`);
  console.log(`  • ${leadCount ?? 0} solicitudes de demo existentes\n`);
  console.log("Listo. Inicia sesión en http://localhost:3000/login");
}

main().catch((error) => {
  console.error("\nEl seed falló:", error.message);
  process.exitCode = 1;
});
