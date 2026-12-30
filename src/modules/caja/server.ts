import "server-only";

import type { PostgrestError } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

import { mapearErrorCaja } from "./errors";
import type { CajaResult, EstadoCaja } from "./types";

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

/**
 * Ejecuta una llamada RPC de caja con la sesión del usuario.
 * La autorización real vive en RLS y en las funciones SQL (auth.uid()).
 */
export async function ejecutarRpcCaja<T>(
  operacion: (
    supabase: SupabaseServer,
  ) => PromiseLike<{ data: T | null; error: PostgrestError | null }>,
  fallback: string,
): Promise<CajaResult<T>> {
  try {
    const supabase = await createClient();
    const { data, error } = await operacion(supabase);

    if (error) {
      return mapearErrorCaja(error, fallback);
    }

    if (data == null) {
      console.error("[caja] La función SQL no devolvió datos.");
      return { ok: false, code: "UNKNOWN", message: fallback };
    }

    return { ok: true, data };
  } catch (error) {
    console.error(
      "[caja] Fallo inesperado al invocar la función SQL:",
      error instanceof Error ? error.message : "error desconocido",
    );

    return mapearErrorCaja(null, fallback);
  }
}

export async function getEstadoCajaInicial(sedeId: string): Promise<CajaResult<EstadoCaja>> {
  return ejecutarRpcCaja<EstadoCaja>(async (supabase) => {
    const { data, error } = await supabase.rpc("obtener_estado_caja", { p_sede_id: sedeId });
    return { data: data as unknown as EstadoCaja | null, error };
  }, "No pudimos consultar el estado de la caja.");
}
