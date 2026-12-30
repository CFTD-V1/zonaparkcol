import { z } from "zod";

export const COLOMBIAN_CITIES = [
  "Neiva",
  "Garzón",
  "Pitalito",
  "La Plata",
  "Campoalegre",
  "Palermo",
  "Rivera",
  "Otro",
] as const;

export type DemoRequestCity = (typeof COLOMBIAN_CITIES)[number];

const NAME_MESSAGE = "Escribe tu nombre completo.";
const PARKING_MESSAGE = "Escribe el nombre de tu parqueadero.";
const CITY_MESSAGE = "Selecciona una ciudad.";
const WHATSAPP_MESSAGE = "Escribe un celular colombiano de 10 dígitos (ej. 310 123 4567).";
const SEDES_MESSAGE = "Indica entre 1 y 500 sedes.";
const MESSAGE_TOO_LONG = "El mensaje no puede superar 600 caracteres.";

/**
 * Normaliza un celular colombiano a formato internacional +57XXXXXXXXXX.
 * Acepta espacios, guiones, paréntesis y el prefijo +57 o 57.
 * Devuelve null si no es un celular válido (debe empezar por 3 y tener 10 dígitos).
 */
export function normalizeColombianMobile(value: string): string | null {
  const compact = value.replace(/[\s\-().]/g, "");
  const withoutCountry = compact.replace(/^(\+?57)(?=3\d{9}$)/, "");
  return /^3\d{9}$/.test(withoutCountry) ? `+57${withoutCountry}` : null;
}

export const demoRequestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: NAME_MESSAGE })
    .max(120, { error: "El nombre no puede superar 120 caracteres." }),
  parkingName: z
    .string()
    .trim()
    .min(2, { error: PARKING_MESSAGE })
    .max(120, { error: "El nombre del parqueadero no puede superar 120 caracteres." }),
  city: z.enum(COLOMBIAN_CITIES, { error: CITY_MESSAGE }),
  whatsapp: z
    .string()
    .trim()
    .min(1, { error: WHATSAPP_MESSAGE })
    .transform((value, ctx) => {
      const normalized = normalizeColombianMobile(value);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: WHATSAPP_MESSAGE });
        return z.NEVER;
      }
      return normalized;
    }),
  sedeCount: z.coerce
    .number({ error: SEDES_MESSAGE })
    .int({ error: SEDES_MESSAGE })
    .min(1, { error: SEDES_MESSAGE })
    .max(500, { error: SEDES_MESSAGE }),
  message: z
    .string()
    .trim()
    .max(600, { error: MESSAGE_TOO_LONG })
    .optional()
    .transform((value) => (value ? value : null)),
});

export type DemoRequestInput = z.infer<typeof demoRequestSchema>;
