import { describe, expect, it } from "vitest";

import { APP_TIMEZONE, formatDateTimeBogota, formatHoraBogota } from "@/lib/dates";

describe("formatDateTimeBogota", () => {
  it("declara la zona horaria de Colombia como referencia de la app", () => {
    expect(APP_TIMEZONE).toBe("America/Bogota");
  });

  it("convierte un instante UTC al día y hora anteriores en Colombia (UTC-5)", () => {
    // 2026-12-30 04:00 UTC = 2026-12-29 23:00 en Bogotá.
    const formatted = formatDateTimeBogota("2026-12-30T04:00:00.000Z");

    expect(formatted).toContain("29/12/2026");
    expect(formatted).toContain("11:00");
    expect(formatted).toContain("p. m.");
  });

  it("formatea horas de la mañana y acepta objetos Date", () => {
    const formatted = formatDateTimeBogota(new Date("2026-12-29T15:14:00.000Z"));

    expect(formatted).toContain("29/12/2026");
    expect(formatted).toContain("10:14");
    expect(formatted).toContain("a. m.");
  });

  it("respeta el desplazamiento horario explícito del texto ISO", () => {
    // 09:00 en UTC-5 equivale a 14:00 UTC del mismo día.
    const desdeBogota = formatDateTimeBogota("2026-12-29T09:00:00-05:00");
    const desdeUtc = formatDateTimeBogota("2026-12-29T14:00:00Z");

    expect(desdeBogota).toBe(desdeUtc);
    expect(desdeBogota).toContain("9:00");
  });

  it.each(["no-es-una-fecha", "", new Date(Number.NaN)])(
    "rechaza fechas inválidas: %s",
    (value) => {
      expect(() => formatDateTimeBogota(value)).toThrow(RangeError);
    },
  );
});

describe("formatHoraBogota", () => {
  it("muestra la hora local de Colombia en formato de 24 horas", () => {
    // 2026-12-30 13:05 UTC = 08:05 en Neiva.
    expect(formatHoraBogota("2026-12-30T13:05:00.000Z")).toBe("08:05");
    expect(formatHoraBogota("2026-12-30T04:59:00.000Z")).toBe("23:59");
  });

  it("rechaza fechas inválidas", () => {
    expect(() => formatHoraBogota("no-es-una-fecha")).toThrow(RangeError);
  });
});
