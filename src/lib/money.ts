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
