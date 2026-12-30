"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { EstadoCaja } from "@/modules/caja/types";

export type SedeCajaContextValue = {
  sedeId: string;
  estado: EstadoCaja;
  /** Invalida y recarga el estado de la sede desde el servidor. */
  refrescar: () => Promise<void>;
};

const SedeCajaContext = createContext<SedeCajaContextValue | null>(null);

export function SedeCajaProvider({
  value,
  children,
}: {
  value: SedeCajaContextValue;
  children: ReactNode;
}) {
  return <SedeCajaContext.Provider value={value}>{children}</SedeCajaContext.Provider>;
}

export function useSedeCaja(): SedeCajaContextValue {
  const context = useContext(SedeCajaContext);

  if (!context) {
    throw new Error("useSedeCaja debe usarse dentro de SedeCajaProvider.");
  }

  return context;
}
