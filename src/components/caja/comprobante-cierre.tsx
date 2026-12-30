import { BrandMark } from "@/components/brand";
import { formatDateTimeBogota } from "@/lib/dates";
import { formatCop } from "@/lib/money";
import { formatearDiferencia, type MetodoArqueo } from "@/modules/caja/arqueo";
import type { TurnoRecibo } from "@/modules/caja/types";

const METODOS: readonly MetodoArqueo[] = ["efectivo", "transferencia", "otro"];

const ETIQUETAS_CORTAS: Record<MetodoArqueo, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  otro: "Otro medio",
};

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="border-ink/10 rounded-xl border bg-white/60 px-3 py-2">
      <dt className="text-ink-soft text-[0.68rem] font-semibold tracking-[0.08em] uppercase">
        {etiqueta}
      </dt>
      <dd className="text-ink mt-0.5 text-sm font-semibold break-words">{valor}</dd>
    </div>
  );
}

const SIN_MONTOS = { efectivo: 0, transferencia: 0, otro: 0, total: 0 };

export function ComprobanteCierre({ recibo }: { recibo: TurnoRecibo }) {
  const { turno, sede } = recibo;
  // Un turno cerrado siempre trae sus montos; los ceros solo protegen el tipo.
  const resumen = {
    ...recibo.resumen,
    ventas: recibo.resumen.ventas ?? SIN_MONTOS,
    esperado: recibo.resumen.esperado ?? SIN_MONTOS,
    total_ventas_cop: recibo.resumen.total_ventas_cop ?? 0,
  };
  const contado = resumen.contado;
  const diferencias = resumen.diferencias;

  const totalEsperado =
    resumen.esperado.efectivo + resumen.esperado.transferencia + resumen.esperado.otro;
  const totalContado = contado ? contado.efectivo + contado.transferencia + contado.otro : null;
  const totalDiferencia = diferencias
    ? diferencias.efectivo + diferencias.transferencia + diferencias.otro
    : null;

  return (
    <article
      data-print-area
      data-formato="80"
      aria-label="Comprobante de cierre de turno"
      className="ticket-print text-ink border-ink/15 mx-auto w-full max-w-2xl rounded-2xl border bg-[#fffdf7] p-5 shadow-[0_20px_45px_-30px_rgba(22,26,38,0.55)] sm:p-7"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <BrandMark className="size-9" />
          <div className="leading-tight">
            <p className="font-display text-lg font-extrabold tracking-[-0.02em]">ZonaParkCol</p>
            <p className="text-ink-soft text-xs">{sede.name}</p>
            <p className="text-ink-soft text-[0.7rem]">
              {sede.address}, {sede.city} ({sede.department})
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="signage text-ink-soft">Comprobante de cierre</p>
          <p className="font-display text-ink text-xl font-extrabold tracking-[-0.02em]">
            Turno cerrado
          </p>
          <p className="text-ink-soft font-mono text-[0.7rem]">
            #{turno.id.slice(0, 8).toUpperCase()}
          </p>
        </div>
      </header>

      <div className="border-ink/25 my-4 border-t border-dashed" />

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Dato etiqueta="Abrió" valor={turno.cajero_nombre} />
        <Dato etiqueta="Apertura" valor={formatDateTimeBogota(turno.abierto_at)} />
        <Dato etiqueta="Cerró" valor={turno.cerrado_por_nombre ?? turno.cajero_nombre} />
        <Dato
          etiqueta="Cierre"
          valor={turno.cerrado_at ? formatDateTimeBogota(turno.cerrado_at) : "Sin registrar"}
        />
      </dl>

      <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Dato etiqueta="Base inicial" valor={formatCop(turno.base_efectivo_cop)} />
        <Dato etiqueta="Vehículos cobrados" valor={String(resumen.total_vehiculos)} />
        <Dato etiqueta="Mensualidades" valor={String(resumen.total_mensualidades)} />
        <Dato etiqueta="Total ventas" valor={formatCop(resumen.total_ventas_cop)} />
      </dl>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <section aria-labelledby="cierre-ventas">
          <h3
            id="cierre-ventas"
            className="font-display text-ink text-xs font-bold tracking-[0.1em] uppercase"
          >
            Ventas por método
          </h3>
          <table className="mt-2 w-full text-xs">
            <caption className="sr-only">Ventas registradas en el turno por método de pago</caption>
            <tbody className="divide-ink/10 divide-y">
              {METODOS.map((metodo) => (
                <tr key={metodo}>
                  <th scope="row" className="text-ink-soft py-1.5 text-left font-normal">
                    {ETIQUETAS_CORTAS[metodo]}
                  </th>
                  <td className="text-ink py-1.5 text-right font-semibold tabular-nums">
                    {formatCop(resumen.ventas[metodo])}
                  </td>
                </tr>
              ))}
              <tr className="border-ink/25 border-t">
                <th scope="row" className="text-ink py-2 text-left font-bold">
                  Total ventas
                </th>
                <td className="text-ink py-2 text-right font-bold tabular-nums">
                  {formatCop(resumen.ventas.total)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <section aria-labelledby="cierre-arqueo">
          <h3
            id="cierre-arqueo"
            className="font-display text-ink text-xs font-bold tracking-[0.1em] uppercase"
          >
            Arqueo de caja
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-[0.68rem] sm:text-xs">
              <caption className="sr-only">
                Comparación entre valores esperados y contados por método
              </caption>
              <thead>
                <tr className="text-ink-soft text-left">
                  <th scope="col" className="pb-1 font-semibold">
                    Método
                  </th>
                  <th scope="col" className="pb-1 text-right font-semibold">
                    Esperado
                  </th>
                  <th scope="col" className="pb-1 text-right font-semibold">
                    Contado
                  </th>
                  <th scope="col" className="pb-1 text-right font-semibold">
                    Diferencia
                  </th>
                </tr>
              </thead>
              <tbody className="divide-ink/10 divide-y">
                {METODOS.map((metodo) => (
                  <tr key={metodo}>
                    <th scope="row" className="text-ink-soft py-1.5 text-left font-normal">
                      {ETIQUETAS_CORTAS[metodo]}
                    </th>
                    <td className="text-ink py-1.5 text-right tabular-nums">
                      {formatCop(resumen.esperado[metodo])}
                    </td>
                    <td className="text-ink py-1.5 text-right tabular-nums">
                      {contado ? formatCop(contado[metodo]) : "—"}
                    </td>
                    <td className="text-ink py-1.5 text-right font-semibold break-words tabular-nums">
                      {diferencias ? formatearDiferencia(diferencias[metodo]) : "—"}
                    </td>
                  </tr>
                ))}
                <tr className="border-ink/25 border-t">
                  <th scope="row" className="text-ink py-2 text-left font-bold">
                    Total
                  </th>
                  <td className="text-ink py-2 text-right font-bold tabular-nums">
                    {formatCop(totalEsperado)}
                  </td>
                  <td className="text-ink py-2 text-right font-bold tabular-nums">
                    {totalContado !== null ? formatCop(totalContado) : "—"}
                  </td>
                  <td className="text-ink py-2 text-right font-bold break-words tabular-nums">
                    {totalDiferencia !== null ? formatearDiferencia(totalDiferencia) : "—"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="border-ink/15 mt-5 space-y-2 rounded-xl border bg-white/60 px-3 py-3 text-xs leading-relaxed">
        <p>
          <span className="text-ink font-semibold">Efectivo esperado en caja:</span>{" "}
          {formatCop(resumen.esperado.efectivo)}
        </p>
        {turno.observacion ? (
          <p>
            <span className="text-ink font-semibold">Observación:</span> {turno.observacion}
          </p>
        ) : (
          <p className="text-ink-soft">Sin observaciones del cierre.</p>
        )}
        {turno.autorizo_tickets_abiertos ? (
          <p className="text-destructive">
            <span className="font-semibold">Cierre autorizado con tickets abiertos:</span>{" "}
            {turno.motivo_autorizacion}
          </p>
        ) : null}
      </div>

      <footer className="border-ink/25 mt-5 border-t border-dashed pt-3 text-center">
        <p className="text-ink text-[0.7rem] font-semibold">
          Cierre inmutable: los totales de este turno no se pueden modificar.
        </p>
        <p className="text-ink-soft mt-1 text-[0.68rem]">
          Cualquier corrección se registra como un ajuste auditado en un turno nuevo.
        </p>
      </footer>
    </article>
  );
}
