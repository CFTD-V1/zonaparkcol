import { describe, expect, it } from "vitest";

import { registrarSalidaSchema } from "@/modules/caja/schemas";

const base = {
  ticketId: "11111111-1111-4111-8111-111111111111",
  clientOperationId: "22222222-2222-4222-8222-222222222222",
  metodo: "efectivo" as const,
  recibidoCop: 10_000,
};

describe("registrarSalidaSchema · cobro excepcional", () => {
  it("acepta un cobro normal sin valor distinto", () => {
    expect(registrarSalidaSchema.safeParse(base).success).toBe(true);
  });

  it("acepta un valor distinto cuando trae motivo", () => {
    const parsed = registrarSalidaSchema.safeParse({
      ...base,
      totalExcepcionCop: 5_000,
      motivoExcepcion: "  Cliente frecuente autorizado  ",
    });

    expect(parsed.success).toBe(true);
    expect(parsed.data?.motivoExcepcion).toBe("Cliente frecuente autorizado");
  });

  it("acepta cobrar $0 con motivo", () => {
    const parsed = registrarSalidaSchema.safeParse({
      ...base,
      recibidoCop: null,
      totalExcepcionCop: 0,
      motivoExcepcion: "Cortesía del administrador",
    });

    expect(parsed.success).toBe(true);
  });

  it.each([
    ["sin motivo", undefined],
    ["con motivo vacío", "   "],
    ["con motivo muy corto", "ok"],
  ])("rechaza un valor distinto %s", (_caso, motivoExcepcion) => {
    const parsed = registrarSalidaSchema.safeParse({
      ...base,
      totalExcepcionCop: 5_000,
      motivoExcepcion,
    });

    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.path).toEqual(["motivoExcepcion"]);
  });

  it.each([
    ["negativo", -1],
    ["con decimales", 5_000.5],
  ])("rechaza un valor distinto %s", (_caso, totalExcepcionCop) => {
    const parsed = registrarSalidaSchema.safeParse({
      ...base,
      totalExcepcionCop,
      motivoExcepcion: "Motivo válido",
    });

    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues.some((issue) => issue.path[0] === "totalExcepcionCop")).toBe(true);
  });

  it("rechaza un motivo de más de 300 caracteres", () => {
    const parsed = registrarSalidaSchema.safeParse({
      ...base,
      totalExcepcionCop: 5_000,
      motivoExcepcion: "a".repeat(301),
    });

    expect(parsed.success).toBe(false);
  });
});
