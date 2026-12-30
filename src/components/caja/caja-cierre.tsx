"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Lock,
  Printer,
  ShieldAlert,
} from "lucide-react";

import { ComprobanteCierre } from "@/components/caja/comprobante-cierre";
import { ResumenTurno } from "@/components/caja/resumen-turno";
import { useSedeCaja } from "@/components/caja/sede-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTimeBogota } from "@/lib/dates";
import { formatCop, parseCopInput } from "@/lib/money";
import { cn } from "@/lib/utils";
import { cerrarTurnoAction, registrarConteoTurnoAction } from "@/modules/caja/actions";
import { METODOS_ARQUEO, formatearDiferencia } from "@/modules/caja/arqueo";
import { invocarCajaAction } from "@/modules/caja/hooks";
import { nuevoIdOperacion } from "@/modules/caja/ids";
import type { CajaErrorCode, TurnoRecibo } from "@/modules/caja/types";

type ErrorCierre = { code: CajaErrorCode; message: string };

export function CajaCierre() {
  const { sedeId, estado, refrescar } = useSedeCaja();
  const turno = estado.turno_abierto;
  const ultimoCerrado = estado.ultimo_turno_cerrado;
  const esAdmin = estado.es_admin;

  // Arqueo a ciegas: el servidor no envía ventas ni esperado al cajero hasta que fija su conteo
  // con registrar_conteo_turno; desde ese momento el conteo no se puede cambiar. El estado
  // "conteo registrado" viene del servidor, así que sobrevive a una recarga de la página.
  const [reciboConteo, setReciboConteo] = useState<TurnoRecibo | null>(null);
  const vista =
    turno && !turno.resumen.conteo_registrado_at && reciboConteo?.turno.id === turno.turno.id
      ? reciboConteo
      : turno;
  const conteoRegistrado = Boolean(vista?.resumen.conteo_registrado_at);
  const contadoServidor = conteoRegistrado ? (vista?.resumen.contado ?? null) : null;
  const esperado = conteoRegistrado ? (vista?.resumen.esperado ?? null) : null;
  const diferencias = conteoRegistrado ? (vista?.resumen.diferencias ?? null) : null;

  const [contadoEfectivo, setContadoEfectivo] = useState("");
  const [contadoTransferencia, setContadoTransferencia] = useState("");
  const [contadoOtro, setContadoOtro] = useState("");
  const [observacion, setObservacion] = useState("");
  const [autorizarAbiertos, setAutorizarAbiertos] = useState(false);
  const [motivoAutorizacion, setMotivoAutorizacion] = useState("");

  const [errorConteo, setErrorConteo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<ErrorCierre | null>(null);
  const [reciboCierre, setReciboCierre] = useState<TurnoRecibo | null>(null);

  const operacionRef = useRef<string | null>(null);
  const operacionConteoRef = useRef<string | null>(null);
  const pendingRef = useRef(false);

  const contadoEfectivoParseado = useMemo(() => parseCopInput(contadoEfectivo), [contadoEfectivo]);
  const contadoTransferenciaParseado = useMemo(
    () => parseCopInput(contadoTransferencia),
    [contadoTransferencia],
  );
  const contadoOtroParseado = useMemo(() => parseCopInput(contadoOtro), [contadoOtro]);

  const valorCampo = (metodo: "efectivo" | "transferencia" | "otro", local: string) =>
    contadoServidor ? String(contadoServidor[metodo]) : local;

  const hayDiferencias =
    diferencias !== null &&
    (diferencias.efectivo !== 0 || diferencias.transferencia !== 0 || diferencias.otro !== 0);

  const ticketsAbiertos = turno?.resumen.tickets_abiertos ?? [];
  const tieneAbiertos = ticketsAbiertos.length > 0;

  async function registrarConteo() {
    if (!turno) {
      return;
    }
    if (!contadoEfectivoParseado.ok) {
      setErrorConteo(`Efectivo: ${contadoEfectivoParseado.error}`);
      return;
    }
    if (!contadoTransferenciaParseado.ok) {
      setErrorConteo(`Transferencia: ${contadoTransferenciaParseado.error} Si no hubo, escribe 0.`);
      return;
    }
    if (!contadoOtroParseado.ok) {
      setErrorConteo(`Otro medio: ${contadoOtroParseado.error} Si no hubo, escribe 0.`);
      return;
    }

    // Mismo id en cada reintento: si la red falla después de guardar, no se registra dos veces.
    const clientOperationId = operacionConteoRef.current ?? nuevoIdOperacion();
    operacionConteoRef.current = clientOperationId;

    pendingRef.current = true;
    setPending(true);
    setErrorConteo(null);
    setErrorGeneral(null);

    const resultado = await invocarCajaAction(() =>
      registrarConteoTurnoAction({
        turnoId: turno.turno.id,
        contadoEfectivoCop: contadoEfectivoParseado.value,
        contadoTransferenciaCop: contadoTransferenciaParseado.value,
        contadoOtroCop: contadoOtroParseado.value,
        clientOperationId,
      }),
    );

    pendingRef.current = false;
    setPending(false);

    if (!resultado.ok) {
      setErrorGeneral({ code: resultado.code, message: resultado.message });
      if (["ZP008", "ZP014", "ZP019"].includes(resultado.code)) {
        operacionConteoRef.current = null;
      }
      if (["ZP001", "ZP021", "ZP023"].includes(resultado.code)) {
        void refrescar();
      }
      return;
    }

    setReciboConteo(resultado.data);
    void refrescar();
  }

  const confirmarCierre = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pendingRef.current || !turno) {
      return;
    }

    if (!conteoRegistrado || !contadoServidor) {
      await registrarConteo();
      return;
    }

    if (hayDiferencias && observacion.trim().length === 0) {
      setErrorGeneral({
        code: "ZP009",
        message: "Debes escribir una observación justificando la diferencia en el arqueo.",
      });
      return;
    }

    if (tieneAbiertos && (!autorizarAbiertos || motivoAutorizacion.trim().length < 3)) {
      setErrorGeneral({
        code: "ZP010",
        message:
          "Hay vehículos con ticket abierto. Un administrador debe autorizar el cierre y escribir el motivo.",
      });
      return;
    }

    const clientOperationId = operacionRef.current ?? nuevoIdOperacion();
    operacionRef.current = clientOperationId;

    pendingRef.current = true;
    setPending(true);
    setErrorGeneral(null);
    setErrorConteo(null);

    const resultado = await invocarCajaAction(() =>
      cerrarTurnoAction({
        turnoId: turno.turno.id,
        contadoEfectivoCop: contadoServidor.efectivo,
        contadoTransferenciaCop: contadoServidor.transferencia,
        contadoOtroCop: contadoServidor.otro,
        observacion: observacion.trim() || null,
        autorizarTicketsAbiertos: autorizarAbiertos,
        motivoAutorizacion: motivoAutorizacion.trim() || null,
        clientOperationId,
      }),
    );

    pendingRef.current = false;
    setPending(false);

    if (!resultado.ok) {
      setErrorGeneral({ code: resultado.code, message: resultado.message });
      if (resultado.code === "ZP008" || resultado.code === "ZP014" || resultado.code === "ZP019") {
        operacionRef.current = null;
      }
      if (["ZP001", "ZP007", "ZP008", "ZP010", "ZP023"].includes(resultado.code)) {
        void refrescar();
      }
      return;
    }

    operacionRef.current = null;
    setReciboCierre(resultado.data);
    await refrescar();
  };

  if (reciboCierre) {
    return (
      <div className="space-y-5">
        <div
          data-print-hide
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <div className="text-paid flex items-center gap-2">
              <CheckCircle2 className="size-5" aria-hidden="true" />
              <p className="signage">Turno cerrado</p>
            </div>
            <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
              Comprobante de cierre inmutable
            </h1>
            <p className="text-ink-soft text-sm">
              El turno quedó cerrado con sus totales y arqueo registrados. Ya puedes abrir un nuevo
              turno.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              onClick={() => window.print()}
              className="bg-signal text-ink hover:bg-signal-strong min-h-12 rounded-xl px-4 font-bold"
            >
              <Printer className="size-4" aria-hidden="true" />
              Imprimir comprobante
            </Button>
            <Button
              asChild
              className="bg-ink text-paper hover:bg-ink/90 min-h-12 rounded-xl px-4 font-bold"
            >
              <Link href={`/app/sedes/${sedeId}/turno`}>
                <Clock3 className="size-4" aria-hidden="true" />
                Abrir nuevo turno
              </Link>
            </Button>
          </div>
        </div>

        <ComprobanteCierre recibo={reciboCierre} />
      </div>
    );
  }

  if (!turno) {
    return (
      <div className="space-y-5">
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
                Para realizar un cierre de turno y arqueo primero abre la caja desde la pestaña de
                turno.
              </p>
            </div>
            <Button asChild className="bg-ink text-paper hover:bg-ink/90 min-h-12 rounded-xl px-5">
              <Link href={`/app/sedes/${sedeId}/turno`}>
                Ir a abrir turno
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        {ultimoCerrado ? (
          <Card className="border-ink/10 bg-card gap-0 border py-0 ring-0">
            <CardHeader className="px-5 pt-5 pb-3">
              <p className="signage text-ink-soft">Último turno cerrado</p>
              <CardTitle className="font-display text-ink text-xl font-extrabold">
                {ultimoCerrado.turno.cerrado_at
                  ? formatDateTimeBogota(ultimoCerrado.turno.cerrado_at)
                  : "Turno cerrado"}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <ComprobanteCierre recibo={ultimoCerrado} />
            </CardContent>
          </Card>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Card className="border-ink/10 bg-card gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
        <CardHeader className="px-5 pt-5 pb-3 sm:px-6">
          <p className="signage text-muted-foreground">Caseta · Cierre</p>
          <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
            Cierre de turno y arqueo
          </h1>
          <CardDescription className="text-ink-soft">
            Primero cuenta el dinero real de la caja sin ver el esperado. Al registrar el conteo
            verás las diferencias; al cerrar, los totales quedan inmutables.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 px-5 pb-5 sm:px-6 sm:pb-6">
          <ResumenTurno recibo={turno} ocultarMontos={!conteoRegistrado} />

          {tieneAbiertos ? (
            <Alert className="border-destructive/40 bg-destructive/5 text-ink">
              <ShieldAlert className="text-destructive" aria-hidden="true" />
              <AlertTitle className="text-destructive font-semibold">
                Hay {ticketsAbiertos.length} vehículo(s) con tiquete abierto
              </AlertTitle>
              <AlertDescription className="text-ink-soft space-y-3">
                <p>
                  No se puede cerrar el turno mientras queden vehículos estacionados, salvo que un
                  administrador autorice el cierre con motivo.
                </p>
                <ul className="divide-ink/10 max-h-40 divide-y overflow-y-auto rounded-xl border bg-white/60 px-3 py-2 text-xs">
                  {ticketsAbiertos.map((t) => (
                    <li
                      key={t.ticket_id}
                      className="flex items-center justify-between gap-2 py-1.5"
                    >
                      <span className="text-ink font-mono font-bold tracking-[0.08em]">
                        {t.placa}
                      </span>
                      <span className="text-ink-soft">
                        {t.tipo_vehiculo.nombre} · entró {formatDateTimeBogota(t.entrada_at)}
                      </span>
                    </li>
                  ))}
                </ul>

                {esAdmin ? (
                  <div className="space-y-3 pt-2">
                    <label className="text-ink flex cursor-pointer items-center gap-2 text-sm font-semibold">
                      <input
                        type="checkbox"
                        checked={autorizarAbiertos}
                        onChange={(e) => setAutorizarAbiertos(e.target.checked)}
                        className="accent-ink size-4"
                      />
                      Autorizar cierre de turno con tickets abiertos
                    </label>
                    {autorizarAbiertos ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="motivo-autorizacion" className="text-xs">
                          Motivo de la autorización (mínimo 3 caracteres)
                        </Label>
                        <Textarea
                          id="motivo-autorizacion"
                          value={motivoAutorizacion}
                          onChange={(e) => setMotivoAutorizacion(e.target.value)}
                          rows={2}
                          maxLength={300}
                          placeholder="Ej. Cambio de turno acordado con la administración; los tiquetes continúan abiertos en el nuevo turno."
                          className="bg-white"
                        />
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-destructive text-xs font-medium">
                    Tu usuario es cajero; pídele a un administrador que autorice el cierre con
                    tickets abiertos.
                  </p>
                )}
              </AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={confirmarCierre} className="space-y-6" noValidate>
            <div className="border-ink/10 rounded-2xl border p-4 sm:p-5">
              <h3 className="font-display text-ink text-sm font-bold tracking-[0.08em] uppercase">
                Conteo físico en caja
              </h3>
              <p className="text-ink-soft mt-1 text-xs leading-relaxed">
                {conteoRegistrado
                  ? "Conteo registrado y fijo: ya no se puede cambiar. Si hay diferencia respecto al esperado, escribe una observación antes de cerrar."
                  : "Ingresa cuánto contaste por cada método (0 si no hubo). El esperado se muestra después de registrar el conteo."}
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="contado-efectivo" className="text-ink text-xs font-semibold">
                    Efectivo contado (COP)
                  </Label>
                  <Input
                    id="contado-efectivo"
                    readOnly={conteoRegistrado}
                    aria-readonly={conteoRegistrado}
                    value={valorCampo("efectivo", contadoEfectivo)}
                    onChange={(e) => {
                      setContadoEfectivo(e.target.value);
                      setErrorConteo(null);
                      setErrorGeneral(null);
                    }}
                    inputMode="numeric"
                    autoComplete="off"
                    className="border-ink/20 focus-visible:border-ink h-12 rounded-xl bg-white font-mono text-xl font-bold tabular-nums"
                  />
                  {esperado ? (
                    <p className="text-ink-soft text-[0.7rem]">
                      Esperado: {formatCop(esperado.efectivo)}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contado-transferencia" className="text-ink text-xs font-semibold">
                    Transferencia contada (COP)
                  </Label>
                  <Input
                    id="contado-transferencia"
                    readOnly={conteoRegistrado}
                    aria-readonly={conteoRegistrado}
                    value={valorCampo("transferencia", contadoTransferencia)}
                    onChange={(e) => {
                      setContadoTransferencia(e.target.value);
                      setErrorConteo(null);
                      setErrorGeneral(null);
                    }}
                    inputMode="numeric"
                    autoComplete="off"
                    className="border-ink/20 focus-visible:border-ink h-12 rounded-xl bg-white font-mono text-xl font-bold tabular-nums"
                  />
                  {esperado ? (
                    <p className="text-ink-soft text-[0.7rem]">
                      Esperado: {formatCop(esperado.transferencia)}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contado-otro" className="text-ink text-xs font-semibold">
                    Otro medio contado (COP)
                  </Label>
                  <Input
                    id="contado-otro"
                    readOnly={conteoRegistrado}
                    aria-readonly={conteoRegistrado}
                    value={valorCampo("otro", contadoOtro)}
                    onChange={(e) => {
                      setContadoOtro(e.target.value);
                      setErrorConteo(null);
                      setErrorGeneral(null);
                    }}
                    inputMode="numeric"
                    autoComplete="off"
                    className="border-ink/20 focus-visible:border-ink h-12 rounded-xl bg-white font-mono text-xl font-bold tabular-nums"
                  />
                  {esperado ? (
                    <p className="text-ink-soft text-[0.7rem]">
                      Esperado: {formatCop(esperado.otro)}
                    </p>
                  ) : null}
                </div>
              </div>

              {errorConteo ? (
                <p role="alert" className="text-destructive mt-3 text-sm font-medium">
                  {errorConteo}
                </p>
              ) : null}

              {diferencias ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="border-ink/10 bg-background/60 mt-4 rounded-xl border p-3.5"
                >
                  <p className="signage text-ink-soft">Diferencias (contado − esperado)</p>
                  <ul className="mt-2 grid gap-2 text-xs sm:grid-cols-3">
                    {METODOS_ARQUEO.map((metodo) => {
                      const dif = diferencias[metodo];
                      return (
                        <li key={metodo} className="flex flex-col gap-0.5">
                          <span className="text-ink-soft font-medium capitalize">{metodo}</span>
                          <span
                            className={cn(
                              "font-semibold tabular-nums",
                              dif === 0
                                ? "text-ink"
                                : dif > 0
                                  ? "text-paid font-bold"
                                  : "text-destructive font-bold",
                            )}
                          >
                            {formatearDiferencia(dif)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="observacion" className="text-ink text-sm font-semibold">
                Observación del cierre{" "}
                {hayDiferencias ? (
                  <span className="text-destructive font-bold">(obligatoria por diferencia)</span>
                ) : (
                  <span className="text-ink-soft font-normal">(opcional)</span>
                )}
              </Label>
              <Textarea
                id="observacion"
                value={observacion}
                onChange={(e) => {
                  setObservacion(e.target.value.slice(0, 600));
                  setErrorGeneral(null);
                }}
                rows={3}
                maxLength={600}
                placeholder={
                  hayDiferencias
                    ? "Explica detalladamente por qué hay sobrante o faltante en caja..."
                    : "Ej. Turno cerrado sin novedad, caja cuadrada perfectamente."
                }
                className="border-ink/20 focus-visible:border-ink min-h-20 rounded-xl bg-white"
              />
              <p className="text-ink-soft text-xs">
                Máximo 600 caracteres. Queda grabado en el comprobante inmutable del turno.
              </p>
            </div>

            {errorGeneral ? (
              <Alert variant="destructive" className="border-destructive/35 bg-destructive/5">
                <AlertTriangle aria-hidden="true" />
                <AlertTitle>
                  {conteoRegistrado
                    ? "No se pudo cerrar el turno"
                    : "No se pudo registrar el conteo"}
                </AlertTitle>
                <AlertDescription className="text-ink-soft">
                  {errorGeneral.message}
                </AlertDescription>
              </Alert>
            ) : null}

            <Button
              type="submit"
              disabled={
                pending || (conteoRegistrado && tieneAbiertos && (!autorizarAbiertos || !esAdmin))
              }
              className="bg-signal text-ink hover:bg-signal-strong font-display h-auto min-h-14 w-full rounded-xl px-5 py-3 text-base leading-tight font-extrabold whitespace-normal disabled:opacity-60"
            >
              {pending ? (
                <>
                  <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                  {conteoRegistrado ? "Cerrando turno…" : "Registrando conteo…"}
                </>
              ) : conteoRegistrado ? (
                <>
                  <Lock className="size-5" aria-hidden="true" />
                  Cerrar turno de forma inmutable
                </>
              ) : (
                <>
                  <Calculator className="size-5" aria-hidden="true" />
                  Registrar conteo y ver diferencias
                </>
              )}
            </Button>
            <p className="text-ink-soft text-center text-xs leading-relaxed">
              Una vez cerrado el turno, sus totales y arqueo no se pueden modificar ni borrar.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
