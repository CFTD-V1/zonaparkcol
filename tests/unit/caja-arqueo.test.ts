import { describe, expect, it } from "vitest";

import {
  calcularDiferencias,
  formatearDiferencia,
  hayDiferencia,
  type ConteoArqueo,
} from "@/modules/caja/arqueo";

const ESPERADO: ConteoArqueo = { efectivo: 105_500, transferencia: 20_000, otro: 0 };

describe("arqueo de caja", () => {
  it("calcula diferencias como contado menos esperado por método", () => {
    const diferencias = calcularDiferencias(ESPERADO, {
      efectivo: 104_500,
      transferencia: 20_000,
      otro: 2_000,
    });

    expect(diferencias).toEqual({ efectivo: -1_000, transferencia: 0, otro: 2_000 });
    expect(hayDiferencia(diferencias)).toBe(true);
  });

  it("no reporta diferencia cuando todos los métodos cuadran", () => {
    const diferencias = calcularDiferencias(ESPERADO, ESPERADO);
    expect(diferencias).toEqual({ efectivo: 0, transferencia: 0, otro: 0 });
    expect(hayDiferencia(diferencias)).toBe(false);
  });

  it("formatea diferencias con signo y texto, no solo color", () => {
    expect(formatearDiferencia(0)).toBe("$0 (cuadra)");
    expect(formatearDiferencia(2_000)).toBe("+$2.000 (sobrante)");
    expect(formatearDiferencia(-1_500)).toBe("-$1.500 (faltante)");
  });

  it("rechaza conteos negativos o decimales", () => {
    expect(() =>
      calcularDiferencias(ESPERADO, { efectivo: -1, transferencia: 0, otro: 0 }),
    ).toThrow(RangeError);
    expect(() =>
      calcularDiferencias(ESPERADO, { efectivo: 1.5, transferencia: 0, otro: 0 }),
    ).toThrow(RangeError);
    expect(() => formatearDiferencia(0.5)).toThrow(RangeError);
  });
});
