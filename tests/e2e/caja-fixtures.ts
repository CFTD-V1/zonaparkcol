import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../../src/types/database.types";

import { createAdminClient, DEMO_PASSWORD, loadTestEnv } from "./helpers";

/**
 * Parqueadero aislado para una prueba E2E de caja.
 *
 * Turnos, tickets y pagos son inmutables por diseño (ADR 0004): ni siquiera service_role puede
 * borrarlos. Por eso cada prueba crea su propio tenant, sedes, tarifa y usuarios con ids únicos
 * en vez de reutilizar el seed demo. Así las pruebas no dependen del orden, pueden correr en
 * paralelo y nunca ensucian los datos demo; los registros que quedan son inertes y la base de
 * CI se recrea en cada ejecución.
 */
export type ParqueaderoE2E = {
  tenantId: string;
  nombre: string;
  sedeId: string;
  /** Otra sede del mismo tenant, a la que el cajero no tiene acceso. */
  otraSedeId: string;
  tipoCarroId: string;
  cajeroEmail: string;
  adminEmail: string;
};

type Admin = SupabaseClient<Database>;

function check(error: { message: string } | null, contexto: string): void {
  if (error) {
    throw new Error(`${contexto}: ${error.message}`);
  }
}

async function crearUsuario(admin: Admin, email: string, fullName: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  check(error, `No se pudo crear el usuario ${email}`);
  return data.user!.id;
}

export async function crearParqueaderoE2E(): Promise<ParqueaderoE2E> {
  const admin = createAdminClient();
  const slug = randomUUID().slice(0, 8);
  const tenantId = randomUUID();
  const sedeId = randomUUID();
  const otraSedeId = randomUUID();
  const tipoCarroId = randomUUID();
  const nombre = `Parqueadero E2E ${slug}`;

  const { error: tenantError } = await admin
    .from("tenants")
    .insert({ id: tenantId, name: nombre, status: "trial" });
  check(tenantError, "No se pudo crear el tenant E2E");

  const { error: sedesError } = await admin.from("sedes").insert([
    {
      id: sedeId,
      tenant_id: tenantId,
      name: "Sede E2E",
      address: "Calle 1 # 1-01",
      city: "Neiva",
      department: "Huila",
      capacidad_total: 10,
      permite_sobrecupo: false,
    },
    {
      id: otraSedeId,
      tenant_id: tenantId,
      name: "Sede E2E Norte",
      address: "Calle 2 # 2-02",
      city: "Neiva",
      department: "Huila",
      capacidad_total: 10,
      permite_sobrecupo: false,
    },
  ]);
  check(sedesError, "No se pudieron crear las sedes E2E");

  const { error: tipoError } = await admin.from("tipos_vehiculo").insert({
    id: tipoCarroId,
    tenant_id: tenantId,
    sede_id: sedeId,
    codigo: "carro",
    nombre: "Carro",
    capacidad: 5,
    activo: true,
    orden: 1,
  });
  check(tipoError, "No se pudo crear el tipo de vehículo E2E");

  // $3.500 por hora o fracción, sin minutos de gracia: cualquier estadía corta cobra $3.500.
  const { error: tarifaError } = await admin.from("tarifas").insert({
    tenant_id: tenantId,
    sede_id: sedeId,
    tipo_vehiculo_id: tipoCarroId,
    nombre: "Hora o fracción · Carro",
    precio_primer_tramo_cop: 3_500,
    minutos_primer_tramo: 60,
    precio_tramo_siguiente_cop: 3_500,
    minutos_tramo_siguiente: 60,
    minutos_gracia: 0,
    vigente_desde: "2026-01-01T00:00:00.000Z",
    activa: true,
  });
  check(tarifaError, "No se pudo crear la tarifa E2E");

  const cajeroEmail = `e2e-${slug}-cajero@zonaparkcol.test`;
  const adminEmail = `e2e-${slug}-admin@zonaparkcol.test`;
  const cajeroId = await crearUsuario(admin, cajeroEmail, "Cajera Prueba");
  const adminId = await crearUsuario(admin, adminEmail, "Admin Prueba");

  const { error: membershipError } = await admin.from("memberships").insert([
    { tenant_id: tenantId, sede_id: sedeId, user_id: cajeroId, role: "cashier" },
    { tenant_id: tenantId, sede_id: null, user_id: adminId, role: "admin" },
  ]);
  check(membershipError, "No se pudieron crear las membresías E2E");

  return { tenantId, nombre, sedeId, otraSedeId, tipoCarroId, cajeroEmail, adminEmail };
}

/** Cambia el estado comercial del tenant (por ejemplo, a suspendido por mora). */
export async function cambiarEstadoTenant(
  tenantId: string,
  status: Database["public"]["Enums"]["tenant_status"],
): Promise<void> {
  const { error } = await createAdminClient().from("tenants").update({ status }).eq("id", tenantId);
  check(error, "No se pudo cambiar el estado del tenant E2E");
}

/** Cliente con la sesión real de un usuario: pasa por RLS igual que la app. */
async function clienteComo(email: string): Promise<SupabaseClient<Database>> {
  loadTestEnv();
  const client = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { error } = await client.auth.signInWithPassword({ email, password: DEMO_PASSWORD });
  check(error, `No se pudo iniciar sesión como ${email}`);
  return client;
}

/** El cajero abre turno con las mismas funciones SQL que usa la app (sin pasar por la UI). */
export async function abrirTurno(parqueadero: ParqueaderoE2E): Promise<SupabaseClient<Database>> {
  const cajero = await clienteComo(parqueadero.cajeroEmail);
  const { error } = await cajero.rpc("abrir_turno", {
    p_sede_id: parqueadero.sedeId,
    p_base_efectivo_cop: 50_000,
    p_client_operation_id: randomUUID(),
  });
  check(error, "No se pudo abrir el turno E2E");
  return cajero;
}

/** Abre turno y deja un carro estacionado con la placa dada. */
export async function abrirTurnoConVehiculo(
  parqueadero: ParqueaderoE2E,
  placa: string,
): Promise<void> {
  const cajero = await abrirTurno(parqueadero);
  const { error } = await cajero.rpc("registrar_entrada", {
    p_sede_id: parqueadero.sedeId,
    p_placa: placa,
    p_tipo_vehiculo_id: parqueadero.tipoCarroId,
    p_client_operation_id: randomUUID(),
  });
  check(error, "No se pudo registrar la entrada E2E");
}
