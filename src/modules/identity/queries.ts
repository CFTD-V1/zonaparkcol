import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

import type { MemberRole } from "./access";

export type TenantStatus = Database["public"]["Enums"]["tenant_status"];

export type SessionUser = {
  id: string;
  email: string | null;
  fullName: string;
};

export type MembershipSummary = {
  membershipId: string;
  role: MemberRole;
  tenantId: string;
  tenantName: string;
  tenantStatus: TenantStatus;
  sedeId: string | null;
  sedeName: string | null;
};

/**
 * Data Access Layer de identidad.
 * Todos los métodos se ejecutan en el servidor con la sesión del usuario;
 * RLS sigue siendo la última barrera de aislamiento.
 */

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("[identity] No se pudo leer el perfil:", profileError.code);
  }

  const fallbackName = user.email?.split("@")[0] ?? "Usuario";

  return {
    id: user.id,
    email: user.email ?? profile?.email ?? null,
    fullName: profile?.full_name?.trim() || fallbackName,
  };
});

export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export const getMembershipsForUser = cache(async (): Promise<MembershipSummary[]> => {
  const user = await getSessionUser();
  if (!user) {
    return [];
  }

  const supabase = await createClient();
  const { data: membershipRows, error: membershipsError } = await supabase
    .from("memberships")
    .select("id, role, tenant_id, sede_id, created_at")
    .eq("user_id", user.id)
    .eq("active", true)
    .order("created_at", { ascending: true });

  if (membershipsError) {
    console.error("[identity] No se pudieron leer las membresías:", membershipsError.code);
    throw new Error("No fue posible cargar los parqueaderos asignados.");
  }

  if (!membershipRows || membershipRows.length === 0) {
    return [];
  }

  const tenantIds = [...new Set(membershipRows.map((row) => row.tenant_id))];
  const sedeIds = [
    ...new Set(
      membershipRows
        .map((row) => row.sede_id)
        .filter((sedeId): sedeId is string => sedeId !== null),
    ),
  ];

  const { data: tenantRows, error: tenantsError } = await supabase
    .from("tenants")
    .select("id, name, status")
    .in("id", tenantIds);

  if (tenantsError) {
    console.error("[identity] No se pudieron leer los tenants:", tenantsError.code);
    throw new Error("No fue posible cargar los parqueaderos asignados.");
  }

  let sedeRows: { id: string; name: string }[] = [];

  if (sedeIds.length > 0) {
    const { data, error: sedesError } = await supabase
      .from("sedes")
      .select("id, name")
      .in("id", sedeIds);

    if (sedesError) {
      console.error("[identity] No se pudieron leer las sedes:", sedesError.code);
      throw new Error("No fue posible cargar los parqueaderos asignados.");
    }

    sedeRows = data ?? [];
  }

  const tenantsById = new Map((tenantRows ?? []).map((tenant) => [tenant.id, tenant]));
  const sedesById = new Map(sedeRows.map((sede) => [sede.id, sede]));

  return membershipRows.flatMap((row) => {
    const tenant = tenantsById.get(row.tenant_id);
    if (!tenant) {
      return [];
    }

    return [
      {
        membershipId: row.id,
        role: row.role,
        tenantId: tenant.id,
        tenantName: tenant.name,
        tenantStatus: tenant.status,
        sedeId: row.sede_id,
        sedeName: row.sede_id ? (sedesById.get(row.sede_id)?.name ?? null) : null,
      },
    ];
  });
});

export const isPlatformAdmin = cache(async (): Promise<boolean> => {
  const user = await getSessionUser();
  if (!user) {
    return false;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[identity] No se pudo verificar el rol de plataforma:", error.code);
    return false;
  }

  return Boolean(data);
});

export async function requirePlatformAdmin(): Promise<SessionUser> {
  const user = await requireSessionUser();
  const isAdmin = await isPlatformAdmin();

  if (!isAdmin) {
    redirect("/app");
  }

  return user;
}
