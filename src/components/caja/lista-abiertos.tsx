import Link from "next/link";
import { ArrowRight, CarFront } from "lucide-react";

import { formatHoraBogota } from "@/lib/dates";
import { formatearDuracion } from "@/modules/caja/tarifas";
import type { TicketAbierto } from "@/modules/caja/types";

function duracionAproximada(entradaAt: string, ahora: string): string {
  const inicio = new Date(entradaAt).getTime();
  const fin = new Date(ahora).getTime();

  if (Number.isNaN(inicio) || Number.isNaN(fin) || fin < inicio) {
    return "0 min";
  }

  return formatearDuracion(Math.ceil((fin - inicio) / 60_000));
}

export function ListaAbiertos({
  sedeId,
  tickets,
  servidorAt,
  vacio = "No hay vehículos estacionados en esta sede.",
}: {
  sedeId: string;
  tickets: TicketAbierto[];
  servidorAt?: string;
  vacio?: string;
}) {
  if (tickets.length === 0) {
    return (
      <div className="border-ink/15 bg-muted/30 flex items-center gap-3 rounded-xl border border-dashed px-4 py-4">
        <CarFront className="text-ink-soft size-5 shrink-0" aria-hidden="true" />
        <p className="text-ink-soft text-sm">{vacio}</p>
      </div>
    );
  }

  return (
    <ul className="divide-ink/10 divide-y">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <Link
            href={`/app/sedes/${sedeId}/salida?placa=${encodeURIComponent(ticket.placa)}`}
            aria-label={`Cobrar salida de la placa ${ticket.placa}`}
            className="group hover:bg-muted/40 focus-visible:outline-ring flex min-h-14 items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="min-w-0 space-y-0.5">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-ink font-mono text-base font-bold tracking-[0.08em]">
                  {ticket.placa}
                </span>
                <span className="text-muted-foreground text-xs">Tiquete #{ticket.numero}</span>
              </span>
              <span className="text-ink-soft block text-xs">
                {ticket.tipo_vehiculo.nombre} · entró {formatHoraBogota(ticket.entrada_at)}
                {servidorAt ? ` · ${duracionAproximada(ticket.entrada_at, servidorAt)}` : null}
              </span>
            </span>
            <span className="text-ink inline-flex shrink-0 items-center gap-1 text-sm font-semibold">
              Cobrar
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
