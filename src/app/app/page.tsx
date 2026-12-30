import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, MapPin, Store, Users } from "lucide-react";

import { TenantStatusBadge } from "@/components/caja/estado-badges";
import { SuspensionBanner } from "@/components/caja/suspension-banner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getSedesAccesibles } from "@/modules/caja/queries";
import { ROLE_LABELS } from "@/modules/identity/access";
import {
  getMembershipsForUser,
  isPlatformAdmin,
  requireSessionUser,
} from "@/modules/identity/queries";

export const metadata: Metadata = {
  title: "Panel del parqueadero",
};

export default async function AppHomePage() {
  const user = await requireSessionUser();
  const memberships = await getMembershipsForUser();
  const platformAdmin = await isPlatformAdmin();

  if (memberships.length === 0 && platformAdmin) {
    redirect("/admin");
  }

  const sedes = memberships.length > 0 ? await getSedesAccesibles() : [];

  if (sedes.length === 1) {
    redirect(`/app/sedes/${sedes[0]!.sedeId}`);
  }

  const firstName = user.fullName.split(/\s+/)[0] ?? user.fullName;
  const haySuspension = sedes.some((sede) => sede.tenantEstado === "suspended");

  if (sedes.length > 1) {
    return (
      <div className="space-y-8">
        <section className="space-y-2">
          <p className="signage text-muted-foreground">Resumen</p>
          <h1 className="font-display text-ink text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
            Hola, {firstName}.
          </h1>
          <p className="text-ink-soft max-w-2xl text-[0.98rem] leading-relaxed">
            Tienes varias sedes disponibles. Elige en cuál vas a operar la caja; la sede quedará
            fija en la dirección para que puedas recargar o compartir el enlace.
          </p>
        </section>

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
                      <Badge className="bg-ink text-paper rounded-md">
                        {ROLE_LABELS[sede.rol]}
                      </Badge>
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
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <p className="signage text-muted-foreground">Resumen</p>
        <h1 className="font-display text-ink text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
          Hola, {firstName}.
        </h1>
      </section>

      {haySuspension ? <SuspensionBanner /> : null}

      <Card className="border-ink/20 bg-card gap-0 border border-dashed py-0 ring-0">
        <CardContent className="flex flex-col items-start gap-3 px-6 py-8">
          <span className="bg-muted text-ink-soft grid size-11 place-items-center rounded-xl">
            {memberships.length === 0 ? (
              <Users className="size-5" aria-hidden="true" />
            ) : (
              <Store className="size-5" aria-hidden="true" />
            )}
          </span>
          <h2 className="font-display text-ink text-xl font-bold">
            {memberships.length === 0
              ? "Tu cuenta aún no tiene un parqueadero asignado"
              : "Tu parqueadero todavía no tiene sedes activas"}
          </h2>
          <p className="text-ink-soft max-w-xl text-sm leading-relaxed">
            {memberships.length === 0 ? (
              <>
                Ya iniciaste sesión correctamente, pero falta vincularte a una sede. Pídele al dueño
                del parqueadero que te agregue con tu correo{" "}
                <span className="text-ink font-medium">{user.email}</span> o escríbenos desde la
                página principal para completar el onboarding.
              </>
            ) : (
              <>
                Tu membresía está activa, pero no encontramos sedes disponibles. Pídele al dueño que
                cree o reactive una sede para empezar a operar.
              </>
            )}
          </p>
          <Link
            href="/#demo"
            className="text-ink focus-visible:outline-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Solicitar una demo
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
