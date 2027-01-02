import type { Database } from "@/types/database.types";

export type TenantStatus = Database["public"]["Enums"]["tenant_status"];
export type MemberRole = Database["public"]["Enums"]["member_role"];
export type MetodoPago = Database["public"]["Enums"]["metodo_pago"];
export type MetodoPagoCobro = Exclude<MetodoPago, "mensualidad">;
export type EstadoTurno = Database["public"]["Enums"]["estado_turno"];
export type EstadoTicket = Database["public"]["Enums"]["estado_ticket"];

/** Copia congelada de la regla de cobro que viaja dentro del ticket. */
export type TarifaSnapshot = {
  tarifa_id?: string;
  nombre?: string;
  precio_primer_tramo_cop: number;
  minutos_primer_tramo: number;
  precio_tramo_siguiente_cop: number;
  minutos_tramo_siguiente: number;
  minutos_gracia: number;
};

export type TipoVehiculoMini = {
  id: string;
  codigo: string;
  nombre: string;
};

export type TipoVehiculoCaja = {
  id: string;
  codigo: string;
  nombre: string;
  capacidad: number | null;
  orden: number;
  tarifa_vigente: TarifaSnapshot | null;
};

export type CupoTipo = {
  tipo_vehiculo_id: string;
  codigo: string;
  nombre: string;
  capacidad: number | null;
  ocupados: number;
  disponibles: number | null;
  sobrecupo: boolean;
};

export type CuposSede = {
  sede_id: string;
  capacidad_total: number | null;
  permite_sobrecupo: boolean;
  ocupados: number;
  disponibles: number | null;
  sobrecupo: boolean;
  por_tipo: CupoTipo[];
};

export type TicketAbierto = {
  id: string;
  numero: number;
  placa: string;
  tipo_vehiculo: TipoVehiculoMini;
  entrada_at: string;
  tarifa: TarifaSnapshot;
  tarifa_id: string;
  turno_entrada_id: string;
  client_operation_id: string;
};

export type TicketAbiertoResumen = {
  ticket_id: string;
  numero: number;
  placa: string;
  tipo_vehiculo: TipoVehiculoMini;
  entrada_at: string;
};

export type TotalesPorMetodo = {
  efectivo: number;
  transferencia: number;
  otro: number;
  total: number;
};

export type TurnoResumen = {
  /**
   * Arqueo a ciegas: true cuando el servidor omitió ventas y esperado porque el turno está
   * abierto, aún no hay conteo registrado y quien consulta no es admin/owner.
   */
  montos_ocultos: boolean;
  /** Momento en que se fijó el conteo del arqueo; null si aún no se registra. */
  conteo_registrado_at: string | null;
  ventas: TotalesPorMetodo | null;
  devoluciones_ajustes: TotalesPorMetodo | null;
  esperado: TotalesPorMetodo | null;
  contado: TotalesPorMetodo | null;
  diferencias: TotalesPorMetodo | null;
  total_vehiculos: number;
  total_mensualidades: number;
  total_ventas_cop: number | null;
  tickets_abiertos: TicketAbiertoResumen[];
};

export type SedeResumen = {
  id: string;
  name: string;
  address: string;
  city: string;
  department: string;
};

export type TurnoDatos = {
  id: string;
  tenant_id: string;
  sede_id: string;
  cajero_id: string;
  cajero_nombre: string;
  abierto_at: string;
  base_efectivo_cop: number;
  estado: EstadoTurno;
  client_operation_id: string;
  cerrado_at: string | null;
  cerrado_por: string | null;
  cerrado_por_nombre: string | null;
  cierre_client_operation_id: string | null;
  contado_efectivo_cop: number | null;
  contado_transferencia_cop: number | null;
  contado_otro_cop: number | null;
  esperado_efectivo_cop: number | null;
  esperado_transferencia_cop: number | null;
  esperado_otro_cop: number | null;
  diferencia_efectivo_cop: number | null;
  diferencia_transferencia_cop: number | null;
  diferencia_otro_cop: number | null;
  total_vehiculos: number;
  total_mensualidades: number;
  total_ventas_cop: number | null;
  observacion: string | null;
  autorizo_tickets_abiertos: boolean;
  motivo_autorizacion: string | null;
};

export type TurnoRecibo = {
  turno: TurnoDatos;
  sede: SedeResumen;
  resumen: TurnoResumen;
  idempotente: boolean;
};

export type PagoRecibo = {
  id: string;
  metodo: MetodoPago;
  monto_cop: number;
  recibido_cop: number | null;
  cambio_cop: number | null;
  referencia: string | null;
  created_at: string;
  client_operation_id: string;
  turno_id: string;
};

export type TicketRecibo = {
  ticket_id: string;
  numero: number;
  sede_id: string;
  sede_nombre: string;
  tenant_id: string;
  placa: string;
  tipo_vehiculo: TipoVehiculoMini;
  entrada_at: string;
  salida_at: string | null;
  duracion_minutos: number | null;
  tarifa: TarifaSnapshot;
  total_cop: number | null;
  total_calculado_cop: number | null;
  es_mensualidad: boolean;
  estado: EstadoTicket;
  motivo_excepcion: string | null;
  turno_entrada_id: string;
  turno_salida_id: string | null;
  client_operation_id: string;
  created_at: string;
  pago: PagoRecibo | null;
  idempotente: boolean;
};

export type CotizacionSalida = {
  ticket_id: string;
  numero: number;
  placa: string;
  tipo_vehiculo: TipoVehiculoMini;
  sede_id: string;
  sede_nombre: string;
  entrada_at: string;
  salida_at: string;
  duracion_minutos: number;
  es_mensualidad: boolean;
  tarifa: TarifaSnapshot;
  total_cop: number;
};

export type SedeCajaDatos = {
  id: string;
  tenant_id: string;
  tenant_nombre: string;
  tenant_estado: TenantStatus;
  nombre: string;
  direccion: string;
  ciudad: string;
  departamento: string;
  activa: boolean;
  capacidad_total: number | null;
  permite_sobrecupo: boolean;
};

export type EstadoCaja = {
  servidor_at: string;
  rol: MemberRole;
  es_admin: boolean;
  es_admin_activo: boolean;
  sede: SedeCajaDatos;
  cupos: CuposSede;
  turno_abierto: TurnoRecibo | null;
  ultimo_turno_cerrado: TurnoRecibo | null;
  tipos_vehiculo: TipoVehiculoCaja[];
  tickets_abiertos: TicketAbierto[];
};

/** Códigos de dominio lanzados por las funciones SQL de caja (ver migración). */
export const CAJA_ERROR_CODES = [
  "ZP001",
  "ZP002",
  "ZP003",
  "ZP004",
  "ZP005",
  "ZP006",
  "ZP007",
  "ZP008",
  "ZP009",
  "ZP010",
  "ZP011",
  "ZP012",
  "ZP013",
  "ZP014",
  "ZP016",
  "ZP017",
  "ZP018",
  "ZP019",
  "ZP020",
  "ZP021",
  "ZP022",
  "ZP023",
] as const;

export type CajaDomainErrorCode = (typeof CAJA_ERROR_CODES)[number];
export type CajaErrorCode = CajaDomainErrorCode | "VALIDATION" | "NETWORK" | "UNKNOWN";
export type CajaFieldErrors = Record<string, string>;

export type CajaResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: CajaErrorCode; message: string; fieldErrors?: CajaFieldErrors };

export const MENSAJE_ERROR_RED =
  "No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.";
export const MENSAJE_ERROR_GENERAL = "No pudimos completar la operación. Inténtalo de nuevo.";
