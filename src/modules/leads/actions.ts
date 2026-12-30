"use server";

import { createClient } from "@/lib/supabase/server";

import type { DemoRequestField, DemoRequestState, DemoRequestValues } from "./action-types";
import { demoRequestSchema } from "./schema";

const SUCCESS_MESSAGE =
  "¡Recibimos tu solicitud! Te escribimos por WhatsApp para coordinar tu demo y configurar tu parqueadero.";

const DEMO_REQUEST_FIELDS: readonly DemoRequestField[] = [
  "name",
  "parkingName",
  "city",
  "whatsapp",
  "sedeCount",
  "message",
];

function readValues(formData: FormData): DemoRequestValues {
  const read = (field: DemoRequestField): string => {
    const value = formData.get(field);
    return typeof value === "string" ? value : "";
  };

  return {
    name: read("name"),
    parkingName: read("parkingName"),
    city: read("city"),
    whatsapp: read("whatsapp"),
    sedeCount: read("sedeCount"),
    message: read("message"),
  };
}

/**
 * Registra una solicitud de demo desde la landing.
 * Usa el cliente con anon key: la tabla solo permite INSERT público vía RLS.
 * En caso de error devuelve los valores crudos para que el formulario no pierda lo escrito.
 */
export async function submitDemoRequest(
  _previousState: DemoRequestState,
  formData: FormData,
): Promise<DemoRequestState> {
  // Honeypot: si un bot llena el campo oculto, respondemos éxito sin guardar nada.
  const honeypot = formData.get("website");
  if (typeof honeypot === "string" && honeypot.trim().length > 0) {
    return { status: "success", message: SUCCESS_MESSAGE, fieldErrors: {} };
  }

  const values = readValues(formData);

  const parsed = demoRequestSchema.safeParse({
    name: formData.get("name"),
    parkingName: formData.get("parkingName"),
    city: formData.get("city"),
    whatsapp: formData.get("whatsapp"),
    sedeCount: formData.get("sedeCount"),
    message: formData.get("message"),
  });

  if (!parsed.success) {
    const fieldErrors: DemoRequestState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !fieldErrors[field as DemoRequestField]) {
        fieldErrors[field as DemoRequestField] = issue.message;
      }
    }

    // Si el error no corresponde a un campo visible, devolvemos un mensaje general.
    const hasKnownFieldError = DEMO_REQUEST_FIELDS.some((field) => fieldErrors[field]);
    if (!hasKnownFieldError) {
      fieldErrors.city = "Revisa los datos del formulario e inténtalo de nuevo.";
    }

    return {
      status: "error",
      message: "Revisa los datos marcados.",
      fieldErrors,
      values,
    };
  }

  const { name, parkingName, city, whatsapp, sedeCount, message } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("demo_requests").insert({
    name,
    parking_name: parkingName,
    city,
    whatsapp,
    sede_count: sedeCount,
    message,
  });

  if (error) {
    console.error("[leads] No se pudo guardar la solicitud de demo:", error.code);
    return {
      status: "error",
      message: "No pudimos guardar tu solicitud. Inténtalo de nuevo en unos minutos.",
      fieldErrors: {},
      values,
    };
  }

  return { status: "success", message: SUCCESS_MESSAGE, fieldErrors: {} };
}
