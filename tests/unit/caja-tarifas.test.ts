import { describe, expect, it } from "vitest";

import {
  buscarMensualidadVigente,
  calcularCambio,
  calcularCobro,
  calcularDuracionMinutos,
  esMensualidadVigente,
  esPlacaValida,
  fechaCalendarioISO,
  formatearDuracion,
  normalizarPlaca,
  validarPlaca,
  type Mensualidad,
  type TarifaRegla,
} from "@/modules/caja/tarifas";

const HORA_O_FRACCION: TarifaRegla = {
  precioPrimerTramo: 3_500,
  minutosPrimerTramo: 60,
  precioTramoSiguiente: 3_500,
  minutosTramoSiguiente: 60,
  minutosGracia: 0,
};

const ENTRADA = "2026-12-30T13:00:00.000Z";

function salidaTrasMinutos(minutos: number, segundosExtra = 0): string {
  return new Date(
    new Date(ENTRADA).getTime() + minutos * 60_000 + segundosExtra * 1_000,
  ).toISOString();
}

describe("normalizarPlaca y esPlacaValida", () => {
  it("normaliza mayúsculas, espacios, puntos y guiones", () => {
    expect(normalizarPlaca("abc-123")).toBe("ABC123");
    expect(normalizarPlaca(" xyz 12d ")).toBe("XYZ12D");
    expect(normalizarPlaca("mno.45a")).toBe("MNO45A");
  });

  it("acepta placas colombianas de carro, moto e históricas", () => {
    expect(esPlacaValida("ABC123")).toBe(true);
    expect(esPlacaValida("XYZ12D")).toBe(true);
    expect(esPlacaValida("ABC12")).toBe(true);
  });

  it("rechaza placas con longitud o estructura inválidas", () => {
    expect(esPlacaValida("AB1234")).toBe(false);
    expect(esPlacaValida("ABC1234")).toBe(false);
    expect(esPlacaValida("123ABC")).toBe(false);
    expect(esPlacaValida("ABC-123")).toBe(false);
    expect(esPlacaValida("")).toBe(false);
  });
});

describe("calcularDuracionMinutos", () => {
  it("cobra por minuto calendario iniciado", () => {
    expect(calcularDuracionMinutos(ENTRADA, ENTRADA)).toBe(0);
    expect(calcularDuracionMinutos(ENTRADA, salidaTrasMinutos(0, 1))).toBe(1);
    expect(calcularDuracionMinutos(ENTRADA, salidaTrasMinutos(1))).toBe(1);
    expect(calcularDuracionMinutos(ENTRADA, salidaTrasMinutos(60))).toBe(60);
    expect(calcularDuracionMinutos(ENTRADA, salidaTrasMinutos(60, 1))).toBe(61);
  });

  it("rechaza fechas inválidas y salidas anteriores a la entrada", () => {
    expect(() => calcularDuracionMinutos("no-es-fecha", ENTRADA)).toThrow(RangeError);
    expect(() => calcularDuracionMinutos("2026-12-30T15:00:00Z", ENTRADA)).toThrow(
      "La salida no puede ser anterior a la entrada.",
    );
  });
});

describe("calcularCobro con hora o fracción", () => {
  it("cobra el primer tramo desde el primer minuto", () => {
    expect(calcularCobro(HORA_O_FRACCION, ENTRADA, salidaTrasMinutos(0, 1)).totalCop).toBe(3_500);
    expect(calcularCobro(HORA_O_FRACCION, ENTRADA, salidaTrasMinutos(1)).totalCop).toBe(3_500);
    expect(calcularCobro(HORA_O_FRACCION, ENTRADA, salidaTrasMinutos(60)).totalCop).toBe(3_500);
  });

  it("cobra un tramo completo por cada minuto iniciado después del primer tramo", () => {
    expect(calcularCobro(HORA_O_FRACCION, ENTRADA, salidaTrasMinutos(61)).totalCop).toBe(7_000);
    expect(calcularCobro(HORA_O_FRACCION, ENTRADA, salidaTrasMinutos(120)).totalCop).toBe(7_000);
    expect(calcularCobro(HORA_O_FRACCION, ENTRADA, salidaTrasMinutos(121)).totalCop).toBe(10_500);
  });

  it("reproduce el ejemplo del tiquete digital: 2 h 28 min = $10.500", () => {
    const resultado = calcularCobro(HORA_O_FRACCION, ENTRADA, salidaTrasMinutos(148));
    expect(resultado).toEqual({ duracionMinutos: 148, minutosCobrados: 148, totalCop: 10_500 });
  });

  it("no cobra si la estadía es de cero minutos", () => {
    expect(calcularCobro(HORA_O_FRACCION, ENTRADA, ENTRADA)).toEqual({
      duracionMinutos: 0,
      minutosCobrados: 0,
      totalCop: 0,
    });
  });

  it("funciona con fechas que cruzan medianoche, mes y año", () => {
    const finDeAnio = "2026-12-31T23:30:00.000Z";
    const inicioDeAnio = "2027-01-01T01:30:00.000Z";
    expect(calcularCobro(HORA_O_FRACCION, finDeAnio, inicioDeAnio)).toEqual({
      duracionMinutos: 120,
      minutosCobrados: 120,
      totalCop: 7_000,
    });
  });
});

