import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { CajaTurno } from "@/components/caja/caja-turno";
import { normalizarPlaca } from "@/modules/caja/tarifas";

export const metadata: Metadata = {
  title: "Turno y apertura de caja",
};

const uuidSchema = z.uuid();

export default async function TurnoPage({
  params,
  searchParams,
}: PageProps<"/app/sedes/[sedeId]/turno">) {
  const { sedeId } = await params;

  if (!uuidSchema.safeParse(sedeId).success) {
    notFound();
  }

  const query = await searchParams;
  const volver = query.volver === "salida" ? "salida" : undefined;
  const placaRaw = typeof query.placa === "string" ? normalizarPlaca(query.placa).slice(0, 12) : "";
  const placa = volver === "salida" && placaRaw.length > 0 ? placaRaw : undefined;

  return <CajaTurno volver={volver} placa={placa} />;
}
