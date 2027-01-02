import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CuposSede } from "@/modules/caja/types";

export function CuposPanel({ cupos, className }: { cupos: CuposSede; className?: string }) {
  const sinLimite = cupos.capacidad_total === null;
  const porcentaje = sinLimite
    ? 0
    : Math.min(100, Math.round((cupos.ocupados / Math.max(cupos.capacidad_total ?? 1, 1)) * 100));

  return (
    <section
      aria-label="Cupos de la sede"
      className={cn(
        "border-ink/10 bg-card rounded-2xl border p-4 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] sm:p-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-ink text-sm font-bold tracking-[0.08em] uppercase">
            Cupos de la sede
          </h2>
          <p className="text-ink-soft mt-1 text-sm">
            {sinLimite ? (
              <>
                <span className="text-ink font-semibold">{cupos.ocupados}</span> vehículos dentro ·
                sin límite configurado
              </>
            ) : (
              <>
                <span className="text-ink font-semibold">{cupos.ocupados}</span> de{" "}
                {cupos.capacidad_total} puestos ocupados ·{" "}
                <span className="text-ink font-semibold">{cupos.disponibles ?? 0}</span> libres
              </>
            )}
          </p>
        </div>
        {cupos.sobrecupo ? (
          <Badge
            variant="outline"
            className="border-destructive/30 bg-destructive/5 text-destructive"
          >
            Sobrecupo activo
          </Badge>
        ) : cupos.permite_sobrecupo ? (
          <Badge variant="outline" className="border-ink/15 text-ink-soft">
            Sobrecupo autorizado
          </Badge>
        ) : null}
      </div>

      {!sinLimite ? (
        <div
          role="progressbar"
          aria-label="Ocupación de la sede"
          aria-valuemin={0}
          aria-valuemax={cupos.capacidad_total ?? 0}
          aria-valuenow={cupos.ocupados}
          className="bg-muted mt-3 h-2.5 w-full overflow-hidden rounded-full"
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width]",
              cupos.sobrecupo ? "bg-destructive" : "bg-signal-strong",
            )}
            style={{ width: `${porcentaje}%` }}
          />
        </div>
      ) : null}

      {cupos.por_tipo.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {cupos.por_tipo.map((tipo) => {
            const libres = tipo.disponibles;
            const sinCupo = tipo.capacidad !== null && libres !== null && libres <= 0;

            return (
              <li
                key={tipo.tipo_vehiculo_id}
                className={cn(
                  "border-ink/10 bg-background/70 inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs",
                  sinCupo && !cupos.permite_sobrecupo && "border-destructive/30 bg-destructive/5",
                )}
              >
                <span className="text-ink font-semibold">{tipo.nombre}</span>
                <span className="text-ink-soft tabular-nums">
                  {tipo.capacidad === null
                    ? `${tipo.ocupados} dentro · sin límite`
                    : `${tipo.ocupados}/${tipo.capacidad}`}
                </span>
                {tipo.capacidad !== null ? (
                  <span
                    className={cn(
                      "font-semibold",
                      sinCupo && !cupos.permite_sobrecupo ? "text-destructive" : "text-ink-soft",
                    )}
                  >
                    {tipo.sobrecupo ? "sobrecupo" : sinCupo ? "sin cupo" : `${libres} libres`}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
