import { formatCop } from "@/lib/money";

import type { MetodoPago, TarifaSnapshot } from "./types";

export const METODO_PAGO_LABELS: Record<MetodoPago, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia (Nequi / Daviplata)",
  otro: "Otro medio",
  mensualidad: "Mensualidad",
};

function periodo(minutos: number): string {
  if (minutos === 60) {
    return "hora";
  }

  if (minutos % 60 === 0) {
    return `${minutos / 60} h`;
  }

  return `${minutos} min`;
}

/**
 * Describe una tarifa congelada en lenguaje de caseta:
 * "$3.500 por hora o fracción, luego $3.500 por hora".
 */
export function formatearTarifa(tarifa: TarifaSnapshot): string {
  const primerTramo = `${formatCop(tarifa.precio_primer_tramo_cop)} por ${periodo(
    tarifa.minutos_primer_tramo,
  )} o fracción`;

  const partes = [primerTramo];

  if (tarifa.precio_tramo_siguiente_cop > 0) {
    partes.push(
      `luego ${formatCop(tarifa.precio_tramo_siguiente_cop)} por ${periodo(
        tarifa.minutos_tramo_siguiente,
      )}`,
    );
  } else {
    partes.push("sin cobro adicional");
  }

  if (tarifa.minutos_gracia > 0) {
    partes.push(`tolerancia ${tarifa.minutos_gracia} min`);
  }

  return partes.join(", ");
}

/** Etiqueta compacta para botones de tipo de vehículo: "$3.500 / hora". */
export function formatearPrecioTipo(tarifa: TarifaSnapshot | null): string {
  if (!tarifa) {
    return "Sin tarifa vigente";
  }

  return `${formatCop(tarifa.precio_primer_tramo_cop)} / ${periodo(tarifa.minutos_primer_tramo)}`;
}
