"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CarFront,
  CheckCircle2,
  Clock3,
  HandCoins,
  LoaderCircle,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import { useSedeCaja } from "@/components/caja/sede-context";
import { TicketRecibo } from "@/components/caja/ticket-recibo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CobroExcepcional } from "@/components/caja/cobro-excepcional";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTimeBogota } from "@/lib/dates";
import { formatCop, parseCopInput } from "@/lib/money";
import { cn } from "@/lib/utils";
import { registrarSalidaAction } from "@/modules/caja/actions";
import { METODO_PAGO_LABELS, formatearTarifa } from "@/modules/caja/format";
import { useCotizacionSalida, invocarCajaAction } from "@/modules/caja/hooks";
import { nuevoIdOperacion } from "@/modules/caja/ids";
import { calcularCambio, formatearDuracion, normalizarPlaca } from "@/modules/caja/tarifas";
import type {
  CajaErrorCode,
  MetodoPagoCobro,
  TicketAbierto,
  TicketRecibo as TicketReciboDatos,
} from "@/modules/caja/types";

const METODOS: readonly MetodoPagoCobro[] = ["efectivo", "transferencia", "otro"];

const DESCRIPCION_METODO: Record<MetodoPagoCobro, string> = {
  efectivo: "Recibe el dinero y entrega el cambio.",
  transferencia: "Nequi, Daviplata u otra transferencia.",
  otro: "Tarjeta u otro medio acordado.",
};

type ErrorCobro = { code: CajaErrorCode; message: string };

function etiquetaMetodo(metodo: MetodoPagoCobro): string {
  if (metodo === "efectivo") {
    return "Efectivo";
  }

  return METODO_PAGO_LABELS[metodo];
}

