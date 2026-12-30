export const APP_TIMEZONE = "America/Bogota";

const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: APP_TIMEZONE,
});

/** Las fechas se persisten en UTC y se muestran en hora de Colombia. */
export function formatDateTimeBogota(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Fecha inválida.");
  }

  return dateTimeFormatter.format(date);
}
