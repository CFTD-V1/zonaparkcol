import type { Database } from "@/types/database.types";

export type MemberRole = Database["public"]["Enums"]["member_role"];

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: "Dueño",
  admin: "Administrador",
  cashier: "Cajero",
};

export type TenantStatus = Database["public"]["Enums"]["tenant_status"];

export const TENANT_STATUS_LABELS: Record<TenantStatus, string> = {
  trial: "Prueba gratis",
  active: "Activa",
  suspended: "Suspendida por mora",
  cancelled: "Cancelada",
};

const SAFE_NEXT_BASE = "http://zonaparkcol.invalid";
const ALLOWED_NEXT_PATHS = ["/app", "/admin"] as const;

/**
 * Sanitiza el parámetro `next` usado tras el login para evitar open redirects.
 * Solo permite rutas internas bajo /app o /admin.
 */
export function sanitizeNextPath(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const candidate = value.trim();
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return null;
  }

  try {
    const url = new URL(candidate, SAFE_NEXT_BASE);
    if (url.origin !== SAFE_NEXT_BASE) {
      return null;
    }

    const isAllowed = ALLOWED_NEXT_PATHS.some(
      (base) => url.pathname === base || url.pathname.startsWith(`${base}/`),
    );

    return isAllowed ? `${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
}

export type LandingContext = {
  hasMembership: boolean;
  isPlatformAdmin: boolean;
};

/**
 * Decide a dónde enviar al usuario después de iniciar sesión.
 * Un super-admin sin parqueadero asignado aterriza en /admin; el resto en /app.
 */
export function resolveLandingPath({ hasMembership, isPlatformAdmin }: LandingContext): string {
  return isPlatformAdmin && !hasMembership ? "/admin" : "/app";
}

export function roleLabel(role: MemberRole): string {
  return ROLE_LABELS[role];
}
