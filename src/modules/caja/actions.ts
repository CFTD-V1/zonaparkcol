"use server";

import type { ZodError } from "zod";

import { ejecutarRpcCaja } from "./server";
import {
  abrirTurnoSchema,
  cerrarTurnoSchema,
  registrarConteoTurnoSchema,
  cotizarSalidaSchema,
  obtenerEstadoCajaSchema,
  registrarEntradaSchema,
  registrarSalidaSchema,
} from "./schemas";
import { validarPlaca } from "./tarifas";
import type {
  CajaFieldErrors,
  CajaResult,
  CotizacionSalida,
  EstadoCaja,
  TicketRecibo,
  TurnoRecibo,
} from "./types";

function errorValidacion(
  error: ZodError,
  message = "Revisa los datos ingresados.",
): { ok: false; code: "VALIDATION"; message: string; fieldErrors: CajaFieldErrors } {
  const fieldErrors: CajaFieldErrors = {};

  for (const issue of error.issues) {
    const field = issue.path.join(".") || "form";
    if (!fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  return { ok: false, code: "VALIDATION", message, fieldErrors };
}

export async function obtenerEstadoCajaAction(input: unknown): Promise<CajaResult<EstadoCaja>> {
  const parsed = obtenerEstadoCajaSchema.safeParse(input);
  if (!parsed.success) {
    return errorValidacion(parsed.error);
  }

  return ejecutarRpcCaja<EstadoCaja>(async (supabase) => {
    const { data, error } = await supabase.rpc("obtener_estado_caja", {
      p_sede_id: parsed.data.sedeId,
    });
    return { data: data as unknown as EstadoCaja | null, error };
  }, "No pudimos consultar el estado de la caja.");
}

export async function abrirTurnoAction(input: unknown): Promise<CajaResult<TurnoRecibo>> {
  const parsed = abrirTurnoSchema.safeParse(input);
  if (!parsed.success) {
    return errorValidacion(parsed.error);
  }

  return ejecutarRpcCaja<TurnoRecibo>(async (supabase) => {
    const { data, error } = await supabase.rpc("abrir_turno", {
      p_sede_id: parsed.data.sedeId,
      p_base_efectivo_cop: parsed.data.baseEfectivoCop,
      p_client_operation_id: parsed.data.clientOperationId,
    });
    return { data: data as unknown as TurnoRecibo | null, error };
  }, "No pudimos abrir el turno.");
}

export async function registrarEntradaAction(input: unknown): Promise<CajaResult<TicketRecibo>> {
  const parsed = registrarEntradaSchema.safeParse(input);
  if (!parsed.success) {
    return errorValidacion(parsed.error);
  }

  const placa = validarPlaca(parsed.data.placa, {
    permitirExcepcion: parsed.data.permitirPlacaEspecial,
  });
  if (!placa.valida) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Revisa los datos ingresados.",
      fieldErrors: { placa: placa.error },
    };
  }

  return ejecutarRpcCaja<TicketRecibo>(async (supabase) => {
    const { data, error } = await supabase.rpc("registrar_entrada", {
      p_sede_id: parsed.data.sedeId,
      p_placa: placa.placa,
      p_tipo_vehiculo_id: parsed.data.tipoVehiculoId,
      p_client_operation_id: parsed.data.clientOperationId,
      p_captured_at: parsed.data.capturedAt,
      p_permitir_placa_especial: parsed.data.permitirPlacaEspecial,
    });
    return { data: data as unknown as TicketRecibo | null, error };
  }, "No pudimos registrar la entrada.");
}

export async function cotizarSalidaAction(input: unknown): Promise<CajaResult<CotizacionSalida>> {
  const parsed = cotizarSalidaSchema.safeParse(input);
  if (!parsed.success) {
    return errorValidacion(parsed.error);
  }

  return ejecutarRpcCaja<CotizacionSalida>(async (supabase) => {
    const { data, error } = await supabase.rpc("cotizar_salida", {
      p_ticket_id: parsed.data.ticketId,
      p_captured_at: parsed.data.capturedAt,
    });
    return { data: data as unknown as CotizacionSalida | null, error };
  }, "No pudimos calcular el cobro del vehículo.");
}

export async function registrarSalidaAction(input: unknown): Promise<CajaResult<TicketRecibo>> {
  const parsed = registrarSalidaSchema.safeParse(input);
  if (!parsed.success) {
    return errorValidacion(parsed.error);
  }

  const esEfectivo = parsed.data.metodo === "efectivo";
  const hayExcepcion = parsed.data.totalExcepcionCop != null;

  return ejecutarRpcCaja<TicketRecibo>(async (supabase) => {
    const { data, error } = await supabase.rpc("registrar_salida", {
      p_ticket_id: parsed.data.ticketId,
      p_metodo: parsed.data.metodo,
      p_client_operation_id: parsed.data.clientOperationId,
      p_captured_at: parsed.data.capturedAt,
      p_recibido_cop: esEfectivo ? (parsed.data.recibidoCop ?? undefined) : undefined,
      p_referencia: parsed.data.referencia?.trim() || undefined,
      p_total_excepcion_cop: hayExcepcion
        ? (parsed.data.totalExcepcionCop ?? undefined)
        : undefined,
      p_motivo_excepcion: hayExcepcion ? parsed.data.motivoExcepcion?.trim() : undefined,
    });
    return { data: data as unknown as TicketRecibo | null, error };
  }, "No pudimos registrar la salida y el cobro.");
}

/** Arqueo a ciegas: fija el conteo físico antes de que el servidor revele el esperado. */
export async function registrarConteoTurnoAction(input: unknown): Promise<CajaResult<TurnoRecibo>> {
  const parsed = registrarConteoTurnoSchema.safeParse(input);
  if (!parsed.success) {
    return errorValidacion(parsed.error);
  }

  return ejecutarRpcCaja<TurnoRecibo>(async (supabase) => {
    const { data, error } = await supabase.rpc("registrar_conteo_turno", {
      p_turno_id: parsed.data.turnoId,
      p_contado_efectivo_cop: parsed.data.contadoEfectivoCop,
      p_contado_transferencia_cop: parsed.data.contadoTransferenciaCop,
      p_contado_otro_cop: parsed.data.contadoOtroCop,
      p_client_operation_id: parsed.data.clientOperationId,
    });
    return { data: data as unknown as TurnoRecibo | null, error };
  }, "No pudimos registrar el conteo.");
}

export async function cerrarTurnoAction(input: unknown): Promise<CajaResult<TurnoRecibo>> {
  const parsed = cerrarTurnoSchema.safeParse(input);
  if (!parsed.success) {
    return errorValidacion(parsed.error);
  }

  const observacion = parsed.data.observacion?.trim() || undefined;
  const motivo = parsed.data.autorizarTicketsAbiertos
    ? parsed.data.motivoAutorizacion?.trim() || undefined
    : undefined;

  return ejecutarRpcCaja<TurnoRecibo>(async (supabase) => {
    const { data, error } = await supabase.rpc("cerrar_turno", {
      p_turno_id: parsed.data.turnoId,
      p_contado_efectivo_cop: parsed.data.contadoEfectivoCop,
      p_contado_transferencia_cop: parsed.data.contadoTransferenciaCop,
      p_contado_otro_cop: parsed.data.contadoOtroCop,
      p_observacion: observacion,
      p_autorizar_tickets_abiertos: parsed.data.autorizarTicketsAbiertos,
      p_motivo_autorizacion: motivo,
      p_client_operation_id: parsed.data.clientOperationId,
    });
    return { data: data as unknown as TurnoRecibo | null, error };
  }, "No pudimos cerrar el turno.");
}