function ErrorCobroAlert({
  error,
  sedeId,
  placa,
  onDescartar,
}: {
  error: ErrorCobro;
  sedeId: string;
  placa: string;
  onDescartar: () => void;
}) {
  const esRed = error.code === "NETWORK";

  return (
    <Alert variant="destructive" className="border-destructive/35 bg-destructive/5">
      <AlertTriangle aria-hidden="true" />
      <AlertTitle>
        {esRed ? "No pudimos confirmar si el cobro se registró" : "No se pudo registrar el cobro"}
      </AlertTitle>
      <AlertDescription className="text-ink-soft space-y-2.5">
        <p>{error.message}</p>
        {esRed ? (
          <p className="text-xs">
            Vuelve a intentar con el mismo botón: la operación es idempotente y no se cobrará dos
            veces. Si el cobro ya quedó guardado, verás el tiquete.
          </p>
        ) : null}
        {error.code === "ZP001" ? (
          <Button
            asChild
            size="sm"
            className="bg-ink text-paper hover:bg-ink/90 min-h-11 rounded-lg px-3"
          >
            <Link
              href={`/app/sedes/${sedeId}/turno?volver=salida&placa=${encodeURIComponent(placa)}`}
            >
              Abrir turno sin perder la búsqueda
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        ) : null}
        {error.code === "ZP007" ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-ink/20 min-h-11 rounded-lg px-3"
            onClick={onDescartar}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Ver vehículos abiertos
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

export function CajaSalida({ placaInicial }: { placaInicial?: string }) {
  const router = useRouter();
  const { sedeId, estado, refrescar } = useSedeCaja();
  const tickets = estado.tickets_abiertos;
  const turnoAbierto = Boolean(estado.turno_abierto);
  const urlBase = `/app/sedes/${sedeId}/salida`;

  const placaBuscada = useMemo(
    () => (placaInicial ? normalizarPlaca(placaInicial).slice(0, 12) : ""),
    [placaInicial],
  );

  const [busqueda, setBusqueda] = useState(placaBuscada);
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(() => {
    if (!placaBuscada) {
      return null;
    }
    return tickets.find((ticket) => ticket.placa === placaBuscada)?.id ?? null;
  });
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(() => {
    if (placaBuscada && !tickets.some((ticket) => ticket.placa === placaBuscada)) {
      return `No hay ningún vehículo abierto con la placa ${placaBuscada} en esta sede.`;
    }
    return null;
  });

  const [metodo, setMetodo] = useState<MetodoPagoCobro>("efectivo");
  const [recibido, setRecibido] = useState("");
  const [errorRecibido, setErrorRecibido] = useState<string | null>(null);
  const [referencia, setReferencia] = useState("");
  const [pending, setPending] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<ErrorCobro | null>(null);
  const [recibo, setRecibo] = useState<TicketReciboDatos | null>(null);

  const operacionRef = useRef<string | null>(null);
  const pendingRef = useRef(false);
  const busquedaRef = useRef<HTMLInputElement>(null);
  const recibidoRef = useRef<HTMLInputElement>(null);

  const [excepcionActiva, setExcepcionActiva] = useState(false);
  const [montoExcepcion, setMontoExcepcion] = useState("");
  const [motivoExcepcion, setMotivoExcepcion] = useState("");
  const [errorMontoExcepcion, setErrorMontoExcepcion] = useState<string | null>(null);
  const [errorMotivoExcepcion, setErrorMotivoExcepcion] = useState<string | null>(null);
  const montoExcepcionRef = useRef<HTMLInputElement>(null);
  const motivoExcepcionRef = useRef<HTMLTextAreaElement>(null);

  // Si la placa de la URL cambia (atrás/adelante o enlace interno), se ajusta la selección
  // durante el render, como recomienda React, en lugar de sincronizarla con un efecto.
  const [placaUrlPrevia, setPlacaUrlPrevia] = useState(placaBuscada);
  if (placaBuscada !== placaUrlPrevia) {
    setPlacaUrlPrevia(placaBuscada);
    const encontrado = placaBuscada
      ? tickets.find((ticket) => ticket.placa === placaBuscada)
      : undefined;
    setBusqueda(placaBuscada);
    setSeleccionadoId(encontrado?.id ?? null);
    setErrorBusqueda(
      placaBuscada && !encontrado
        ? `No hay ningún vehículo abierto con la placa ${placaBuscada} en esta sede.`
        : null,
    );
  }

  // Derivado de la lista de abiertos: si otra caja cobra el ticket, deja de estar seleccionado
  // sin necesidad de limpiar el estado a mano.
  const seleccionado = useMemo(
    () => tickets.find((ticket) => ticket.id === seleccionadoId) ?? null,
    [tickets, seleccionadoId],
  );

  const cotizacionQuery = useCotizacionSalida(
    seleccionado?.id ?? null,
    Boolean(seleccionado) && !recibo,
  );
  const cotizacion = cotizacionQuery.data ?? null;
  const quoteError = cotizacionQuery.error;

  const actualizarUrl = (placa?: string) => {
    router.replace(placa ? `${urlBase}?placa=${encodeURIComponent(placa)}` : urlBase, {
      scroll: false,
    });
  };

  const limpiarPago = () => {
    setMetodo("efectivo");
    setRecibido("");
    setErrorRecibido(null);
    setReferencia("");
    setErrorGeneral(null);
    cancelarExcepcion();
    operacionRef.current = null;
  };

  function cancelarExcepcion() {
    setExcepcionActiva(false);
    setMontoExcepcion("");
    setMotivoExcepcion("");
    setErrorMontoExcepcion(null);
    setErrorMotivoExcepcion(null);
  }

  const seleccionar = (ticket: TicketAbierto) => {
    setSeleccionadoId(ticket.id);
    setBusqueda(ticket.placa);
    setErrorBusqueda(null);
    limpiarPago();
    actualizarUrl(ticket.placa);
  };

  const descartarSeleccion = () => {
    setSeleccionadoId(null);
    setBusqueda("");
    setErrorBusqueda(null);
    limpiarPago();
    actualizarUrl();
    void refrescar();
  };

  const enviarBusqueda = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const placa = normalizarPlaca(busqueda);
    if (!placa) {
      setErrorBusqueda("Escribe la placa del vehículo que vas a cobrar.");
      busquedaRef.current?.focus();
      return;
    }

    const encontrado = tickets.find((ticket) => ticket.placa === placa);
    if (!encontrado) {
      setSeleccionadoId(null);
      setErrorBusqueda(`No hay ningún vehículo abierto con la placa ${placa} en esta sede.`);
      return;
    }

    seleccionar(encontrado);
  };

  const ticketsFiltrados = useMemo(() => {
    const filtro = normalizarPlaca(busqueda);
    if (!filtro) {
      return tickets;
    }
    return tickets.filter((ticket) => ticket.placa.includes(filtro));
  }, [busqueda, tickets]);

  const totalCalculado = cotizacion?.total_cop ?? 0;
  const esMensualidad = cotizacion?.es_mensualidad ?? false;
  const usaExcepcion = excepcionActiva && !esMensualidad && estado.es_admin;
  const montoExcepcionParseado = useMemo(() => parseCopInput(montoExcepcion), [montoExcepcion]);
  // Con un valor distinto, el efectivo y el cambio se calculan sobre ese valor; el servidor
  // vuelve a validar que el recibido lo cubra.
  const total =
    usaExcepcion && montoExcepcionParseado.ok ? montoExcepcionParseado.value : totalCalculado;
  const sinCobro = cotizacion ? total === 0 : false;
  const cobraEfectivo = metodo === "efectivo" && !esMensualidad && !sinCobro;

  const recibidoParseado = useMemo(() => parseCopInput(recibido), [recibido]);

  const cambio = useMemo(() => {
    if (!cobraEfectivo || !recibidoParseado.ok || recibidoParseado.value < total) {
      return null;
    }
    return calcularCambio(total, recibidoParseado.value);
  }, [cobraEfectivo, recibidoParseado, total]);

  const faltante = useMemo(() => {
    if (!cobraEfectivo || !recibidoParseado.ok || recibidoParseado.value >= total) {
      return null;
    }
    return total - recibidoParseado.value;
  }, [cobraEfectivo, recibidoParseado, total]);

  const cambiarMetodo = (nuevo: MetodoPagoCobro) => {
    setMetodo(nuevo);
    setErrorRecibido(null);
    setErrorGeneral(null);
  };

  const confirmarCobro = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pendingRef.current || !seleccionado || !cotizacion) {
      return;
    }

    const esReintento = operacionRef.current !== null;

    // El valor distinto se valida antes de tocar la red: sin motivo no se intenta cobrar.
    let totalExcepcionCop: number | null = null;
    let motivoExcepcionLimpio: string | null = null;
    if (usaExcepcion) {
      const motivoLimpio = motivoExcepcion.trim();
      setErrorMontoExcepcion(montoExcepcionParseado.ok ? null : montoExcepcionParseado.error);
      setErrorMotivoExcepcion(
        motivoLimpio.length >= 3
          ? null
          : "Explica por qué cobras un valor distinto (mínimo 3 caracteres).",
      );
      if (!montoExcepcionParseado.ok) {
        montoExcepcionRef.current?.focus();
        return;
      }
      if (motivoLimpio.length < 3) {
        motivoExcepcionRef.current?.focus();
        return;
      }
      totalExcepcionCop = montoExcepcionParseado.value;
      motivoExcepcionLimpio = motivoLimpio;
    }

    const validarRecibido = (totalActual: number): number | null => {
      if (!cobraEfectivo || totalActual <= 0) {
        return null;
      }
      const monto = parseCopInput(recibido);
      if (!monto.ok) {
        setErrorRecibido(monto.error);
        recibidoRef.current?.focus();
        return null;
      }
      if (monto.value < totalActual) {
        setErrorRecibido(
          `El monto recibido es menor al total a pagar (${formatCop(totalActual)}).`,
        );
        recibidoRef.current?.focus();
        return null;
      }
      return monto.value;
    };

    let recibidoCop: number | null = null;

    pendingRef.current = true;
    setPending(true);
    setErrorGeneral(null);
    setErrorRecibido(null);

    // En un intento nuevo se recalcula el cobro justo antes de confirmar. Si el tiempo
    // cambió el total, se pide al cajero revisar y confirmar el nuevo valor.
    if (!esReintento) {
      const fresco = await cotizacionQuery.refetch();
      if (fresco.isError || !fresco.data) {
        pendingRef.current = false;
        setPending(false);
        setErrorGeneral({
          code: fresco.error?.code ?? "NETWORK",
          message:
            fresco.error?.message ??
            "No pudimos actualizar el cobro. Revisa tu conexión e inténtalo de nuevo.",
        });
        return;
      }

      // Con un valor distinto el cajero ya fijó el total; un cambio del calculado no lo afecta.
      if (totalExcepcionCop === null && fresco.data.total_cop !== cotizacion.total_cop) {
        pendingRef.current = false;
        setPending(false);
        setErrorGeneral({
          code: "VALIDATION",
          message: `El cobro se actualizó a ${formatCop(fresco.data.total_cop)} porque cambió el tiempo de estadía. Revisa el nuevo total y confirma otra vez.`,
        });
        return;
      }

      recibidoCop = validarRecibido(totalExcepcionCop ?? fresco.data.total_cop);
      if (cobraEfectivo && recibidoCop === null) {
        pendingRef.current = false;
        setPending(false);
        return;
      }
    } else {
      recibidoCop = validarRecibido(totalExcepcionCop ?? cotizacion.total_cop);
      if (cobraEfectivo && recibidoCop === null) {
        pendingRef.current = false;
        setPending(false);
        return;
      }
    }

    const clientOperationId = operacionRef.current ?? nuevoIdOperacion();
    operacionRef.current = clientOperationId;

    const resultado = await invocarCajaAction(() =>
      registrarSalidaAction({
        ticketId: seleccionado.id,
        metodo: esMensualidad ? "efectivo" : metodo,
        recibidoCop: cobraEfectivo ? recibidoCop : null,
        referencia: metodo === "efectivo" || esMensualidad ? null : referencia.trim() || null,
        totalExcepcionCop,
        motivoExcepcion: motivoExcepcionLimpio,
        clientOperationId,
      }),
    );

    pendingRef.current = false;
    setPending(false);

    if (!resultado.ok) {
      setErrorGeneral({ code: resultado.code, message: resultado.message });

      // ZP018: el servidor rechazó el motivo. Es un error de datos, no de red: se corrige y se
      // reintenta con una operación nueva.
      if (resultado.code === "ZP018" || resultado.fieldErrors?.motivoExcepcion) {
        operacionRef.current = null;
        setErrorMotivoExcepcion(resultado.fieldErrors?.motivoExcepcion ?? resultado.message);
        motivoExcepcionRef.current?.focus();
        return;
      }

      if (resultado.code === "ZP013") {
        setErrorRecibido(resultado.message);
        void cotizacionQuery.refetch();
        recibidoRef.current?.focus();
        return;
      }

      if (resultado.code === "ZP008" || resultado.code === "ZP014" || resultado.code === "ZP020") {
        operacionRef.current = null;
      }

      if (resultado.code === "ZP007" || resultado.code === "ZP001") {
        operacionRef.current = null;
        await refrescar();
      }

      return;
    }

    operacionRef.current = null;
    setRecibo(resultado.data);
    setSeleccionadoId(null);
    setBusqueda("");
    setErrorBusqueda(null);
    setErrorRecibido(null);
    setErrorGeneral(null);
    setRecibido("");
    setReferencia("");
    cancelarExcepcion();
    await refrescar();
    actualizarUrl();
  };

  const cobrarOtro = () => {
    setRecibo(null);
    limpiarPago();
    void refrescar();
    busquedaRef.current?.focus();
  };

  if (recibo) {
    return (
      <div className="space-y-5">
        <div
          data-print-hide
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <div className="text-paid flex items-center gap-2">
              <CheckCircle2 className="size-5" aria-hidden="true" />
              <p className="signage">Salida registrada</p>
            </div>
            <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
              Tiquete #{recibo.numero} · {recibo.placa}
            </h1>
            <p className="text-ink-soft text-sm">
              El cupo quedó libre y el pago se sumó al turno abierto. Entrega o imprime el tiquete
              digital.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              onClick={() => window.print()}
              className="bg-signal text-ink hover:bg-signal-strong min-h-12 rounded-xl px-4 font-bold"
            >
              <Printer className="size-4" aria-hidden="true" />
              Imprimir tiquete
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={cobrarOtro}
              className="border-ink/15 min-h-12 rounded-xl px-4"
            >
              <HandCoins className="size-4" aria-hidden="true" />
              Cobrar otro vehículo
            </Button>
          </div>
        </div>

        <TicketRecibo ticket={recibo} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!turnoAbierto ? (
        <Alert className="border-signal-strong/70 bg-accent/70 text-ink">
          <Clock3 aria-hidden="true" />
          <AlertTitle className="font-semibold">No hay un turno abierto en esta sede</AlertTitle>
          <AlertDescription className="text-ink-soft">
            Puedes consultar el cobro, pero para registrar la salida y el pago necesitas abrir un
            turno. Al abrirlo volverás a esta placa sin perder la búsqueda.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="min-w-0 space-y-5">
          <Card className="border-ink/10 bg-card gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
            <CardHeader className="px-5 pt-5 pb-3 sm:px-6">
              <p className="signage text-muted-foreground">Caseta · Salida</p>
              <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                Buscar vehículo
              </h1>
              <CardDescription className="text-ink-soft">
                Escribe la placa o elige un vehículo de la lista para calcular y cobrar la salida.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
              <form onSubmit={enviarBusqueda} className="space-y-2" noValidate>
                <Label htmlFor="buscar-placa" className="text-ink text-sm font-semibold">
                  Placa
                </Label>
                <div className="flex gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search
                      aria-hidden="true"
                      className="text-ink-soft pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2"
                    />
                    <Input
                      ref={busquedaRef}
                      id="buscar-placa"
                      name="buscar-placa"
                      value={busqueda}
                      onChange={(event) => {
                        setBusqueda(normalizarPlaca(event.target.value).slice(0, 12));
                        setErrorBusqueda(null);
                        setErrorGeneral(null);
                      }}
                      autoFocus
                      autoComplete="off"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={12}
                      placeholder="ABC123"
                      aria-invalid={Boolean(errorBusqueda)}
                      aria-describedby={errorBusqueda ? "buscar-placa-error" : "buscar-placa-ayuda"}
                      className="border-ink/20 focus-visible:border-ink placeholder:text-ink/20 h-14 rounded-xl bg-white pr-3 pl-11 font-mono text-2xl font-black tracking-[0.12em] uppercase"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="bg-ink text-paper hover:bg-ink/90 min-h-14 rounded-xl px-5 font-bold"
                  >
                    Buscar
                  </Button>
                </div>
                {errorBusqueda ? (
                  <p
                    id="buscar-placa-error"
                    role="alert"
                    className="text-destructive text-sm font-medium"
                  >
                    {errorBusqueda}
                  </p>
                ) : (
                  <p id="buscar-placa-ayuda" className="text-ink-soft text-xs">
                    La búsqueda no distingue mayúsculas, espacios ni puntos.
                  </p>
                )}
              </form>

              <div className="border-ink/10 border-t pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-ink text-sm font-bold tracking-[0.08em] uppercase">
                    Vehículos abiertos ({tickets.length})
                  </h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void refrescar()}
                    className="text-ink-soft hover:text-ink min-h-11 rounded-lg sm:min-h-8"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Actualizar
                  </Button>
                </div>

                {ticketsFiltrados.length === 0 ? (
                  <div className="border-ink/15 bg-muted/30 mt-3 flex items-start gap-3 rounded-xl border border-dashed px-4 py-4">
                    <CarFront className="text-ink-soft mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <p className="text-ink-soft text-sm leading-relaxed">
                      {tickets.length === 0
                        ? "No hay vehículos estacionados en esta sede."
                        : `Ningún vehículo abierto coincide con “${busqueda}”. Revisa la placa o borra la búsqueda.`}
                    </p>
                  </div>
                ) : (
                  <ul className="divide-ink/10 mt-2 divide-y">
                    {ticketsFiltrados.map((ticket) => {
                      const activo = ticket.id === seleccionadoId;
                      return (
                        <li key={ticket.id}>
                          <button
                            type="button"
                            onClick={() => seleccionar(ticket)}
                            aria-pressed={activo}
                            aria-label={`Seleccionar la placa ${ticket.placa} para cobrar su salida`}
                            className={cn(
                              "focus-visible:outline-ring group flex min-h-14 w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                              activo ? "bg-ink text-paper" : "hover:bg-muted/50 text-ink",
                            )}
                          >
                            <span className="min-w-0 space-y-0.5">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-base font-bold tracking-[0.08em]">
                                  {ticket.placa}
                                </span>
                                <span
                                  className={cn(
                                    "text-xs",
                                    activo ? "text-paper/75" : "text-muted-foreground",
                                  )}
                                >
                                  Tiquete #{ticket.numero}
                                </span>
                              </span>
                              <span
                                className={cn(
                                  "block text-xs",
                                  activo ? "text-paper/80" : "text-ink-soft",
                                )}
                              >
                                {ticket.tipo_vehiculo.nombre} · entró{" "}
                                {formatDateTimeBogota(ticket.entrada_at)}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "inline-flex shrink-0 items-center gap-1 text-sm font-semibold",
                                activo ? "text-signal" : "text-ink",
                              )}
                            >
                              {activo ? "Seleccionado" : "Elegir"}
                              <ArrowRight
                                className="size-4 transition-transform group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          {!seleccionado ? (
            <Card className="border-ink/10 bg-card gap-0 border border-dashed py-0 ring-0">
              <CardContent className="flex flex-col items-start gap-3 px-5 py-8 sm:px-6">
                <span className="bg-muted text-ink-soft grid size-12 place-items-center rounded-2xl">
                  <ReceiptText className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1.5">
                  <h2 className="font-display text-ink text-xl font-bold">
                    Elige un vehículo para cotizar
                  </h2>
                  <p className="text-ink-soft max-w-md text-sm leading-relaxed">
                    Verás la placa, el tipo, la hora de entrada, la duración, la tarifa congelada al
                    entrar y el total calculado por el servidor antes de cobrar.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-ink/10 bg-card gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
              <CardHeader className="px-5 pt-5 pb-3 sm:px-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="signage text-muted-foreground">Vehículo seleccionado</p>
                    <h2 className="font-display text-ink mt-1 text-3xl font-black tracking-[0.08em] break-words sm:text-4xl">
                      {seleccionado.placa}
                    </h2>
                    <p className="text-ink-soft mt-1 text-sm">
                      {seleccionado.tipo_vehiculo.nombre} · Tiquete #{seleccionado.numero}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={descartarSeleccion}
                    className="text-ink-soft hover:text-ink min-h-11 shrink-0 rounded-lg sm:min-h-8"
                  >
                    <X className="size-4" aria-hidden="true" />
                    Cambiar
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
                {quoteError ? (
                  <Alert variant="destructive" className="border-destructive/35 bg-destructive/5">
                    <AlertTriangle aria-hidden="true" />
                    <AlertTitle>No pudimos calcular el cobro</AlertTitle>
                    <AlertDescription className="text-ink-soft space-y-2.5">
                      <p>{quoteError.message}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void cotizacionQuery.refetch()}
                          className="border-ink/20 min-h-11 rounded-lg px-3"
                        >
                          <RefreshCw className="size-4" aria-hidden="true" />
                          Reintentar cotización
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={descartarSeleccion}
                          className="border-ink/20 min-h-11 rounded-lg px-3"
                        >
                          Ver vehículos abiertos
                        </Button>
                      </div>
                    </AlertDescription>
                  </Alert>
                ) : cotizacionQuery.isPending && !cotizacion ? (
                  <div role="status" className="text-ink-soft flex items-center gap-2 py-6 text-sm">
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    Calculando el cobro con la tarifa congelada…
                  </div>
                ) : cotizacion ? (
                  <>
                    <dl className="grid grid-cols-2 gap-2.5 text-sm">
                      <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-2.5">
                        <dt className="text-ink-soft text-xs">Entrada</dt>
                        <dd className="text-ink mt-0.5 font-semibold">
                          {formatDateTimeBogota(cotizacion.entrada_at)}
                        </dd>
                      </div>
                      <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-2.5">
                        <dt className="text-ink-soft text-xs">Salida (cotización)</dt>
                        <dd className="text-ink mt-0.5 font-semibold">
                          {formatDateTimeBogota(cotizacion.salida_at)}
                        </dd>
                      </div>
                      <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-2.5">
                        <dt className="text-ink-soft text-xs">Duración</dt>
                        <dd className="text-ink mt-0.5 font-semibold">
                          {formatearDuracion(cotizacion.duracion_minutos)}
                        </dd>
                      </div>
                      <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-2.5">
                        <dt className="text-ink-soft text-xs">Sede</dt>
                        <dd className="text-ink mt-0.5 font-semibold break-words">
                          {cotizacion.sede_nombre}
                        </dd>
                      </div>
                    </dl>

                    <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-3">
                      <p className="signage text-ink-soft">Tarifa congelada al entrar</p>
                      {cotizacion.tarifa.nombre ? (
                        <p className="text-ink mt-1 text-sm font-semibold">
                          {cotizacion.tarifa.nombre}
                        </p>
                      ) : null}
                      <p className="text-ink-soft mt-0.5 text-xs leading-relaxed">
                        {formatearTarifa(cotizacion.tarifa)}
                      </p>
                    </div>

                    <div className="border-signal-strong/70 bg-accent/60 flex flex-wrap items-end justify-between gap-3 rounded-xl border px-4 py-3.5">
                      <div>
                        <p className="signage text-ink-soft">
                          {esMensualidad
                            ? "Mensualidad vigente"
                            : usaExcepcion
                              ? "Valor distinto a cobrar"
                              : "Total a cobrar"}
                        </p>
                        <p className="font-display text-ink mt-1 text-4xl font-black tracking-[-0.03em] break-words tabular-nums">
                          {formatCop(total)}
                        </p>
                        {usaExcepcion ? (
                          <p className="text-ink-soft mt-0.5 text-xs">
                            Valor calculado: {formatCop(totalCalculado)}
                          </p>
                        ) : null}
                      </div>
                      {esMensualidad ? (
                        <Badge className="bg-paid text-paper rounded-md">
                          Sin cobro · salida de mensualidad
                        </Badge>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void cotizacionQuery.refetch()}
                          disabled={cotizacionQuery.isFetching}
                          className="text-ink focus-visible:outline-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
                        >
                          <RefreshCw
                            className={cn("size-3.5", cotizacionQuery.isFetching && "animate-spin")}
                            aria-hidden="true"
                          />
                          Actualizar cobro
                        </button>
                      )}
                    </div>

                    {!turnoAbierto ? (
                      <Button
                        asChild
                        className="bg-ink text-paper hover:bg-ink/90 min-h-14 w-full rounded-xl px-5 text-base font-bold"
                      >
                        <Link
                          href={`/app/sedes/${sedeId}/turno?volver=salida&placa=${encodeURIComponent(seleccionado.placa)}`}
                        >
                          Abrir turno y volver a cobrar {seleccionado.placa}
                          <ArrowRight className="size-5" aria-hidden="true" />
                        </Link>
                      </Button>
                    ) : (
                      <form onSubmit={confirmarCobro} className="space-y-4" noValidate>
                        {esMensualidad ? (
                          <div className="border-paid/35 bg-paid-soft/60 text-ink rounded-xl border px-3.5 py-3 text-sm leading-relaxed">
                            <p className="font-semibold">Mensualidad vigente: no se cobra.</p>
                            <p className="text-ink-soft mt-0.5 text-xs">
                              Al confirmar, la salida queda registrada como mensualidad y el cupo se
                              libera igual que en un cobro normal.
                            </p>
                          </div>
                        ) : (
                          <>
                            <CobroExcepcional
                              permitido={estado.es_admin}
                              activo={excepcionActiva}
                              totalCalculadoCop={totalCalculado}
                              monto={montoExcepcion}
                              motivo={motivoExcepcion}
                              errorMonto={errorMontoExcepcion}
                              errorMotivo={errorMotivoExcepcion}
                              disabled={pending}
                              montoRef={montoExcepcionRef}
                              motivoRef={motivoExcepcionRef}
                              onActivar={() => {
                                setExcepcionActiva(true);
                                setMontoExcepcion(String(totalCalculado));
                                setErrorGeneral(null);
                                operacionRef.current = null;
                              }}
                              onCancelar={() => {
                                cancelarExcepcion();
                                setErrorGeneral(null);
                                operacionRef.current = null;
                              }}
                              onMontoChange={(valor) => {
                                setMontoExcepcion(valor);
                                setErrorMontoExcepcion(null);
                                setErrorRecibido(null);
                                setErrorGeneral(null);
                                operacionRef.current = null;
                              }}
                              onMotivoChange={(valor) => {
                                setMotivoExcepcion(valor);
                                setErrorMotivoExcepcion(null);
                                setErrorGeneral(null);
                                operacionRef.current = null;
                              }}
                            />

                            <div className="space-y-2">
                              <p id="metodo-label" className="text-ink text-sm font-semibold">
                                Método de pago
                              </p>
                              <div
                                role="radiogroup"
                                aria-labelledby="metodo-label"
                                className="grid gap-2 sm:grid-cols-3"
                              >
                                {METODOS.map((opcion) => {
                                  const activo = metodo === opcion;
                                  return (
                                    <button
                                      key={opcion}
                                      type="button"
                                      role="radio"
                                      aria-checked={activo}
                                      onClick={() => cambiarMetodo(opcion)}
                                      className={cn(
                                        "focus-visible:outline-ring flex min-h-16 flex-col items-start justify-center gap-0.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                                        activo
                                          ? "border-ink bg-ink text-paper shadow-[inset_0_-3px_0_0_var(--signal)]"
                                          : "border-ink/15 bg-card text-ink hover:border-ink/35 hover:bg-muted/40",
                                      )}
                                    >
                                      <span className="text-sm font-bold">
                                        {etiquetaMetodo(opcion)}
                                      </span>
                                      <span
                                        className={cn(
                                          "text-[0.7rem] leading-snug",
                                          activo ? "text-paper/80" : "text-ink-soft",
                                        )}
                                      >
                                        {DESCRIPCION_METODO[opcion]}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {cobraEfectivo ? (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <Label
                                    htmlFor="recibido"
                                    className="text-ink text-sm font-semibold"
                                  >
                                    Efectivo recibido (COP)
                                  </Label>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRecibido(String(total));
                                      setErrorRecibido(null);
                                    }}
                                    className="text-ink focus-visible:outline-ring inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
                                  >
                                    Recibido exacto
                                  </button>
                                </div>
                                <div className="relative">
                                  <span
                                    aria-hidden="true"
                                    className="text-ink-soft pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-mono text-xl font-bold"
                                  >
                                    $
                                  </span>
                                  <Input
                                    ref={recibidoRef}
                                    id="recibido"
                                    name="recibido"
                                    value={recibido}
                                    onChange={(event) => {
                                      setRecibido(event.target.value);
                                      setErrorRecibido(null);
                                      setErrorGeneral(null);
                                    }}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    placeholder="0"
                                    aria-invalid={Boolean(errorRecibido)}
                                    aria-describedby={
                                      errorRecibido ? "recibido-error" : "recibido-ayuda"
                                    }
                                    className="border-ink/20 focus-visible:border-ink placeholder:text-ink/20 h-14 rounded-xl bg-white pr-4 pl-9 font-mono text-2xl font-black tracking-[0.04em] tabular-nums"
                                  />
                                </div>
                                {errorRecibido ? (
                                  <p
                                    id="recibido-error"
                                    role="alert"
                                    className="text-destructive text-sm font-medium"
                                  >
                                    {errorRecibido}
                                  </p>
                                ) : cambio !== null ? (
                                  <p
                                    id="recibido-ayuda"
                                    role="status"
                                    aria-live="polite"
                                    className="text-paid text-sm font-bold"
                                  >
                                    Cambio: {formatCop(cambio)}
                                  </p>
                                ) : faltante !== null ? (
                                  <p
                                    id="recibido-ayuda"
                                    className="text-destructive text-sm font-medium"
                                  >
                                    Falta {formatCop(faltante)} para cubrir el total.
                                  </p>
                                ) : (
                                  <p id="recibido-ayuda" className="text-ink-soft text-xs">
                                    Escribe cuánto dinero recibiste; calculamos el cambio
                                    automáticamente.
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <Label
                                  htmlFor="referencia"
                                  className="text-ink text-sm font-semibold"
                                >
                                  Referencia del pago{" "}
                                  <span className="text-ink-soft font-normal">(opcional)</span>
                                </Label>
                                <Textarea
                                  id="referencia"
                                  name="referencia"
                                  value={referencia}
                                  onChange={(event) => {
                                    setReferencia(event.target.value.slice(0, 80));
                                    setErrorGeneral(null);
                                  }}
                                  rows={2}
                                  maxLength={80}
                                  placeholder="Número de aprobación, comprobante o nota corta"
                                  className="border-ink/20 focus-visible:border-ink min-h-16 rounded-xl bg-white"
                                />
                                <p className="text-ink-soft text-xs">
                                  Se imprime en el tiquete para conciliar transferencias y otros
                                  medios.
                                </p>
                              </div>
                            )}
                          </>
                        )}

                        {errorGeneral ? (
                          <ErrorCobroAlert
                            error={errorGeneral}
                            sedeId={sedeId}
                            placa={seleccionado.placa}
                            onDescartar={descartarSeleccion}
                          />
                        ) : null}

                        <Button
                          type="submit"
                          disabled={pending || cotizacionQuery.isFetching}
                          className="bg-signal text-ink hover:bg-signal-strong font-display min-h-14 w-full rounded-xl px-5 text-base font-extrabold disabled:opacity-60"
                        >
                          {pending ? (
                            <>
                              <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                              Registrando salida y pago…
                            </>
                          ) : (
                            <>
                              <Banknote className="size-5" aria-hidden="true" />
                              {errorGeneral?.code === "NETWORK"
                                ? "Reintentar cobro"
                                : esMensualidad
                                  ? "Confirmar salida de mensualidad"
                                  : `Confirmar cobro de ${formatCop(total)}`}
                            </>
                          )}
                        </Button>
                        <p className="text-ink-soft text-center text-xs leading-relaxed">
                          Al confirmar se registra el pago, se cierra el tiquete y se libera el cupo
                          de inmediato.
                        </p>
                      </form>
                    )}
                  </>
                ) : null}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
