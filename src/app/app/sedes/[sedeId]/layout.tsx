import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LockKeyhole, RefreshCw } from "lucide-react";
import { z } from "zod";

import { SedeShell } from "@/components/caja/sede-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getEstadoCajaInicial } from "@/modules/caja/server";

const uuidSchema = z.uuid();

export default async function SedeLayout({ children, params }: LayoutProps<"/app/sedes/[sedeId]">) {
  const { sedeId } = await params;

  if (!uuidSchema.safeParse(sedeId).success) {
    notFound();
  }

  const result = await getEstadoCajaInicial(sedeId);

  if (!result.ok) {
    const accesoDenegado = result.code === "ZP014";

    return (
      <Card className="border-ink/15 bg-card mx-auto max-w-xl gap-0 border py-0 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] ring-0">
        <CardContent className="flex flex-col items-start gap-4 px-6 py-8">
          <span className="bg-muted text-ink-soft grid size-12 place-items-center rounded-2xl">
            {accesoDenegado ? (
              <LockKeyhole className="size-5" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-5" aria-hidden="true" />
            )}
          </span>
          <div className="space-y-2">
            <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.02em]">
              {accesoDenegado ? "Acceso denegado" : "No pudimos abrir esta sede"}
            </h1>
            <p className="text-ink-soft text-sm leading-relaxed">
              {accesoDenegado
                ? "No tienes permiso para operar esta sede. Tu usuario solo puede entrar a las sedes que tiene asignadas."
                : result.message}
            </p>
          </div>
          <Button asChild className="min-h-11 rounded-lg px-4">
            <Link href="/app">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Volver a mis sedes
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <SedeShell sedeId={sedeId} initialState={result.data}>
      {children}
    </SedeShell>
  );
}
