import type { Metadata } from "next";
import { WifiOff } from "lucide-react";

import { BrandMark } from "@/components/brand";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Sin conexión",
  robots: { index: false, follow: false },
};

/**
 * Respaldo del service worker cuando no hay red. No usa datos ni JavaScript del cliente:
 * sus enlaces son navegaciones normales para que funcionen aunque no haya scripts en caché.
 * La operación de caja sin internet (cola idempotente en IndexedDB) llega en el Sprint 4.
 */
export default function OfflinePage() {
  return (
    <div className="bg-paper flex min-h-dvh flex-col">
      <div aria-hidden="true" className="parking-line h-1.5 w-full" />
      <header className="mx-auto flex w-full max-w-6xl items-center gap-2.5 px-5 py-5 sm:px-8">
        <BrandMark />
        <span className="font-display text-ink text-[1.15rem] leading-none font-extrabold tracking-[-0.03em]">
          ZonaPark<span className="text-ink/60">Col</span>
        </span>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-start justify-center px-5 py-16 sm:px-8">
        <span className="bg-muted text-ink grid size-12 place-items-center rounded-2xl">
          <WifiOff className="size-6" aria-hidden="true" />
        </span>
        <p className="signage text-muted-foreground mt-6">Sin conexión</p>
        <h1 className="font-display text-ink mt-3 text-4xl leading-[0.98] font-black tracking-[-0.04em] sm:text-5xl">
          No hay internet en este equipo.
        </h1>
        <div className="text-ink-soft mt-4 max-w-lg space-y-3 text-[1.02rem] leading-relaxed">
          <p>
            Revisa el wifi o los datos y vuelve a intentar. Sin conexión no se registra ningún
            cobro; los que viste confirmados con su tiquete quedaron guardados.
          </p>
          <p>
            Mientras tanto, anota en papel la placa y la hora de los vehículos que entren y
            regístralos cuando vuelva el internet. La operación sin conexión llegará en una próxima
            versión.
          </p>
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {/* Enlaces nativos a propósito: deben funcionar sin JavaScript. */}
          <a
            href="/app"
            className="bg-ink text-paper hover:bg-ink-soft focus-visible:outline-ring inline-flex h-12 items-center justify-center rounded-xl px-5 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Reintentar
          </a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- sin JS en caché, <Link> no navega. */}
          <a
            href="/"
            className="border-ink/20 bg-card text-ink hover:bg-signal/50 focus-visible:outline-ring inline-flex h-12 items-center justify-center rounded-xl border px-5 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Ir al inicio
          </a>
        </div>
      </main>
    </div>
  );
}
