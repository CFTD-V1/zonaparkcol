"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, LoaderCircle } from "lucide-react";

import { CuposPanel } from "@/components/caja/cupos-panel";
import { ListaAbiertos } from "@/components/caja/lista-abiertos";
import { useSedeCaja } from "@/components/caja/sede-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTimeBogota } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { invocarCajaAction } from "@/modules/caja/hooks";
import { nuevoIdOperacion } from "@/modules/caja/ids";
import { registrarEntradaAction } from "@/modules/caja/actions";
import { formatearPrecioTipo, formatearTarifa } from "@/modules/caja/format";
import { normalizarPlaca, validarPlaca } from "@/modules/caja/tarifas";
import type { CajaErrorCode, TicketRecibo } from "@/modules/caja/types";

const CLAVE_TIPO_SESION = "zonaparkcol:caja:tipo:";

type ErrorEntrada = { code: CajaErrorCode; message: string };

function ConfirmacionEntrada({ ticket, sedeId }: { ticket: TicketRecibo; sedeId: string }) {
  return (
    <Card
      className="border-paid/35 bg-card gap-0 border py-0 shadow-[0_20px_45px_-34px_rgba(22,26,38,0.55)] ring-0"
      aria-live="polite"
    >
      <CardContent className="space-y-4 px-5 py-5">
        <div className="text-paid flex items-center gap-2">
          <CheckCircle2 className="size-5" aria-hidden="true" />
          <p className="signage">Entrada registrada</p>
        </div>

        <div>
          <p className="signage text-ink-soft">Placa</p>
          <p className="font-display text-ink text-4xl leading-none font-black tracking-[0.08em] break-words sm:text-5xl">
            {ticket.placa}
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-ink-soft text-xs">Tiquete</dt>
            <dd className="font-display text-ink text-lg font-extrabold">#{ticket.numero}</dd>
          </div>
          <div>
            <dt className="text-ink-soft text-xs">Hora de entrada</dt>
            <dd className="text-ink font-semibold">{formatDateTimeBogota(ticket.entrada_at)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft text-xs">Tipo</dt>
            <dd className="text-ink font-semibold">{ticket.tipo_vehiculo.nombre}</dd>
          </div>
          <div>
            <dt className="text-ink-soft text-xs">Sede</dt>
            <dd className="text-ink font-semibold">{ticket.sede_nombre}</dd>
          </div>
        </dl>

        <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-3">
          <p className="signage text-ink-soft">Tarifa congelada</p>
          <p className="text-ink mt-1 text-sm leading-relaxed font-semibold">
            {formatearTarifa(ticket.tarifa)}
          </p>
        </div>

        <p className="text-ink-soft text-xs leading-relaxed">
          Esta tarifa quedó guardada en el tiquete. Si cambia más tarde, el vehículo conserva la
          tarifa con la que entró.
        </p>

        <Button asChild variant="outline" className="border-ink/15 min-h-11 w-full rounded-xl">
          <Link href={`/app/sedes/${sedeId}/salida?placa=${encodeURIComponent(ticket.placa)}`}>
            Ir a la salida de {ticket.placa}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

// sessionStorage no emite eventos en la misma pestaña; la selección local se guarda en estado.
const suscripcionVacia = () => () => {};

function leerTipoGuardado(clave: string): string | null {
  try {
    return window.sessionStorage.getItem(clave);
  } catch {
    // sessionStorage puede estar bloqueado; seguimos con el primer tipo disponible.
    return null;
  }
}

export function CajaEntrada() {
  const { sedeId, estado, refrescar } = useSedeCaja();
  const turno = estado.turno_abierto;
  const tipos = estado.tipos_vehiculo;
  const tipoInicial = useMemo(() => tipos.find((tipo) => tipo.tarifa_vigente)?.id ?? "", [tipos]);

  const claveSesion = `${CLAVE_TIPO_SESION}${sedeId}`;

  const [placa, setPlaca] = useState("");
  const [errorPlaca, setErrorPlaca] = useState<string | null>(null);
  // La última selección se recuerda en la sesión del navegador. Se lee con
  // useSyncExternalStore para que el servidor (sin sessionStorage) y el primer render del
  // cliente coincidan y no haya error de hidratación.
  const tipoGuardado = useSyncExternalStore(
    suscripcionVacia,
    () => leerTipoGuardado(claveSesion),
    () => null,
  );
  const [tipoElegido, setTipoId] = useState<string | null>(null);
  const tipoId =
    [tipoElegido, tipoGuardado].find(
      (id) => id && tipos.some((tipo) => tipo.id === id && tipo.tarifa_vigente),
    ) ??
    (tipoInicial || null);
  const [permitirEspecial, setPermitirEspecial] = useState(false);
  const [pending, setPending] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<ErrorEntrada | null>(null);
  const [ticket, setTicket] = useState<TicketRecibo | null>(null);

  const placaRef = useRef<HTMLInputElement>(null);
  const operacionRef = useRef<string | null>(null);

  const cupoPorTipo = useMemo(
    () => new Map(estado.cupos.por_tipo.map((cupo) => [cupo.tipo_vehiculo_id, cupo])),
    [estado.cupos.por_tipo],
  );

  const seleccionarTipo = (id: string) => {
    setTipoId(id);
    setErrorGeneral(null);
    try {
      window.sessionStorage.setItem(claveSesion, id);
    } catch {
      // Sin sessionStorage el atajo sigue funcionando para la pantalla actual.
    }
  };

  const cambiarPlaca = (valor: string) => {
    const normalizada = normalizarPlaca(valor).slice(0, 12);
    setPlaca(normalizada);
    setErrorPlaca(null);
    setErrorGeneral(null);
    // Si cambia la placa, el siguiente intento es una operación nueva.
    if (normalizada !== placa) {
      operacionRef.current = null;
    }
  };

  const validarCampoPlaca = () => {
    if (placa.length === 0) {
      return;
    }
    const resultado = validarPlaca(placa, { permitirExcepcion: permitirEspecial });
    setErrorPlaca(resultado.valida ? null : resultado.error);
  };

  const enviar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) {
      return;
    }

    const resultadoPlaca = validarPlaca(placa, { permitirExcepcion: permitirEspecial });
    if (!resultadoPlaca.valida) {
      setErrorPlaca(resultadoPlaca.error);
      placaRef.current?.focus();
      return;
    }

    if (!tipoId) {
      setErrorGeneral({
        code: "VALIDATION",
        message: "Selecciona el tipo de vehículo para registrar la entrada.",
      });
      return;
    }

    const clientOperationId = operacionRef.current ?? nuevoIdOperacion();
    operacionRef.current = clientOperationId;

    setPending(true);
    setErrorGeneral(null);
    setErrorPlaca(null);

    const resultado = await invocarCajaAction(() =>
      registrarEntradaAction({
        sedeId,
        placa: resultadoPlaca.placa,
        tipoVehiculoId: tipoId,
        clientOperationId,
        permitirPlacaEspecial: permitirEspecial,
      }),
    );

    setPending(false);

    if (!resultado.ok) {
      if (resultado.fieldErrors?.placa) {
        setErrorPlaca(resultado.fieldErrors.placa);
      }
      setErrorGeneral({ code: resultado.code, message: resultado.message });
      if (resultado.code === "ZP008" || resultado.code === "ZP014") {
        operacionRef.current = null;
      }
      if (["ZP001", "ZP002", "ZP003", "ZP006", "ZP008"].includes(resultado.code)) {
        void refrescar();
      }
      placaRef.current?.focus();
      return;
    }

    operacionRef.current = null;
    setTicket(resultado.data);
    setPlaca("");
    setErrorPlaca(null);
    setErrorGeneral(null);
    setPermitirEspecial(false);
    void refrescar();
    placaRef.current?.focus();
  };

  if (!turno) {
    return (
      <div className="space-y-5">
        <CuposPanel cupos={estado.cupos} />
        <Card className="border-ink/15 bg-card gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
          <CardContent className="flex flex-col items-start gap-4 px-6 py-8">
            <span className="bg-muted text-ink-soft grid size-12 place-items-center rounded-2xl">
              <Clock3 className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.02em]">
                No hay un turno abierto
              </h1>
              <p className="text-ink-soft max-w-xl text-sm leading-relaxed">
                Para registrar entradas primero abre un turno con la base de efectivo con la que
                empieza la caja. Cada cobro queda asociado a ese turno y a tu usuario.
              </p>
            </div>
            <Button asChild className="bg-ink text-paper hover:bg-ink/90 min-h-12 rounded-xl px-5">
              <Link href={`/app/sedes/${sedeId}/turno`}>
                Abrir turno
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        {estado.tickets_abiertos.length > 0 ? (
          <Card className="border-ink/10 bg-card gap-0 border py-0 ring-0">
            <CardHeader className="px-5 pt-5 pb-2">
              <CardTitle className="font-display text-ink text-lg font-bold">
                Vehículos abiertos ({estado.tickets_abiertos.length})
              </CardTitle>
              <CardDescription>
                Puedes cobrar salidas aunque no haya turno abierto; el sistema te pedirá abrirlo
                antes de confirmar el cobro.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5 pb-4">
              <ListaAbiertos
                sedeId={sedeId}
                tickets={estado.tickets_abiertos}
                servidorAt={estado.servidor_at}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    );
  }

  if (tipos.length === 0) {
    return (
      <div className="space-y-5">
        <CuposPanel cupos={estado.cupos} />
        <Card className="border-ink/15 bg-card gap-0 border py-0 ring-0">
          <CardContent className="flex flex-col items-start gap-3 px-6 py-8">
            <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.02em]">
              Esta sede no tiene tipos de vehículo configurados
            </h1>
            <p className="text-ink-soft max-w-xl text-sm leading-relaxed">
              Pídele a un administrador o al dueño que configure al menos un tipo de vehículo con su
              tarifa vigente para empezar a registrar entradas.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <CuposPanel cupos={estado.cupos} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="min-w-0 space-y-5">
          <Card className="border-ink/10 bg-card gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
            <CardHeader className="px-5 pt-5 pb-3 sm:px-6">
              <p className="signage text-muted-foreground">Caseta · Entrada</p>
              <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                Registrar entrada
              </h1>
              <CardDescription className="text-ink-soft">
                Escribe o escanea la placa, elige el tipo de vehículo y confirma. La tarifa vigente
                se congela en el tiquete.
              </CardDescription>
            </CardHeader>

            <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
              <form onSubmit={enviar} className="space-y-5" noValidate>
                {ticket ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="border-paid/35 bg-paid-soft/70 text-paid flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      Entrada registrada: {ticket.placa} · Tiquete #{ticket.numero}
                    </span>
                    <span className="text-ink-soft text-xs font-normal">
                      Lista para el siguiente vehículo
                    </span>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <Label htmlFor="placa" className="text-ink text-sm font-semibold">
                    Placa
                  </Label>
                  <Input
                    ref={placaRef}
                    id="placa"
                    name="placa"
                    value={placa}
                    onChange={(event) => cambiarPlaca(event.target.value)}
                    onBlur={validarCampoPlaca}
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={12}
                    placeholder="ABC123"
                    aria-invalid={Boolean(errorPlaca)}
                    aria-describedby={errorPlaca ? "placa-error" : "placa-ayuda"}
                    className="border-ink/20 focus-visible:border-ink placeholder:text-ink/20 h-16 rounded-xl bg-white px-4 font-mono text-3xl font-black tracking-[0.14em] uppercase sm:text-4xl"
                  />
                  {errorPlaca ? (
                    <p
                      id="placa-error"
                      role="alert"
                      className="text-destructive text-sm font-medium"
                    >
                      {errorPlaca}
                    </p>
                  ) : (
                    <p id="placa-ayuda" className="text-ink-soft text-xs">
                      Sin espacios ni puntos. Carro: ABC123 · Moto: ABC12D.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <p id="tipo-vehiculo-label" className="text-ink text-sm font-semibold">
                    Tipo de vehículo
                  </p>
                  <div
                    role="group"
                    aria-labelledby="tipo-vehiculo-label"
                    className="grid gap-2 sm:grid-cols-2"
                  >
                    {tipos.map((tipo) => {
                      const cupo = cupoPorTipo.get(tipo.id);
                      const sinTarifa = !tipo.tarifa_vigente;
                      const lleno = Boolean(
                        cupo &&
                        cupo.capacidad !== null &&
                        (cupo.disponibles ?? 0) <= 0 &&
                        !estado.sede.permite_sobrecupo,
                      );
                      const deshabilitado = sinTarifa || lleno;
                      const seleccionado = tipoId === tipo.id;

                      return (
                        <button
                          key={tipo.id}
                          type="button"
                          aria-pressed={seleccionado}
                          disabled={deshabilitado}
                          onClick={() => seleccionarTipo(tipo.id)}
                          className={cn(
                            "focus-visible:outline-ring flex min-h-14 flex-col items-start justify-center gap-0.5 rounded-xl border px-3.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55",
                            seleccionado
                              ? "border-ink bg-ink text-paper shadow-[inset_0_-3px_0_0_var(--signal)]"
                              : "border-ink/15 bg-card text-ink hover:border-ink/35 hover:bg-muted/40",
                          )}
                        >
                          <span className="flex w-full items-center justify-between gap-2">
                            <span className="text-sm font-bold">{tipo.nombre}</span>
                            {cupo && cupo.capacidad !== null ? (
                              <span
                                className={cn(
                                  "text-[0.7rem] font-semibold",
                                  seleccionado
                                    ? "text-paper/80"
                                    : lleno
                                      ? "text-destructive"
                                      : "text-ink-soft",
                                )}
                              >
                                {lleno ? "Sin cupo" : `${cupo.disponibles} libres`}
                              </span>
                            ) : null}
                          </span>
                          <span
                            className={cn(
                              "text-xs",
                              seleccionado ? "text-paper/80" : "text-ink-soft",
                            )}
                          >
                            {sinTarifa
                              ? "Sin tarifa vigente"
                              : formatearPrecioTipo(tipo.tarifa_vigente)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {estado.es_admin ? (
                  <label className="border-ink/10 bg-muted/30 flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={permitirEspecial}
                      onChange={(event) => {
                        setPermitirEspecial(event.target.checked);
                        setErrorPlaca(null);
                        setErrorGeneral(null);
                      }}
                      className="accent-ink mt-0.5 size-4"
                    />
                    <span>
                      <span className="text-ink font-semibold">Permitir placa especial</span>
                      <span className="text-ink-soft block text-xs leading-relaxed">
                        Solo para placas fuera del formato colombiano (4 a 10 letras o números).
                        Queda registrado en el tiquete.
                      </span>
                    </span>
                  </label>
                ) : null}

                {errorGeneral ? (
                  <Alert variant="destructive" className="border-destructive/35 bg-destructive/5">
                    <AlertTriangle aria-hidden="true" />
                    <AlertTitle>No se pudo registrar la entrada</AlertTitle>
                    <AlertDescription className="text-ink-soft space-y-2.5">
                      <p>{errorGeneral.message}</p>
                      {errorGeneral.code === "ZP002" ? (
                        <Button
                          asChild
                          size="sm"
                          className="bg-ink text-paper hover:bg-ink/90 min-h-11 rounded-lg px-3"
                        >
                          <Link
                            href={`/app/sedes/${sedeId}/salida?placa=${encodeURIComponent(placa)}`}
                          >
                            Ir a la salida
                            <ArrowRight className="size-4" aria-hidden="true" />
                          </Link>
                        </Button>
                      ) : null}
                      {errorGeneral.code === "ZP001" ? (
                        <Button
                          asChild
                          size="sm"
                          className="bg-ink text-paper hover:bg-ink/90 min-h-11 rounded-lg px-3"
                        >
                          <Link href={`/app/sedes/${sedeId}/turno`}>Abrir turno</Link>
                        </Button>
                      ) : null}
                      {errorGeneral.code === "ZP003" && estado.sede.permite_sobrecupo ? (
                        <p className="text-xs">
                          Esta sede permite sobrecupo autorizado; el límite se alcanzó igualmente.
                        </p>
                      ) : null}
                    </AlertDescription>
                  </Alert>
                ) : null}

                <Button
                  type="submit"
                  disabled={pending || !tipoId}
                  className="bg-signal text-ink hover:bg-signal-strong font-display min-h-14 w-full rounded-xl px-5 text-base font-extrabold disabled:opacity-60"
                >
                  {pending ? (
                    <>
                      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                      Registrando entrada…
                    </>
                  ) : (
                    "Registrar entrada"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-ink/10 bg-card gap-0 border py-0 ring-0">
            <CardHeader className="px-5 pt-5 pb-2 sm:px-6">
              <CardTitle className="font-display text-ink text-lg font-bold">
                Vehículos abiertos ({estado.tickets_abiertos.length})
              </CardTitle>
              <CardDescription>
                Toca una placa para ir directo a su cobro y liberar el cupo.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5 pb-4 sm:px-6">
              <ListaAbiertos
                sedeId={sedeId}
                tickets={estado.tickets_abiertos}
                servidorAt={estado.servidor_at}
              />
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          {ticket ? (
            <ConfirmacionEntrada ticket={ticket} sedeId={sedeId} />
          ) : (
            <Card className="border-ink/10 bg-card gap-0 border border-dashed py-0 ring-0">
              <CardContent className="flex flex-col items-start gap-3 px-5 py-6">
                <span className="bg-muted text-ink-soft grid size-11 place-items-center rounded-xl">
                  <CheckCircle2 className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <h2 className="font-display text-ink text-lg font-bold">
                    Aquí verás la confirmación
                  </h2>
                  <p className="text-ink-soft text-sm leading-relaxed">
                    Al registrar una entrada mostramos la placa, la hora en Colombia, el número de
                    tiquete y la tarifa congelada.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border-ink/10 bg-card gap-0 border py-0 ring-0">
            <CardContent className="space-y-2 px-5 py-4 text-sm">
              <p className="signage text-ink-soft">Turno actual</p>
              <p className="text-ink font-semibold">
                Abierto por {turno.turno.cajero_nombre} ·{" "}
                {formatDateTimeBogota(turno.turno.abierto_at)}
              </p>
              <p className="text-ink-soft text-xs">
                Base inicial:{" "}
                <span className="text-ink font-semibold">
                  {new Intl.NumberFormat("es-CO", {
                    style: "currency",
                    currency: "COP",
                    maximumFractionDigits: 0,
                  })
                    .format(turno.turno.base_efectivo_cop)
                    .replace(/\u00a0/g, "")}
                </span>{" "}
                · Tiquetes abiertos: {estado.tickets_abiertos.length}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
