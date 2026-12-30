"use client";

import { useState } from "react";

import { BrandMark } from "@/components/brand";
import { cn } from "@/lib/utils";
import { formatDateTimeBogota } from "@/lib/dates";
import { formatCop } from "@/lib/money";
import { METODO_PAGO_LABELS, formatearTarifa } from "@/modules/caja/format";
import { formatearDuracion } from "@/modules/caja/tarifas";
import type { TicketRecibo as TicketReciboDatos } from "@/modules/caja/types";

type FormatoImpresion = "80" | "58";

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <dt className="text-ink-soft text-xs">{etiqueta}</dt>
      <dd className="text-ink text-right text-xs font-semibold break-words">{valor}</dd>
    </div>
  );
}

export function TicketRecibo({ ticket }: { ticket: TicketReciboDatos }) {
  const [formato, setFormato] = useState<FormatoImpresion>("80");
  const pago = ticket.pago;
  const total = ticket.total_cop ?? 0;
  const tuvoExcepcion =
    ticket.total_calculado_cop !== null &&
    ticket.total_calculado_cop !== total &&
    Boolean(ticket.motivo_excepcion);

  return (
    <div className="space-y-3">
      <div
        data-print-hide
        className="flex flex-wrap items-center justify-between gap-2 text-xs"
        role="group"
        aria-label="Ancho de impresión del tiquete"
      >
        <span className="text-ink-soft font-medium">Formato de impresión</span>
        <div className="border-ink/15 bg-card inline-flex rounded-lg border p-1">
          {(["80", "58"] as const).map((opcion) => (
            <button
              key={opcion}
              type="button"
              aria-pressed={formato === opcion}
              onClick={() => setFormato(opcion)}
              className={cn(
                "focus-visible:outline-ring min-h-9 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-8",
                formato === opcion ? "bg-ink text-paper" : "text-ink-soft hover:bg-muted",
              )}
            >
              {opcion} mm
            </button>
          ))}
        </div>
      </div>

      <article
        data-print-area
        data-formato={formato}
        aria-label={`Tiquete de salida número ${ticket.numero} para la placa ${ticket.placa}`}
        className={cn(
          "ticket-print text-ink border-ink/15 mx-auto w-full rounded-2xl border bg-[#fffdf7] p-5 shadow-[0_20px_45px_-30px_rgba(22,26,38,0.55)] sm:p-6",
          formato === "58" ? "max-w-[300px]" : "max-w-md",
        )}
      >
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <BrandMark className="size-8 rounded-[0.6rem] text-base" />
            <div className="leading-tight">
              <p className="font-display text-base font-extrabold tracking-[-0.02em]">
                ZonaParkCol
              </p>
              <p className="text-ink-soft text-[0.68rem]">Comprobante de parqueadero</p>
            </div>
          </div>
          <div className="text-right">
            <p className="signage text-ink-soft">Salida</p>
            <p className="font-mono text-sm font-bold">Tiquete #{ticket.numero}</p>
          </div>
        </header>

        <div className="border-ink/25 my-4 border-t border-dashed" />

        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="signage text-ink-soft">Placa</p>
            <p className="font-mono text-4xl leading-none font-black tracking-[0.1em]">
              {ticket.placa}
            </p>
          </div>
          <div className="text-right">
            <p className="text-ink text-sm font-semibold">{ticket.tipo_vehiculo.nombre}</p>
            {ticket.es_mensualidad ? (
              <p className="text-paid text-xs font-bold">Mensualidad vigente</p>
            ) : null}
          </div>
        </div>

        <dl className="mt-4">
          <Fila etiqueta="Entrada" valor={formatDateTimeBogota(ticket.entrada_at)} />
          <Fila
            etiqueta="Salida"
            valor={ticket.salida_at ? formatDateTimeBogota(ticket.salida_at) : "Pendiente"}
          />
          <Fila
            etiqueta="Duración"
            valor={
              ticket.duracion_minutos !== null
                ? formatearDuracion(ticket.duracion_minutos)
                : "Pendiente"
            }
          />
          <Fila etiqueta="Sede" valor={ticket.sede_nombre} />
        </dl>

        <div className="border-ink/15 mt-3 rounded-xl border bg-white/60 px-3 py-2.5">
          <p className="signage text-ink-soft">Tarifa congelada al entrar</p>
          {ticket.tarifa.nombre ? (
            <p className="text-ink mt-1 text-xs font-semibold">{ticket.tarifa.nombre}</p>
          ) : null}
          <p className="text-ink-soft mt-0.5 text-xs leading-relaxed">
            {formatearTarifa(ticket.tarifa)}
          </p>
        </div>

        <div className="border-ink/25 my-4 border-t border-dashed" />

        <div className="flex items-baseline justify-between gap-3">
          <span className="font-display text-sm font-bold tracking-[0.06em] uppercase">Total</span>
          <span className="font-display text-3xl font-black tracking-[-0.02em] tabular-nums">
            {formatCop(total)}
          </span>
        </div>

        {tuvoExcepcion ? (
          <p className="text-ink-soft mt-1 text-xs leading-relaxed">
            Cobro excepcional autorizado: {ticket.motivo_excepcion}. Valor calculado:{" "}
            {formatCop(ticket.total_calculado_cop ?? 0)}.
          </p>
        ) : null}

        <dl className="mt-3">
          <Fila
            etiqueta="Método de pago"
            valor={pago ? METODO_PAGO_LABELS[pago.metodo] : "Sin pago registrado"}
          />
          {pago?.recibido_cop != null ? (
            <Fila etiqueta="Recibido" valor={formatCop(pago.recibido_cop)} />
          ) : null}
          {pago?.cambio_cop != null ? (
            <Fila etiqueta="Cambio" valor={formatCop(pago.cambio_cop)} />
          ) : null}
          {pago?.referencia ? <Fila etiqueta="Referencia" valor={pago.referencia} /> : null}
        </dl>

        <div className="border-ink/25 mt-4 border-t border-dashed pt-3 text-center">
          <p className="text-ink text-xs font-semibold">Gracias por preferirnos</p>
          <p className="text-ink-soft mt-1 text-[0.68rem]">
            Conserve este tiquete como comprobante de salida.
          </p>
          <p className="text-ink-soft mt-1 text-[0.68rem]">
            ZonaParkCol · Generado el {formatDateTimeBogota(new Date())}
          </p>
        </div>
      </article>
    </div>
  );
}
