import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { MemberRole, TenantStatus } from "@/modules/identity/access";

export type SedeAccesible = {
  sedeId: string;
  nombre: string;
  direccion: string;
  ciudad: string;
  departamento: string;
  activa: boolean;
  capacidadTotal: number | null;
  permiteSobrecupo: boolean;
  tenantId: string;
  tenantNombre: string;
  tenantEstado: TenantStatus;
  rol: MemberRole;
};

const ROLE_PRIORITY: Record<MemberRole, number> = {
  owner: 1,
  admin: 2,
  cashier: 3,
};

/**
 * Sedes que el usuario puede operar según sus membresías activas.
 * La consulta usa el JWT del usuario: RLS ya limita las filas y aquí solo se
 * cruzan miembros, sedes y tenants para resolver el rol efectivo por sede.
 */
export const getSedesAccesibles = cache(async (): Promise<SedeAccesible[]> => {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return [];
  }

  const [membershipsResult, sedesResult, tenantsResult] = await Promise.all([
    supabase
      .from("memberships")
      .select("tenant_id, sede_id, role")
      .eq("user_id", user.id)
      .eq("active", true),
    supabase
      .from("sedes")
      .select(
        "id, tenant_id, name, address, city, department, active, capacidad_total, permite_sobrecupo",
      )
      .order("name", { ascending: true }),
    supabase.from("tenants").select("id, name, status"),
  ]);

  const firstError = membershipsResult.error ?? sedesResult.error ?? tenantsResult.error ?? null;

  if (firstError) {
    console.error("[caja] No se pudieron cargar las sedes accesibles:", firstError.code);
    throw new Error("No fue posible cargar las sedes disponibles.");
  }

  const memberships = membershipsResult.data ?? [];
  const sedes = sedesResult.data ?? [];
  const tenants = tenantsResult.data ?? [];

  if (memberships.length === 0) {
    return [];
  }

  const tenantsById = new Map(tenants.map((tenant) => [tenant.id, tenant]));

  const accesibles: SedeAccesible[] = [];

  for (const sede of sedes) {
    const tenant = tenantsById.get(sede.tenant_id);
    if (!tenant) {
      continue;
    }

    const candidatos = memberships.filter(
      (membership) =>
        membership.tenant_id === sede.tenant_id &&
        (membership.sede_id === null || membership.sede_id === sede.id),
    );

    if (candidatos.length === 0) {
      continue;
    }

    const mejorRol = candidatos.reduce<MemberRole>(
      (actual, candidato) =>
        ROLE_PRIORITY[candidato.role] < ROLE_PRIORITY[actual] ? candidato.role : actual,
      candidatos[0]!.role,
    );

    accesibles.push({
      sedeId: sede.id,
      nombre: sede.name,
      direccion: sede.address,
      ciudad: sede.city,
      departamento: sede.department,
      activa: sede.active,
      capacidadTotal: sede.capacidad_total,
      permiteSobrecupo: sede.permite_sobrecupo,
      tenantId: tenant.id,
      tenantNombre: tenant.name,
      tenantEstado: tenant.status,
      rol: mejorRol,
    });
  }

  return accesibles.sort(
    (a, b) =>
      a.tenantNombre.localeCompare(b.tenantNombre, "es") || a.nombre.localeCompare(b.nombre, "es"),
  );
});
