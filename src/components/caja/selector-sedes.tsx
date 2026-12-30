import Link from "next/link";
import { ArrowRight, Building2, MapPin } from "lucide-react";

import { TenantStatusBadge } from "@/components/caja/estado-badges";
import { SuspensionBanner } from "@/components/caja/suspension-banner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { SedeAccesible } from "@/modules/caja/queries";
import { ROLE_LABELS } from "@/modules/identity/access";

/**
 * Selector de sede para usuarios con varias sedes. Cada tarjeta lleva a la caja de la sede,
 * que queda en la URL. Si algún parqueadero está suspendido, muestra el aviso de la regla de oro.
 */
export function SelectorSedes({ sedes }: { sedes: SedeAccesible[] }) {
  const haySuspension = sedes.some((sede) => sede.tenantEstado === "suspended");

  return (
    <>
      {haySuspension ? <SuspensionBanner /> : null}

      <section className="space-y-4" aria-labelledby="elegir-sede">
        <div className="flex items-center gap-2">
          <Building2 className="text-ink-soft size-4" aria-hidden="true" />
          <h2
            id="elegir-sede"
            className="font-display text-ink text-sm font-bold tracking-[0.08em] uppercase"
          >
            Elige tu sede
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {sedes.map((sede) => (
            <Link
              key={sede.sedeId}
              href={`/app/sedes/${sede.sedeId}`}
              aria-label={`Entrar a la caja de la sede ${sede.nombre} de ${sede.tenantNombre}`}
              className="group focus-visible:outline-ring block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <Card className="border-ink/10 bg-card group-hover:border-ink/25 h-full gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0 transition-all group-hover:-translate-y-0.5 group-hover:shadow-[0_24px_44px_-30px_rgba(22,26,38,0.55)]">
                <CardHeader className="gap-2 px-5 pt-5 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-ink text-paper rounded-md">{ROLE_LABELS[sede.rol]}</Badge>
                    <TenantStatusBadge estado={sede.tenantEstado} />
                    {!sede.activa ? (
                      <Badge variant="outline" className="border-ink/20 text-muted-foreground">
                        Sede inactiva
                      </Badge>
                    ) : null}
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-muted-foreground text-xs font-semibold tracking-[0.08em] uppercase">
                      {sede.tenantNombre}
                    </p>
                    <h3 className="font-display text-ink text-2xl leading-tight font-extrabold tracking-[-0.02em] break-words">
                      Sede {sede.nombre}
                    </h3>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 px-5 pb-5">
                  <p className="text-ink-soft flex items-start gap-2 text-sm leading-relaxed">
                    <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                      {sede.direccion}, {sede.ciudad} ({sede.departamento})
                    </span>
                  </p>
                  <div className="border-ink/10 flex items-center justify-between gap-3 border-t pt-3">
                    <span className="text-ink-soft text-xs">
                      {sede.capacidadTotal === null
                        ? "Sin límite de cupos configurado"
                        : `Capacidad para ${sede.capacidadTotal} vehículos`}
                    </span>
                    <span className="bg-signal text-ink inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-bold">
                      Entrar
                      <ArrowRight
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
