import { formatCop } from "@/lib/money";

/** Métodos que se cuadran en caja. `mensualidad` no mueve efectivo. */
export type MetodoArqueo = "efectivo" | "transferencia" | "otro";

export type ConteoArqueo = Record<MetodoArqueo, number>;

export const METODOS_ARQUEO: readonly MetodoArqueo[] = ["efectivo", "transferencia", "otro"];

export const METODO_ARQUEO_LABELS: Record<MetodoArqueo, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia (Nequi / Daviplata)",
  otro: "Otro medio",
};

function validarEntero(nombre: string, valor: number): void {
  if (!Number.isSafeInteger(valor)) {
    throw new RangeError(`${nombre} debe ser un entero COP.`);
  }
}

/** Diferencia = contado − esperado, por método de pago. */
export function calcularDiferencias(esperado: ConteoArqueo, contado: ConteoArqueo): ConteoArqueo {
  for (const metodo of METODOS_ARQUEO) {
    validarEntero(`El esperado de ${metodo}`, esperado[metodo]);
    validarEntero(`El conteo de ${metodo}`, contado[metodo]);
    if (contado[metodo] < 0) {
      throw new RangeError("Los conteos de caja no pueden ser negativos.");
    }
  }

  return {
    efectivo: contado.efectivo - esperado.efectivo,
    transferencia: contado.transferencia - esperado.transferencia,
    otro: contado.otro - esperado.otro,
  };
}

export function hayDiferencia(diferencias: ConteoArqueo): boolean {
  return METODOS_ARQUEO.some((metodo) => diferencias[metodo] !== 0);
}

/** Texto accesible con signo y significado, no solo color. */
export function formatearDiferencia(diferencia: number): string {
  validarEntero("La diferencia", diferencia);

  if (diferencia === 0) {
    return `${formatCop(0)} (cuadra)`;
  }

  if (diferencia > 0) {
    return `+${formatCop(diferencia)} (sobrante)`;
  }

  return `-${formatCop(Math.abs(diferencia))} (faltante)`;
}
