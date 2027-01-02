export const APP_TIMEZONE = "America/Bogota";

const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: APP_TIMEZONE,
});

const timeFormatter = new Intl.DateTimeFormat("es-CO", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: APP_TIMEZONE,
});

function toValidDate(value: string | Date): Date {
  const date = typeof value === "string" ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Fecha inválida.");
  }

  return date;
}

/** Las fechas se persisten en UTC y se muestran en hora de Colombia. */
export function formatDateTimeBogota(value: string | Date): string {
  return dateTimeFormatter.format(toValidDate(value));
}

/** Hora en formato 24 h de Colombia (HH:mm), útil para encabezados de turno y tiquetes. */
export function formatHoraBogota(value: string | Date): string {
  return timeFormatter.format(toValidDate(value));
}
