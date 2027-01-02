/** Precio de lanzamiento por sede y mes, en pesos colombianos. */
export const LAUNCH_PRICE_COP = 79_999;

const copFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

/**
 * Formatea un valor en pesos colombianos.
 * El dinero se modela siempre como enteros COP: nunca se usan decimales.
 */
export function formatCop(amountCop: number): string {
  if (!Number.isSafeInteger(amountCop)) {
    throw new RangeError("El monto debe ser un entero en pesos colombianos.");
  }

  // es-CO produce "$ 79.999" con espacio duro; lo quitamos para un formato compacto y estable.
  return copFormatter.format(amountCop).replace(/\u00a0/g, "");
}

export type ResultadoMontoCop = { ok: true; value: number } | { ok: false; error: string };

/**
 * Interpreta un monto escrito por el cajero como entero COP no negativo.
 * Acepta "50000", "50.000" o "$50.000"; rechaza decimales, signos y texto.
 */
export function parseCopInput(value: string): ResultadoMontoCop {
  const raw = value.trim();

  if (raw.length === 0) {
    return { ok: false, error: "Escribe un monto en pesos colombianos." };
  }

  const cleaned = raw.replace(/^\$\s*/, "").replace(/[\s\u00a0]/g, "");
  let digits: string;

  if (/^\d+$/.test(cleaned)) {
    digits = cleaned;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    digits = cleaned.replace(/\./g, "");
  } else {
    return {
      ok: false,
      error: "Escribe un monto entero en pesos, sin decimales ni signos (ej. 50000 o 50.000).",
    };
  }

  const amount = Number(digits);

  if (!Number.isSafeInteger(amount) || amount > 2_147_483_647) {
    return { ok: false, error: "El monto supera el máximo permitido para caja." };
  }

  return { ok: true, value: amount };
}
