import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { CajaCierre } from "@/components/caja/caja-cierre";

export const metadata: Metadata = {
  title: "Caja · Cierre y arqueo",
};

const uuidSchema = z.uuid();

export default async function CierrePage({ params }: PageProps<"/app/sedes/[sedeId]/cierre">) {
  const { sedeId } = await params;

  if (!uuidSchema.safeParse(sedeId).success) {
    notFound();
  }

  return <CajaCierre />;
}
