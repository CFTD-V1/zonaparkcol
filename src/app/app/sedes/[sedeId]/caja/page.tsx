import type { Metadata } from "next";

import { CajaEntrada } from "@/components/caja/caja-entrada";

export const metadata: Metadata = {
  title: "Caja · Entrada de vehículos",
};

export default function CajaPage() {
  return <CajaEntrada />;
}