describe("calcularCobro con tolerancia y tramos configurables", () => {
  it("aplica la tolerancia inclusive y cobra el primer tramo al superarla", () => {
    const regla: TarifaRegla = { ...HORA_O_FRACCION, minutosGracia: 10 };
    expect(calcularCobro(regla, ENTRADA, salidaTrasMinutos(10)).totalCop).toBe(0);
    expect(calcularCobro(regla, ENTRADA, salidaTrasMinutos(10)).minutosCobrados).toBe(0);
    expect(calcularCobro(regla, ENTRADA, salidaTrasMinutos(11)).totalCop).toBe(3_500);
  });

  it("soporta primer tramo de 30 minutos y tramos siguientes de 15 minutos", () => {
    const regla: TarifaRegla = {
      precioPrimerTramo: 2_000,
      minutosPrimerTramo: 30,
      precioTramoSiguiente: 1_000,
      minutosTramoSiguiente: 15,
      minutosGracia: 0,
    };
    expect(calcularCobro(regla, ENTRADA, salidaTrasMinutos(30)).totalCop).toBe(2_000);
    expect(calcularCobro(regla, ENTRADA, salidaTrasMinutos(31)).totalCop).toBe(3_000);
    expect(calcularCobro(regla, ENTRADA, salidaTrasMinutos(45)).totalCop).toBe(3_000);
    expect(calcularCobro(regla, ENTRADA, salidaTrasMinutos(46)).totalCop).toBe(4_000);
  });

  it("soporta tarifa de plena con tramo siguiente de 12 horas", () => {
    const plena: TarifaRegla = {
      precioPrimerTramo: 4_000,
      minutosPrimerTramo: 60,
      precioTramoSiguiente: 30_000,
      minutosTramoSiguiente: 720,
      minutosGracia: 0,
    };
    // 13 horas: primer tramo (1 h) + una plena (12 h).
    expect(calcularCobro(plena, ENTRADA, salidaTrasMinutos(780)).totalCop).toBe(34_000);
  });

  it("rechaza reglas inválidas (decimales, negativos o tramos en cero)", () => {
    expect(() =>
      calcularCobro({ ...HORA_O_FRACCION, precioPrimerTramo: 3_500.5 }, ENTRADA, ENTRADA),
    ).toThrow(RangeError);
    expect(() =>
      calcularCobro({ ...HORA_O_FRACCION, precioTramoSiguiente: -1 }, ENTRADA, ENTRADA),
    ).toThrow(RangeError);
    expect(() =>
      calcularCobro({ ...HORA_O_FRACCION, minutosPrimerTramo: 0 }, ENTRADA, ENTRADA),
    ).toThrow(RangeError);
    expect(() =>
      calcularCobro({ ...HORA_O_FRACCION, minutosTramoSiguiente: 1.5 }, ENTRADA, ENTRADA),
    ).toThrow(RangeError);
    expect(() =>
      calcularCobro({ ...HORA_O_FRACCION, minutosGracia: -5 }, ENTRADA, ENTRADA),
    ).toThrow(RangeError);
  });

  it("evita desbordar el rango seguro de enteros COP", () => {
    const regla: TarifaRegla = {
      precioPrimerTramo: 1_000,
      minutosPrimerTramo: 1,
      precioTramoSiguiente: Number.MAX_SAFE_INTEGER,
      minutosTramoSiguiente: 1,
      minutosGracia: 0,
    };
    expect(() => calcularCobro(regla, ENTRADA, salidaTrasMinutos(10))).toThrow(RangeError);
  });
});

describe("formatearDuracion", () => {
  it("formatea minutos, horas exactas y horas con minutos", () => {
    expect(formatearDuracion(0)).toBe("0 min");
    expect(formatearDuracion(28)).toBe("28 min");
    expect(formatearDuracion(60)).toBe("1 h");
    expect(formatearDuracion(148)).toBe("2 h 28 min");
  });

  it("rechaza duraciones negativas o decimales", () => {
    expect(() => formatearDuracion(-1)).toThrow(RangeError);
    expect(() => formatearDuracion(1.5)).toThrow(RangeError);
  });
});

