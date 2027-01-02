import {
  CAJA_ERROR_CODES,
  MENSAJE_ERROR_GENERAL,
  MENSAJE_ERROR_RED,
  type CajaDomainErrorCode,
  type CajaErrorCode,
  type CajaFieldErrors,
} from "./types";

export class CajaActionError extends Error {
  readonly code: CajaErrorCode;
  readonly fieldErrors: CajaFieldErrors;

  constructor(code: CajaErrorCode, message: string, fieldErrors: CajaFieldErrors = {}) {
    super(message);
    this.name = "CajaActionError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function esCodigoDominio(code: string | null | undefined): code is CajaDomainErrorCode {
  return Boolean(code) && (CAJA_ERROR_CODES as readonly string[]).includes(code as string);
}

export function esErrorDeRed(
  code: string | null | undefined,
  message: string | null | undefined,
): boolean {
  if (code && code !== "UNKNOWN") {
    return false;
  }

  return /fetch|network|failed to fetch|econn|enotfound|timeout|sin conexión/i.test(message ?? "");
}

/** Traduce un error de PostgREST/Supabase a un resultado seguro para la UI. */
export function mapearErrorCaja(
  error: { code?: string | null; message?: string | null; details?: string | null } | null,
  fallback: string,
): { ok: false; code: CajaErrorCode; message: string } {
  const code = error?.code ?? null;

  if (esCodigoDominio(code)) {
    return {
      ok: false,
      code,
      message: error?.message?.trim() || fallback,
    };
  }

  const detalle = `${error?.message ?? ""} ${error?.details ?? ""}`.trim();

  if (!code || esErrorDeRed(code, detalle)) {
    if (code) {
      console.error("[caja] Error de conexión con Supabase:", code, detalle);
    }
    return { ok: false, code: "NETWORK", message: MENSAJE_ERROR_RED };
  }

  console.error("[caja] Error inesperado de base de datos:", code, detalle);
  return { ok: false, code: "UNKNOWN", message: fallback || MENSAJE_ERROR_GENERAL };
}
