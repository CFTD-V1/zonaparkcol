/**
 * Identificador idempotente para operaciones de caja (UUID v4).
 * El cliente lo genera una vez por intento y lo reutiliza en reintentos para que
 * las funciones SQL devuelvan el mismo resultado sin duplicar tickets ni pagos.
 */
export function nuevoIdOperacion(): string {
  const cryptoApi = globalThis.crypto;

  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  if (!cryptoApi || typeof cryptoApi.getRandomValues !== "function") {
    throw new Error("Este navegador no puede generar identificadores seguros para la caja.");
  }

  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}
