import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { getEstadoCajaInicial } from "@/modules/caja/server";

const uuidSchema = z.uuid();

export default async function SedeIndexPage({ params }: PageProps<"/app/sedes/[sedeId]">) {
  const { sedeId } = await params;

  if (!uuidSchema.safeParse(sedeId).success) {
    notFound();
  }

  const result = await getEstadoCajaInicial(sedeId);

  if (!result.ok) {
    redirect("/app");
  }

  redirect(result.data.turno_abierto ? `/app/sedes/${sedeId}/caja` : `/app/sedes/${sedeId}/turno`);
}