describe("validarPlaca con excepciones justificadas", () => {
  it("devuelve la placa normalizada cuando es estándar", () => {
    expect(validarPlaca(" abc-12d ")).toEqual({ valida: true, placa: "ABC12D", excepcion: false });
  });

  it("explica el formato esperado cuando la placa es inválida", () => {
    const resultado = validarPlaca("123");
    expect(resultado.valida).toBe(false);
    if (!resultado.valida) {
      expect(resultado.placa).toBe("123");
      expect(resultado.error).toContain("ABC123");
    }
    expect(validarPlaca("   ").valida).toBe(false);
  });

  it("solo acepta placas especiales cuando el administrador habilita la excepción", () => {
    expect(validarPlaca("EX-77A").valida).toBe(false);
    expect(validarPlaca("EX-77A", { permitirExcepcion: true })).toEqual({
      valida: true,
      placa: "EX77A",
      excepcion: true,
    });
    expect(validarPlaca("AB", { permitirExcepcion: true }).valida).toBe(false);
  });
});

describe("mensualidades vigentes por día calendario en America/Bogota", () => {
  const mensualidad: Mensualidad = {
    placa: "MNU-123",
    vigenteDesde: "2026-12-01",
    vigenteHasta: "2026-12-31",
    activa: true,
  };

  it("convierte instantes UTC a la fecha local de Colombia", () => {
    // 2026-12-31 04:59:59 UTC todavía es 30 de diciembre en Neiva (UTC−5).
    expect(fechaCalendarioISO("2026-12-31T04:59:59.000Z")).toBe("2026-12-30");
    // 2026-12-31 05:00:00 UTC ya es 31 de diciembre en Neiva.
    expect(fechaCalendarioISO("2026-12-31T05:00:00.000Z")).toBe("2026-12-31");
  });

  it("cobra $0 dentro de la vigencia, incluidos ambos extremos", () => {
    expect(esMensualidadVigente(mensualidad, "MNU123", "2026-12-01T05:00:00.000Z")).toBe(true);
    expect(esMensualidadVigente(mensualidad, "mnu 123", "2026-12-31T23:59:00.000Z")).toBe(true);
  });

  it("no aplica antes del inicio, después del fin, con otra placa o inactiva", () => {
    expect(esMensualidadVigente(mensualidad, "MNU123", "2026-12-01T04:59:59.000Z")).toBe(false);
    expect(esMensualidadVigente(mensualidad, "MNU123", "2027-01-01T05:00:00.000Z")).toBe(false);
    expect(esMensualidadVigente(mensualidad, "OTR123", "2026-12-15T15:00:00.000Z")).toBe(false);
    expect(
      esMensualidadVigente({ ...mensualidad, activa: false }, "MNU123", "2026-12-15T15:00:00Z"),
    ).toBe(false);
  });

  it("busca la primera mensualidad vigente de la lista", () => {
    const vencida: Mensualidad = { ...mensualidad, vigenteHasta: "2026-11-30" };
    expect(
      buscarMensualidadVigente([vencida, mensualidad], "MNU123", "2026-12-15T15:00:00Z")?.placa,
    ).toBe("MNU-123");
    expect(buscarMensualidadVigente([vencida], "MNU123", "2026-12-15T15:00:00Z")).toBeNull();
  });

  it("una tarifa congelada antigua sigue calculando igual si cambia la tarifa vigente", () => {
    const tarifaCongelada: TarifaRegla = { ...HORA_O_FRACCION };
    const tarifaNueva: TarifaRegla = {
      ...HORA_O_FRACCION,
      precioPrimerTramo: 5_000,
      precioTramoSiguiente: 5_000,
    };
    const salida = salidaTrasMinutos(148);
    expect(calcularCobro(tarifaCongelada, ENTRADA, salida).totalCop).toBe(10_500);
    expect(calcularCobro(tarifaNueva, ENTRADA, salida).totalCop).toBe(15_000);
    expect(calcularCobro(tarifaCongelada, ENTRADA, salida).totalCop).toBe(10_500);
  });

  it("rechaza vigencias con formato inválido", () => {
    expect(() =>
      esMensualidadVigente({ ...mensualidad, vigenteDesde: "01/12/2026" }, "MNU123", ENTRADA),
    ).toThrow(RangeError);
  });
});

describe("calcularCambio", () => {
  it("calcula el cambio exacto en enteros COP", () => {
    expect(calcularCambio(10_500, 20_000)).toBe(9_500);
    expect(calcularCambio(10_500, 10_500)).toBe(0);
    expect(calcularCambio(0, 0)).toBe(0);
  });

  it("rechaza montos insuficientes, negativos o decimales", () => {
    expect(() => calcularCambio(10_500, 10_000)).toThrow("no alcanza");
    expect(() => calcularCambio(10_500, -1)).toThrow(RangeError);
    expect(() => calcularCambio(10_500.5, 20_000)).toThrow(RangeError);
    expect(() => calcularCambio(10_500, Number.NaN)).toThrow(RangeError);
  });
});
