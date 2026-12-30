"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";

import { formatCop, LAUNCH_PRICE_COP } from "@/lib/money";

const MIN_SEDES = 1;
const MAX_SEDES = 20;

/** Cotizador interactivo: precio de lanzamiento por sede × número de sedes. */
export function PriceCalculator() {
  const [sedes, setSedes] = useState(1);
  const total = sedes * LAUNCH_PRICE_COP;

  return (
    <section
      aria-label="Calculadora de mensualidad"
      className="border-ink/10 bg-card rounded-2xl border p-5 shadow-[0_20px_50px_-40px_rgba(22,26,38,0.6)] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="signage text-muted-foreground">Calcula tu mensualidad</p>
        <p className="text-muted-foreground text-xs">Precio de lanzamiento</p>
      </div>

      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSedes((current) => Math.max(MIN_SEDES, current - 1))}
            disabled={sedes <= MIN_SEDES}
            aria-label="Quitar una sede"
            className="border-ink/15 bg-paper text-ink hover:bg-signal focus-visible:outline-ring grid size-11 place-items-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>

          <p className="min-w-24 text-center" aria-live="polite">
            <span className="font-display text-ink text-2xl font-extrabold tabular-nums">
              {sedes}
            </span>
            <span className="text-ink-soft ml-1.5 text-sm font-medium">
              {sedes === 1 ? "sede" : "sedes"}
            </span>
          </p>

          <button
            type="button"
            onClick={() => setSedes((current) => Math.min(MAX_SEDES, current + 1))}
            disabled={sedes >= MAX_SEDES}
            aria-label="Agregar una sede"
            className="border-ink/15 bg-paper text-ink hover:bg-signal focus-visible:outline-ring grid size-11 place-items-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="sm:text-right" aria-live="polite">
          <p className="text-muted-foreground text-xs font-medium">
            Total mensual después de la prueba
          </p>
          <p className="font-display text-ink mt-0.5 text-2xl font-black tracking-[-0.02em] tabular-nums">
            {formatCop(total)}{" "}
            <span className="text-ink-soft font-sans text-sm font-semibold">COP / mes</span>
          </p>
        </div>
      </div>

      <p className="border-ink/15 text-muted-foreground mt-4 border-t border-dashed pt-3 text-xs leading-relaxed">
        Los primeros 30 días pagas $0 en todas tus sedes. Después pagas mes a mes por transferencia,
        Nequi o Daviplata.
      </p>
    </section>
  );
}
