"use client";

import { useQuery } from "@tanstack/react-query";

import { cotizarSalidaAction, obtenerEstadoCajaAction } from "./actions";
import { CajaActionError } from "./errors";
import {
  MENSAJE_ERROR_RED,
  type CajaResult,
  type CotizacionSalida,
  type EstadoCaja,
} from "./types";

export const cajaKeys = {
  estado: (sedeId: string) => ["caja", "estado", sedeId] as const,
  cotizacion: (ticketId: string) => ["caja", "cotizacion", ticketId] as const,
};

/** Las Server Actions pueden rechazar la promesa si se cae la red antes de responder. */
export async function invocarCajaAction<T>(
  accion: () => Promise<CajaResult<T>>,
): Promise<CajaResult<T>> {
  try {
    return await accion();
  } catch (error) {
    console.error(
      "[caja] La Server Action no respondió:",
      error instanceof Error ? error.message : "error desconocido",
    );
    return { ok: false, code: "NETWORK", message: MENSAJE_ERROR_RED };
  }
}

export function useEstadoCaja(sedeId: string, initialData?: EstadoCaja, enabled = true) {
  return useQuery<EstadoCaja, CajaActionError>({
    queryKey: cajaKeys.estado(sedeId),
    queryFn: async () => {
      const result = await invocarCajaAction(() => obtenerEstadoCajaAction({ sedeId }));
      if (!result.ok) {
        throw new CajaActionError(result.code, result.message, result.fieldErrors);
      }
      return result.data;
    },
    initialData,
    enabled: Boolean(sedeId) && enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });
}

export function useCotizacionSalida(ticketId: string | null, enabled: boolean) {
  return useQuery<CotizacionSalida, CajaActionError>({
    queryKey: cajaKeys.cotizacion(ticketId ?? "sin-ticket"),
    queryFn: async () => {
      if (!ticketId) {
        throw new CajaActionError("UNKNOWN", "Selecciona un vehículo para cotizar.");
      }
      const result = await invocarCajaAction(() => cotizarSalidaAction({ ticketId }));
      if (!result.ok) {
        throw new CajaActionError(result.code, result.message, result.fieldErrors);
      }
      return result.data;
    },
    enabled: Boolean(ticketId) && enabled,
    staleTime: 0,
    gcTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
