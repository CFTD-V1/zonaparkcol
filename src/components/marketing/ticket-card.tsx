import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

const BARCODE_WIDTHS = [
  2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 3, 1, 2, 2, 1, 3, 1, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1,
];

type TicketCardProps = {
  className?: string;
  /** Color de fondo detrás del tiquete: define los recortes laterales. */
  notchClassName?: string;
};

/**
 * Representación en HTML del tiquete digital que ve el cajero al cobrar.
 * Los datos son de ejemplo (tarifas ilustrativas de un parqueadero de Neiva).
 */
export function TicketCard({ className, notchClassName = "bg-ink" }: TicketCardProps) {
  return (
    <figure
      className={cn(
        "bg-card text-ink ring-ink/15 relative w-full max-w-[21.5rem] rounded-[1.4rem] shadow-[0_36px_70px_-28px_rgba(0,0,0,0.7)] ring-1",
        className,
      )}
    >
      <figcaption className="sr-only">
        Ejemplo de tiquete digital de ZonaParkCol: vehículo de placa ABC 123, entrada 8:14 a. m.,
        salida 10:42 a. m., tiempo 2 horas 28 minutos, tarifa congelada de $3.500 por hora y total
        pagado de $10.500.
      </figcaption>

      <div aria-hidden="true">
        <div className="bg-ink text-paper flex items-center justify-between rounded-t-[1.4rem] px-5 py-3">
          <span className="font-display text-sm font-extrabold tracking-[-0.01em]">
            ZonaPark<span className="text-signal">Col</span>
          </span>
          <span className="text-paper/65 font-mono text-[0.68rem] tracking-[0.14em] uppercase">
            Tiquete #0042
          </span>
        </div>

        <div className="px-5 pt-5 pb-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="signage text-muted-foreground">Placa</p>
              <p className="border-ink bg-paper mt-1.5 inline-flex rounded-lg border-2 px-3 py-1.5 font-mono text-[1.65rem] leading-none font-bold tracking-[0.08em]">
                ABC 123
              </p>
            </div>
            <div className="text-right">
              <p className="bg-signal font-display text-ink inline-flex rounded-md px-2 py-1 text-xs font-bold tracking-wide uppercase">
                Carro
              </p>
              <p className="text-muted-foreground mt-2 font-mono text-xs">Turno #14</p>
            </div>
          </div>

          <dl className="border-ink/20 mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-dashed pt-4">
            <div>
              <dt className="signage text-muted-foreground">Entrada</dt>
              <dd className="mt-1 font-mono text-lg font-semibold">8:14 a. m.</dd>
            </div>
            <div>
              <dt className="signage text-muted-foreground">Salida</dt>
              <dd className="mt-1 font-mono text-lg font-semibold">10:42 a. m.</dd>
            </div>
            <div>
              <dt className="signage text-muted-foreground">Tiempo</dt>
              <dd className="mt-1 text-sm font-semibold">2 h 28 min</dd>
            </div>
            <div>
              <dt className="signage text-muted-foreground">Tarifa congelada</dt>
              <dd className="mt-1 font-mono text-sm font-semibold">$3.500 / hora</dd>
            </div>
          </dl>
        </div>

        <div className="relative h-6">
          <span
            className={cn(
              "absolute top-1/2 left-0 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full",
              notchClassName,
            )}
          />
          <span
            className={cn(
              "absolute top-1/2 right-0 size-6 translate-x-1/2 -translate-y-1/2 rounded-full",
              notchClassName,
            )}
          />
          <span className="border-ink/20 absolute inset-x-5 top-1/2 border-t-2 border-dashed" />
        </div>

        <div className="px-5 pt-3 pb-5 sm:px-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="signage text-muted-foreground">Total a pagar</p>
              <p className="font-display mt-1 text-[2.1rem] leading-none font-black tracking-[-0.03em]">
                $10.500
              </p>
            </div>
            <span className="bg-paid-soft text-paid mb-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold">
              <Check className="size-3.5" strokeWidth={3} />
              Pagado
            </span>
          </div>

          <div className="border-ink/10 mt-5 flex items-end justify-between gap-4 border-t pt-4">
            <div className="flex h-8 items-end gap-[2px]">
              {BARCODE_WIDTHS.map((width, index) => (
                <span key={index} className="bg-ink block h-full" style={{ width: `${width}px` }} />
              ))}
            </div>
            <p className="text-muted-foreground text-right font-mono text-[0.65rem] leading-relaxed">
              Tiquete digital
              <br />
              10:43 a. m.
            </p>
          </div>
        </div>
      </div>
    </figure>
  );
}
