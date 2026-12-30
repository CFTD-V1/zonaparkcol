import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Store, Users } from "lucide-react";

import { SelectorSedes } from "@/components/caja/selector-sedes";
import { SuspensionBanner } from "@/components/caja/suspension-banner";
import { Card, CardContent } from "@/components/ui/card";
import { getSedesAccesibles } from "@/modules/caja/queries";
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

        <SelectorSedes sedes={sedes} />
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
