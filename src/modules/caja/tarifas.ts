/**
 * Dominio de cobro de ZonaParkCol.
 *
 * Reglas:
 * - Todo el dinero se representa como enteros seguros en pesos colombianos (COP).
 * - Los cálculos son puros: reciben fechas y una tarifa congelada, no leen reloj ni base de datos.
 * - La duración se cobra por minuto calendario iniciado (hora o fracción) usando aritmética entera.
 */

export type TarifaRegla = {
  /** Precio en COP del primer tramo. */
  precioPrimerTramo: number;
  /** Minutos que cubre el primer tramo (por ejemplo 60 para hora o fracción). */
  minutosPrimerTramo: number;
  /** Precio en COP de cada tramo siguiente. */
  precioTramoSiguiente: number;
  /** Minutos que cubre cada tramo siguiente (por ejemplo 60 o 720 para plena). */
  minutosTramoSiguiente: number;
  /** Tolerancia sin cobro al inicio de la estadía. */
  minutosGracia: number;
};

export type ResultadoCobro = {
  /** Duración real en minutos calendario iniciados. */
  duracionMinutos: number;
  /** Minutos efectivamente cobrados (0 si está dentro de la tolerancia). */
  minutosCobrados: number;
  /** Total a pagar en COP enteros. */
  totalCop: number;
};

export type OpcionesPlaca = {
  /** Permite placas fuera del formato estándar (excepción justificada por un administrador). */
  permitirExcepcion?: boolean;
};

export type ResultadoValidacionPlaca =
  | { valida: true; placa: string; excepcion: boolean }
  | { valida: false; placa: string; error: string };

export type Mensualidad = {
  /** Placa normalizada o en formato de captura. */
  placa: string;
  /** Fecha local inclusiva de inicio de vigencia (YYYY-MM-DD en America/Bogota). */
  vigenteDesde: string;
  /** Fecha local inclusiva de fin de vigencia (YYYY-MM-DD en America/Bogota). */
  vigenteHasta: string;
  activa: boolean;
  sedeId?: string;
};

const PLACA_ESTANDAR = /^[A-Z]{3}[0-9]{2}[A-Z0-9]?$/;
const PLACA_ESPECIAL = /^[A-Z0-9]{4,10}$/;
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const BOGOTA_TIMEZONE = "America/Bogota";

function esEnteroNoNegativo(valor: number): boolean {
  return Number.isSafeInteger(valor) && valor >= 0;
}

function aFecha(valor: string | Date, nombre: string): Date {
  const fecha = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    throw new RangeError(`${nombre} no es una fecha válida.`);
  }
  return fecha;
}

function validarRegla(regla: TarifaRegla): void {
  if (!esEnteroNoNegativo(regla.precioPrimerTramo)) {
    throw new RangeError("El precio del primer tramo debe ser un entero COP no negativo.");
  }
  if (!esEnteroNoNegativo(regla.precioTramoSiguiente)) {
    throw new RangeError("El precio del tramo siguiente debe ser un entero COP no negativo.");
  }
  if (!Number.isSafeInteger(regla.minutosPrimerTramo) || regla.minutosPrimerTramo < 1) {
    throw new RangeError("El primer tramo debe durar al menos un minuto.");
  }
  if (!Number.isSafeInteger(regla.minutosTramoSiguiente) || regla.minutosTramoSiguiente < 1) {
    throw new RangeError("El tramo siguiente debe durar al menos un minuto.");
  }
  if (!esEnteroNoNegativo(regla.minutosGracia)) {
    throw new RangeError("Los minutos de gracia deben ser un entero no negativo.");
  }
}

