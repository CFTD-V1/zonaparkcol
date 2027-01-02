import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { CajaSalida } from "@/components/caja/caja-salida";
import { normalizarPlaca } from "@/modules/caja/tarifas";

export const metadata: Metadata = {
  title: "Caja · Salida y cobro",
};

const uuidSchema = z.uuid();

export default async function SalidaPage({
  params,
  searchParams,
}: PageProps<"/app/sedes/[sedeId]/salida">) {
  const { sedeId } = await params;

  if (!uuidSchema.safeParse(sedeId).success) {
    notFound();
  }

  const query = await searchParams;
  const placaRaw = typeof query.placa === "string" ? normalizarPlaca(query.placa).slice(0, 12) : "";
  const placaInicial = placaRaw.length > 0 ? placaRaw : undefined;

  return <CajaSalida placaInicial={placaInicial} />;
}
