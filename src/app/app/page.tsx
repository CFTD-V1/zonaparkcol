import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertTriangle, Building2, CircleDashed, MapPin, Store } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { ROLE_LABELS } from "@/modules/identity/access";
import {
  getMembershipsForUser,
  isPlatformAdmin,
  requireSessionUser,
  type MembershipSummary,
  type TenantStatus,
} from "@/modules/identity/queries";

export const metadata: Metadata = {
  title: "Panel del parqueadero",
};

const TENANT_STATUS_LABELS: Record<TenantStatus, string> = {
  trial: "Prueba gratis",
  active: "Activa",
  suspended: "Suspendida por mora",
  cancelled: "Cancelada",
};

const UPCOMING_MODULES = [
  {
    name: "Entradas y salidas",
    detail: "Registro por placa, ticket y cálculo de cobro.",
    sprint: "Sprint 1",
  },
  {
    name: "Caja y turnos",
    detail: "Apertura, cobros, cierre inmutable y arqueo.",
    sprint: "Sprint 2",
  },
  {
    name: "Cupos y mensualidades",
    detail: "Ocupación por sede y control de mensuales.",
    sprint: "Sprint 2",
  },
  {
    name: "Reportes y modo offline",
    detail: "Cierre del día y operación sin internet.",
    sprint: "Sprint 3",
  },
] as const;

function MembershipCard({ membership }: { membership: MembershipSummary }) {
  return (
    <Card className="border-ink/10 bg-card gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
      <CardHeader className="gap-1.5 px-5 pt-5 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-ink text-paper rounded-md">{ROLE_LABELS[membership.role]}</Badge>
          <Badge
            variant="outline"
            className={
              membership.tenantStatus === "suspended"
                ? "border-destructive/30 bg-destructive/5 text-destructive"
                : membership.tenantStatus === "active"
                  ? "border-paid/30 bg-paid-soft text-paid"
                  : "border-ink/15 text-ink-soft"
            }
          >
            {TENANT_STATUS_LABELS[membership.tenantStatus]}
          </Badge>
        </div>
        <h3 className="font-display text-ink mt-1 text-xl font-extrabold tracking-[-0.02em]">
          {membership.tenantName}
        </h3>
        <CardDescription className="flex items-center gap-1.5">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          {membership.sedeName ? (
            <span>Sede {membership.sedeName}</span>
          ) : (
            <span>Todas las sedes del parqueadero</span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-5 pb-5">
        <p className="bg-muted/70 text-ink-soft rounded-xl px-3.5 py-3 text-sm leading-relaxed">
          Las pantallas de caja, cupos y reportes de esta sede se habilitan en los próximos sprints.
          Tu acceso ya está verificado con las reglas de seguridad del servidor.
        </p>
      </CardContent>
    </Card>
  );
}

export default async function AppHomePage() {
  const user = await requireSessionUser();
  const memberships = await getMembershipsForUser();
  const platformAdmin = await isPlatformAdmin();

  if (memberships.length === 0 && platformAdmin) {
    redirect("/admin");
  }

  const firstName = user.fullName.split(/\s+/)[0] ?? user.fullName;
  const hasSuspendedTenant = memberships.some(
    (membership) => membership.tenantStatus === "suspended",
  );

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <p className="signage text-muted-foreground">Resumen</p>
        <h1 className="font-display text-ink text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
          Hola, {firstName}.
        </h1>
        <p className="text-ink-soft max-w-2xl text-[0.98rem] leading-relaxed">
          Este es el punto de partida del panel de tu parqueadero. Aquí vas a operar la caja, los
          cupos y los reportes sin papelitos ni cuentas a mano.
        </p>
      </section>

      {hasSuspendedTenant ? (
        <Alert className="border-destructive/30 bg-destructive/5">
          <AlertTriangle className="text-destructive" aria-hidden="true" />
          <AlertTitle className="text-destructive">Suscripción suspendida por mora</AlertTitle>
          <AlertDescription className="text-ink-soft">
            Las funciones de administración quedan limitadas hasta ponerte al día. La salida de
            vehículos nunca se bloquea y tu información se conserva completa.
          </AlertDescription>
        </Alert>
      ) : null}

      {memberships.length === 0 ? (
        <Card className="border-ink/20 bg-card gap-0 border border-dashed py-0 ring-0">
          <CardContent className="flex flex-col items-start gap-3 px-6 py-8">
            <span className="bg-muted text-ink-soft grid size-11 place-items-center rounded-xl">
              <Store className="size-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-ink text-xl font-bold">
              Tu cuenta aún no tiene un parqueadero asignado
            </h2>
            <p className="text-ink-soft max-w-xl text-sm leading-relaxed">
              Ya iniciaste sesión correctamente, pero falta vincularte a una sede. Pídele al dueño
              del parqueadero que te agregue con tu correo{" "}
              <span className="text-ink font-medium">{user.email}</span> o escríbenos para completar
              el onboarding.
            </p>
          </CardContent>
        </Card>
      ) : (
        <section className="space-y-4" aria-labelledby="parqueaderos-asignados">
          <div className="flex items-center gap-2">
            <Building2 className="text-ink-soft size-4" aria-hidden="true" />
            <h2
              id="parqueaderos-asignados"
              className="font-display text-ink text-sm font-bold tracking-[0.08em] uppercase"
            >
              Tus parqueaderos
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {memberships.map((membership) => (
              <MembershipCard key={membership.membershipId} membership={membership} />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4" aria-labelledby="proximos-modulos">
        <div className="flex items-center gap-2">
          <CircleDashed className="text-ink-soft size-4" aria-hidden="true" />
          <h2
            id="proximos-modulos"
            className="font-display text-ink text-sm font-bold tracking-[0.08em] uppercase"
          >
            Lo que viene en el panel
          </h2>
        </div>
        <div className="border-ink/10 bg-ink/10 grid gap-px overflow-hidden rounded-2xl border sm:grid-cols-2 lg:grid-cols-4">
          {UPCOMING_MODULES.map((module) => (
            <div key={module.name} className="bg-card flex flex-col gap-2 p-5">
              <span className="bg-signal font-display text-ink w-fit rounded-md px-2 py-0.5 text-[0.68rem] font-bold tracking-[0.12em] uppercase">
                {module.sprint}
              </span>
              <h3 className="font-display text-ink text-base font-bold">{module.name}</h3>
              <p className="text-ink-soft text-sm leading-relaxed">{module.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