/** Normaliza una placa: mayúsculas, sin espacios, puntos ni guiones. */
export function normalizarPlaca(entrada: string): string {
  return entrada
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * Valida una placa ya normalizada.
 * Acepta formatos colombianos de carro (ABC123), moto (ABC12D) e históricos (ABC12).
 * Con `permitirExcepcion`, acepta placas especiales alfanuméricas de 4 a 10 caracteres.
 */
export function esPlacaValida(placaNormalizada: string, opciones: OpcionesPlaca = {}): boolean {
  if (PLACA_ESTANDAR.test(placaNormalizada)) {
    return true;
  }

  return Boolean(opciones.permitirExcepcion) && PLACA_ESPECIAL.test(placaNormalizada);
}

/** Normaliza y valida una placa, devolviendo un error listo para mostrar en caja. */
export function validarPlaca(
  entrada: string,
  opciones: OpcionesPlaca = {},
): ResultadoValidacionPlaca {
  const placa = normalizarPlaca(entrada);

  if (placa.length === 0) {
    return { valida: false, placa, error: "Escribe la placa del vehículo." };
  }

  if (PLACA_ESTANDAR.test(placa)) {
    return { valida: true, placa, excepcion: false };
  }

  if (opciones.permitirExcepcion) {
    if (PLACA_ESPECIAL.test(placa)) {
      return { valida: true, placa, excepcion: true };
    }

    return {
      valida: false,
      placa,
      error: "La placa especial debe tener entre 4 y 10 letras o números.",
    };
  }

  return {
    valida: false,
    placa,
    error:
      "La placa debe tener el formato colombiano: tres letras y tres dígitos (ABC123), o tres letras, dos dígitos y una letra (ABC12D).",
  };
}

/** Minutos calendario iniciados entre dos instantes UTC. Lanza error si la salida es anterior. */
export function calcularDuracionMinutos(entrada: string | Date, salida: string | Date): number {
  const inicio = aFecha(entrada, "La entrada");
  const fin = aFecha(salida, "La salida");
  const diferenciaMs = fin.getTime() - inicio.getTime();

  if (diferenciaMs < 0) {
    throw new RangeError("La salida no puede ser anterior a la entrada.");
  }

  return Math.ceil(diferenciaMs / 60_000);
}

/**
 * Calcula el cobro con una tarifa congelada.
 * - Hasta `minutosGracia` (inclusive) no se cobra.
 * - El primer tramo cubre desde el primer minuto cobrable hasta `minutosPrimerTramo`.
 * - Cada tramo siguiente se cobra completo por minuto iniciado.
 */
export function calcularCobro(
  regla: TarifaRegla,
  entrada: string | Date,
  salida: string | Date,
): ResultadoCobro {
  validarRegla(regla);
  const duracionMinutos = calcularDuracionMinutos(entrada, salida);

  if (duracionMinutos === 0 || duracionMinutos <= regla.minutosGracia) {
    return { duracionMinutos, minutosCobrados: 0, totalCop: 0 };
  }

  let total: bigint;
  if (duracionMinutos <= regla.minutosPrimerTramo) {
    total = BigInt(regla.precioPrimerTramo);
  } else {
    const minutosExtra = duracionMinutos - regla.minutosPrimerTramo;
    const tramosSiguientes = BigInt(Math.ceil(minutosExtra / regla.minutosTramoSiguiente));
    total = BigInt(regla.precioPrimerTramo) + tramosSiguientes * BigInt(regla.precioTramoSiguiente);
  }

  if (total > BigInt(MAX_SAFE)) {
    throw new RangeError("El total del cobro excede el rango seguro de enteros COP.");
  }

  return {
    duracionMinutos,
    minutosCobrados: duracionMinutos,
    totalCop: Number(total),
  };
}

/** Fecha calendario (YYYY-MM-DD) en una zona horaria IANA; por defecto, hora de Colombia. */
export function fechaCalendarioISO(fecha: string | Date, timeZone = BOGOTA_TIMEZONE): string {
  const date = aFecha(fecha, "La fecha");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new RangeError("No se pudo calcular la fecha local.");
  }

  return `${year}-${month}-${day}`;
}

/**
 * Indica si una mensualidad cubre la placa en la fecha de salida.
 * La vigencia se evalúa por día calendario en America/Bogota (inclusivo en ambos extremos),
 * aunque la fecha de salida se reciba en UTC.
 */
export function esMensualidadVigente(
  mensualidad: Mensualidad,
  placa: string,
  fechaSalida: string | Date,
  timeZone = BOGOTA_TIMEZONE,
): boolean {
  if (!mensualidad.activa) {
    return false;
  }

  if (normalizarPlaca(mensualidad.placa) !== normalizarPlaca(placa)) {
    return false;
  }

  if (!FECHA_ISO.test(mensualidad.vigenteDesde) || !FECHA_ISO.test(mensualidad.vigenteHasta)) {
    throw new RangeError("La vigencia de la mensualidad debe usar fechas YYYY-MM-DD.");
  }

  const diaSalida = fechaCalendarioISO(fechaSalida, timeZone);

  return diaSalida >= mensualidad.vigenteDesde && diaSalida <= mensualidad.vigenteHasta;
}

/** Busca una mensualidad vigente para la placa entre varias candidatas. */
export function buscarMensualidadVigente(
  mensualidades: readonly Mensualidad[],
  placa: string,
  fechaSalida: string | Date,
  timeZone = BOGOTA_TIMEZONE,
): Mensualidad | null {
  return (
    mensualidades.find((mensualidad) =>
      esMensualidadVigente(mensualidad, placa, fechaSalida, timeZone),
    ) ?? null
  );
}

/**
 * Calcula el cambio de un pago en efectivo. Ambos valores son enteros COP no negativos
 * y el recibido debe alcanzar el total.
 */
export function calcularCambio(totalCop: number, recibidoCop: number): number {
  if (!Number.isSafeInteger(totalCop) || totalCop < 0) {
    throw new RangeError("El total debe ser un entero COP no negativo.");
  }
  if (!Number.isSafeInteger(recibidoCop) || recibidoCop < 0) {
    throw new RangeError("El monto recibido debe ser un entero COP no negativo.");
  }
  if (recibidoCop < totalCop) {
    throw new RangeError("El monto recibido no alcanza a cubrir el total.");
  }

  return recibidoCop - totalCop;
}

/** Formato legible de duración para caja y tiquetes: "28 min", "2 h", "2 h 28 min". */
export function formatearDuracion(minutos: number): string {
  if (!Number.isSafeInteger(minutos) || minutos < 0) {
    throw new RangeError("La duración debe ser un entero de minutos no negativo.");
  }

  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;

  if (horas === 0) {
    return `${resto} min`;
  }
  if (resto === 0) {
    return `${horas} h`;
  }
  return `${horas} h ${resto} min`;
}
