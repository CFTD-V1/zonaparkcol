import { z } from "zod";

import { validarPlaca } from "./tarifas";

const uuid = (label: string) => z.uuid({ error: `${label} no es válido.` });

const enteroCop = (label: string) =>
  z
    .number({ error: `${label} debe ser un número entero en pesos.` })
    .int({ error: `${label} debe ser un número entero en pesos.` })
    .min(0, { error: `${label} no puede ser negativo.` })
    .max(2_000_000_000, { error: `${label} supera el máximo permitido para caja.` });

const fechaHoraOpcional = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    error: "La fecha de captura no es válida.",
  })
  .optional();

export const obtenerEstadoCajaSchema = z.object({
  sedeId: uuid("La sede"),
});

export const abrirTurnoSchema = z.object({
  sedeId: uuid("La sede"),
  baseEfectivoCop: enteroCop("La base de efectivo"),
  clientOperationId: uuid("La operación"),
});

export const registrarEntradaSchema = z
  .object({
    sedeId: uuid("La sede"),
    placa: z
      .string({ error: "Escribe la placa del vehículo." })
      .trim()
      .min(1, { error: "Escribe la placa del vehículo." })
      .max(20, { error: "La placa es demasiado larga." }),
    tipoVehiculoId: uuid("El tipo de vehículo"),
    clientOperationId: uuid("La operación"),
    permitirPlacaEspecial: z.boolean().optional().default(false),
    capturedAt: fechaHoraOpcional,
  })
  .superRefine((value, context) => {
    const resultado = validarPlaca(value.placa, {
      permitirExcepcion: value.permitirPlacaEspecial,
    });

    if (!resultado.valida) {
      context.addIssue({
        code: "custom",
        path: ["placa"],
        message: resultado.error,
      });
    }
  });

export const cotizarSalidaSchema = z.object({
  ticketId: uuid("El ticket"),
  capturedAt: fechaHoraOpcional,
});

export const registrarSalidaSchema = z
  .object({
    ticketId: uuid("El ticket"),
    metodo: z.enum(["efectivo", "transferencia", "otro"], {
      error: "Selecciona un método de pago válido.",
    }),
    recibidoCop: enteroCop("El monto recibido").nullable().optional(),
    referencia: z
      .string()
      .trim()
      .max(80, { error: "La referencia no puede superar 80 caracteres." })
      .nullable()
      .optional(),
    capturedAt: fechaHoraOpcional,
    clientOperationId: uuid("La operación"),
    // Cobro por un valor distinto al calculado (Flujo 3, paso 6): exige motivo y queda auditado.
    totalExcepcionCop: enteroCop("El valor a cobrar").nullable().optional(),
    motivoExcepcion: z
      .string()
      .trim()
      .max(300, { error: "El motivo no puede superar 300 caracteres." })
      .nullable()
      .optional(),
  })
  .superRefine((value, context) => {
    if (value.metodo !== "efectivo" && value.recibidoCop != null) {
      context.addIssue({
        code: "custom",
        path: ["recibidoCop"],
        message: "Solo el pago en efectivo registra monto recibido y cambio.",
      });
    }

    if (value.totalExcepcionCop != null && (value.motivoExcepcion?.length ?? 0) < 3) {
      context.addIssue({
        code: "custom",
        path: ["motivoExcepcion"],
        message: "Explica por qué cobras un valor distinto (mínimo 3 caracteres).",
      });
    }
  });

export const registrarConteoTurnoSchema = z.object({
  turnoId: uuid("El turno"),
  contadoEfectivoCop: enteroCop("El conteo de efectivo"),
  contadoTransferenciaCop: enteroCop("El conteo de transferencia").default(0),
  contadoOtroCop: enteroCop("El conteo de otro medio").default(0),
  clientOperationId: uuid("La operación"),
});

export const cerrarTurnoSchema = z
  .object({
    turnoId: uuid("El turno"),
    contadoEfectivoCop: enteroCop("El conteo de efectivo"),
    contadoTransferenciaCop: enteroCop("El conteo de transferencia").default(0),
    contadoOtroCop: enteroCop("El conteo de otro medio").default(0),
    observacion: z
      .string()
      .trim()
      .max(600, { error: "La observación no puede superar 600 caracteres." })
      .nullable()
      .optional(),
    autorizarTicketsAbiertos: z.boolean().default(false),
    motivoAutorizacion: z
      .string()
      .trim()
      .max(300, { error: "El motivo no puede superar 300 caracteres." })
      .nullable()
      .optional(),
    clientOperationId: uuid("La operación"),
  })
  .superRefine((value, context) => {
    if (value.autorizarTicketsAbiertos) {
      const motivo = value.motivoAutorizacion?.trim() ?? "";
      if (motivo.length < 3) {
        context.addIssue({
          code: "custom",
          path: ["motivoAutorizacion"],
          message: "Escribe el motivo de la autorización (mínimo 3 caracteres).",
        });
      }
    }
  });

export type ObtenerEstadoCajaInput = z.infer<typeof obtenerEstadoCajaSchema>;
export type AbrirTurnoInput = z.infer<typeof abrirTurnoSchema>;
export type RegistrarEntradaInput = z.infer<typeof registrarEntradaSchema>;
export type CotizarSalidaInput = z.infer<typeof cotizarSalidaSchema>;
export type RegistrarSalidaInput = z.infer<typeof registrarSalidaSchema>;
export type RegistrarConteoTurnoInput = z.infer<typeof registrarConteoTurnoSchema>;
export type CerrarTurnoInput = z.infer<typeof cerrarTurnoSchema>;
