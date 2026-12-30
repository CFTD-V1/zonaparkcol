import { formatDateTimeBogota } from "@/lib/dates";
import { formatCop } from "@/lib/money";
import type { TurnoRecibo } from "@/modules/caja/types";

function Dato({
  etiqueta,
  valor,
  destacado = false,
}: {
  etiqueta: string;
  valor: string;
  destacado?: boolean;
}) {
  return (
    <div className="border-ink/10 bg-background/70 rounded-xl border px-3.5 py-3">
      <dt className="text-ink-soft text-[0.68rem] font-semibold tracking-[0.08em] uppercase">
        {etiqueta}
      </dt>
      <dd
        className={
          destacado
            ? "font-display text-ink mt-1 text-xl font-extrabold tracking-[-0.02em] break-words tabular-nums"
            : "text-ink mt-1 text-sm font-semibold break-words"
        }
      >
        {valor}
      </dd>
    </div>
  );
}

/**
 * Resumen de un turno calculado por el servidor. Sirve para el turno abierto
 * (esperado en vivo) y para el último turno cerrado (totales inmutables).
 *
 * `ocultarMontos` oculta ventas y efectivo esperado para el arqueo a ciegas: el cajero cuenta
 * la caja sin conocer el valor que debería dar. Si el servidor ya omitió esos montos
 * (`montos_ocultos`), también se ocultan aunque la prop no lo pida.
 */
export function ResumenTurno({
  recibo,
  ocultarMontos = false,
}: {
  recibo: TurnoRecibo;
  ocultarMontos?: boolean;
}) {
  const { turno, resumen } = recibo;
  const abierto = turno.estado === "abierto";
  const { ventas, esperado } = resumen;

  return (
    <section aria-label="Resumen del turno" className="space-y-4">
      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Dato etiqueta="Abrió" valor={turno.cajero_nombre} />
        <Dato etiqueta="Apertura" valor={formatDateTimeBogota(turno.abierto_at)} />
        <Dato etiqueta="Base inicial" valor={formatCop(turno.base_efectivo_cop)} />
        <Dato
          etiqueta="Vehículos cobrados"
          valor={`${resumen.total_vehiculos} (${resumen.total_mensualidades} mensualidades)`}
        />
      </dl>

      {ocultarMontos || !ventas || !esperado ? (
        <p className="border-ink/10 text-ink-soft rounded-xl border border-dashed px-4 py-3 text-xs leading-relaxed">
          Las ventas y el efectivo esperado se muestran después de registrar el conteo de la caja
          (arqueo a ciegas).
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
          <div className="border-ink/10 rounded-xl border px-4 py-3">
            <h3 className="signage text-ink-soft">Ventas por método</h3>
            <dl className="divide-ink/10 mt-2 divide-y text-sm">
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-ink-soft">Efectivo</dt>
                <dd className="text-ink font-semibold tabular-nums">
                  {formatCop(ventas.efectivo)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-ink-soft">Transferencia</dt>
                <dd className="text-ink font-semibold tabular-nums">
                  {formatCop(ventas.transferencia)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-ink-soft">Otro medio</dt>
                <dd className="text-ink font-semibold tabular-nums">{formatCop(ventas.otro)}</dd>
              </div>
              <div className="border-ink/20 flex items-center justify-between gap-3 border-t-2 pt-2 pb-1">
                <dt className="text-ink font-bold">Total ventas</dt>
                <dd className="text-ink font-display text-base font-extrabold tabular-nums">
                  {formatCop(resumen.total_ventas_cop ?? ventas.total)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="border-signal-strong/60 bg-accent/50 rounded-xl border px-4 py-3">
            <h3 className="signage text-ink-soft">
              {abierto ? "Efectivo esperado en caja" : "Efectivo esperado al cierre"}
            </h3>
            <p className="font-display text-ink mt-2 text-3xl font-black tracking-[-0.03em] break-words tabular-nums">
              {formatCop(esperado.efectivo)}
            </p>
            <p className="text-ink-soft mt-1.5 text-xs leading-relaxed">
              Base {formatCop(turno.base_efectivo_cop)} + ventas en efectivo − devoluciones y
              ajustes.
            </p>
            {!abierto && turno.cerrado_at ? (
              <p className="text-ink-soft mt-2 text-xs">
                Cerrado por {turno.cerrado_por_nombre ?? turno.cajero_nombre} el{" "}
                {formatDateTimeBogota(turno.cerrado_at)}.
              </p>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
