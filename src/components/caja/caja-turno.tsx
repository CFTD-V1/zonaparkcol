"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Wallet,
} from "lucide-react";

import { ResumenTurno } from "@/components/caja/resumen-turno";
import { useSedeCaja } from "@/components/caja/sede-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTimeBogota } from "@/lib/dates";
import { formatCop, parseCopInput } from "@/lib/money";
import { abrirTurnoAction } from "@/modules/caja/actions";
import { invocarCajaAction } from "@/modules/caja/hooks";
import { nuevoIdOperacion } from "@/modules/caja/ids";
import type { CajaErrorCode } from "@/modules/caja/types";

const MONTOS_RAPIDOS = [0, 50_000, 80_000, 100_000] as const;

type ErrorApertura = { code: CajaErrorCode; message: string };

function destinoTrasAbrir(sedeId: string, volver?: string, placa?: string): string {
  if (volver === "salida" && placa) {
    return `/app/sedes/${sedeId}/salida?placa=${encodeURIComponent(placa)}`;
  }

  return `/app/sedes/${sedeId}/caja`;
}

export function CajaTurno({ volver, placa }: { volver?: "salida"; placa?: string }) {
  const router = useRouter();
  const { sedeId, estado, refrescar } = useSedeCaja();
  const turnoAbierto = estado.turno_abierto;
  const ultimoCerrado = estado.ultimo_turno_cerrado;

  const [base, setBase] = useState("");
  const [errorBase, setErrorBase] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<ErrorApertura | null>(null);
  const [pending, setPending] = useState(false);
  const operacionRef = useRef<string | null>(null);
  const pendingRef = useRef(false);
  const baseRef = useRef<HTMLInputElement>(null);

  // El error se gestiona al abrir/cerrar turno a través de las handlers de acción;
  // no es necesario limpiarlo en un useEffect para evitar la regla de setState en effect.
  const cambiarBase = (valor: string) => {
    setBase(valor);
    setErrorBase(null);
    setErrorGeneral(null);
    operacionRef.current = null;
  };

  const enviar = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pendingRef.current) {
      return;
    }

    const monto = parseCopInput(base);
    if (!monto.ok) {
      setErrorBase(monto.error);
      baseRef.current?.focus();
      return;
    }

    const clientOperationId = operacionRef.current ?? nuevoIdOperacion();
    operacionRef.current = clientOperationId;

    pendingRef.current = true;
    setPending(true);
    setErrorGeneral(null);
    setErrorBase(null);

    const resultado = await invocarCajaAction(() =>
      abrirTurnoAction({
        sedeId,
        baseEfectivoCop: monto.value,
        clientOperationId,
      }),
    );

    pendingRef.current = false;
    setPending(false);

    if (!resultado.ok) {
      setErrorGeneral({ code: resultado.code, message: resultado.message });
      if (resultado.code === "ZP008" || resultado.code === "ZP014") {
        operacionRef.current = null;
      }
      if (resultado.code === "ZP006" || resultado.code === "ZP008") {
        await refrescar();
      }
      return;
    }

    operacionRef.current = null;
    setBase("");
    await refrescar();
    router.replace(destinoTrasAbrir(sedeId, volver, placa));
    router.refresh();
  };

  if (turnoAbierto) {
    const turno = turnoAbierto.turno;

    return (
      <div className="space-y-5">
        <Card className="border-paid/35 bg-card gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
          <CardHeader className="px-5 pt-5 pb-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="border-paid/35 bg-paid-soft text-paid inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold">
                <span aria-hidden="true" className="bg-paid size-2 rounded-full" />
                Turno abierto
              </span>
              <span className="text-ink-soft text-xs">
                Desde {formatDateTimeBogota(turno.abierto_at)}
              </span>
            </div>
            <h1 className="font-display text-ink mt-1 text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
              Ya hay un turno abierto en esta sede
            </h1>
            <CardDescription className="text-ink-soft">
              {turno.cajero_nombre} abrió la caja con una base de{" "}
              {formatCop(turno.base_efectivo_cop)}. Solo puede existir un turno abierto por sede;
              para abrir otro, primero hay que cerrar este.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 px-5 pb-5 sm:px-6 sm:pb-6">
            <ResumenTurno recibo={turnoAbierto} ocultarMontos={!estado.es_admin} />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                asChild
                className="bg-ink text-paper hover:bg-ink/90 min-h-12 rounded-xl px-5"
              >
                <Link href={`/app/sedes/${sedeId}/caja`}>
                  Ir a la caja
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="border-ink/15 min-h-12 rounded-xl px-5">
                <Link href={`/app/sedes/${sedeId}/cierre`}>
                  <Calculator className="size-4" aria-hidden="true" />
                  Cerrar turno y arquear
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
        <Card className="border-ink/10 bg-card gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
          <CardHeader className="px-5 pt-5 pb-3 sm:px-6">
            <p className="signage text-muted-foreground">Caseta · Turno</p>
            <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
              Abrir turno
            </h1>
            <CardDescription className="text-ink-soft">
              Todo cobro queda asociado a un turno y a tu usuario. Escribe la base de efectivo con
              la que empieza la caja hoy.
            </CardDescription>
          </CardHeader>

          <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
            <form onSubmit={enviar} className="space-y-5" noValidate>
              {volver === "salida" && placa ? (
                <div className="border-signal-strong/60 bg-accent/60 text-ink rounded-xl border px-3.5 py-2.5 text-sm">
                  Al abrir el turno volverás al cobro de la placa{" "}
                  <span className="font-mono font-bold tracking-[0.08em]">{placa}</span>.
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="base-efectivo" className="text-ink text-sm font-semibold">
                  Base de efectivo inicial (COP)
                </Label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="text-ink-soft pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-mono text-xl font-bold"
                  >
                    $
                  </span>
                  <Input
                    ref={baseRef}
                    id="base-efectivo"
                    name="base-efectivo"
                    value={base}
                    onChange={(event) => cambiarBase(event.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    autoFocus
                    placeholder="0"
                    aria-invalid={Boolean(errorBase)}
                    aria-describedby={errorBase ? "base-error" : "base-ayuda"}
                    className="border-ink/20 focus-visible:border-ink placeholder:text-ink/20 h-16 rounded-xl bg-white pr-4 pl-9 font-mono text-3xl font-black tracking-[0.04em] tabular-nums"
                  />
                </div>
                {errorBase ? (
                  <p id="base-error" role="alert" className="text-destructive text-sm font-medium">
                    {errorBase}
                  </p>
                ) : (
                  <p id="base-ayuda" className="text-ink-soft text-xs">
                    Cuenta el efectivo que ya está en la caja antes de recibir el primer vehículo.
                    Puede ser $0. No incluyas dinero de mensualidades ni de otros medios.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-ink-soft text-xs font-semibold tracking-[0.06em] uppercase">
                  Atajos
                </p>
                <div className="flex flex-wrap gap-2">
                  {MONTOS_RAPIDOS.map((monto) => (
                    <button
                      key={monto}
                      type="button"
                      onClick={() => cambiarBase(String(monto))}
                      className="border-ink/15 bg-card text-ink hover:border-ink/35 hover:bg-muted/50 focus-visible:outline-ring inline-flex min-h-11 items-center rounded-xl border px-3.5 font-mono text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      {formatCop(monto)}
                    </button>
                  ))}
                </div>
              </div>

              {errorGeneral ? (
                <Alert variant="destructive" className="border-destructive/35 bg-destructive/5">
                  <AlertTriangle aria-hidden="true" />
                  <AlertTitle>No se pudo abrir el turno</AlertTitle>
                  <AlertDescription className="text-ink-soft space-y-2.5">
                    <p>{errorGeneral.message}</p>
                    {errorGeneral.code === "ZP006" ? (
                      <Button
                        asChild
                        size="sm"
                        className="bg-ink text-paper hover:bg-ink/90 min-h-11 rounded-lg px-3"
                      >
                        <Link href={`/app/sedes/${sedeId}/caja`}>
                          Ir a la caja del turno abierto
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                      </Button>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : null}

              <Button
                type="submit"
                disabled={pending}
                className="bg-signal text-ink hover:bg-signal-strong font-display min-h-14 w-full rounded-xl px-5 text-base font-extrabold disabled:opacity-60"
              >
                {pending ? (
                  <>
                    <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                    Abriendo turno…
                  </>
                ) : (
                  <>
                    <Wallet className="size-5" aria-hidden="true" />
                    Abrir turno
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-5">
          {ultimoCerrado ? (
            <Card className="border-ink/10 bg-card gap-0 border py-0 ring-0">
              <CardHeader className="px-5 pt-5 pb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="text-paid size-4" aria-hidden="true" />
                  <p className="signage text-ink-soft">Último turno cerrado</p>
                </div>
                <CardTitle className="font-display text-ink text-xl font-extrabold tracking-[-0.02em]">
                  {ultimoCerrado.turno.cerrado_at
                    ? formatDateTimeBogota(ultimoCerrado.turno.cerrado_at)
                    : "Turno cerrado"}
                </CardTitle>
                <CardDescription className="text-ink-soft">
                  Cerrado por{" "}
                  {ultimoCerrado.turno.cerrado_por_nombre ?? ultimoCerrado.turno.cajero_nombre} ·
                  Base {formatCop(ultimoCerrado.turno.base_efectivo_cop)} ·{" "}
                  {ultimoCerrado.resumen.total_vehiculos} vehículos cobrados
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 px-5 pb-5">
                <dl className="grid grid-cols-2 gap-2.5 text-sm">
                  <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-2.5">
                    <dt className="text-ink-soft text-xs">Total ventas</dt>
                    <dd className="text-ink mt-0.5 font-semibold tabular-nums">
                      {formatCop(ultimoCerrado.resumen.total_ventas_cop ?? 0)}
                    </dd>
                  </div>
                  <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-2.5">
                    <dt className="text-ink-soft text-xs">Efectivo contado</dt>
                    <dd className="text-ink mt-0.5 font-semibold tabular-nums">
                      {ultimoCerrado.resumen.contado
                        ? formatCop(ultimoCerrado.resumen.contado.efectivo)
                        : "—"}
                    </dd>
                  </div>
                </dl>
                <p className="text-ink-soft text-xs leading-relaxed">
                  Los turnos cerrados son inmutables: sus totales no se editan ni se borran.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-ink/10 bg-card gap-0 border border-dashed py-0 ring-0">
              <CardContent className="flex flex-col items-start gap-3 px-5 py-6">
                <span className="bg-muted text-ink-soft grid size-11 place-items-center rounded-xl">
                  <Clock3 className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <h2 className="font-display text-ink text-lg font-bold">
                    Aún no hay turnos cerrados
                  </h2>
                  <p className="text-ink-soft text-sm leading-relaxed">
                    Cuando cierres tu primer turno, aquí verás el resumen del arqueo y podrás
                    consultar el comprobante desde la pantalla de cierre.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border-ink/10 bg-card gap-0 border py-0 ring-0">
            <CardContent className="space-y-2 px-5 py-4 text-sm">
              <p className="signage text-ink-soft">Cómo funciona</p>
              <ol className="text-ink-soft list-decimal space-y-1.5 pl-4 text-xs leading-relaxed">
                <li>Cuenta el efectivo inicial y regístralo como base del turno.</li>
                <li>Registra las entradas de vehículos desde la pestaña Entrada.</li>
                <li>Cobra las salidas y entrega el tiquete digital.</li>
                <li>Al terminar, cuenta la caja y cierra el turno con su arqueo.</li>
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
