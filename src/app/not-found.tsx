import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="bg-paper flex min-h-dvh flex-col">
      <div aria-hidden="true" className="parking-line h-1.5 w-full" />
      <header className="mx-auto flex w-full max-w-6xl items-center px-5 py-5 sm:px-8">
        <Brand />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-start justify-center px-5 py-16 sm:px-8">
        <p className="signage text-muted-foreground">Error 404</p>
        <h1 className="font-display text-ink mt-3 text-4xl leading-[0.98] font-black tracking-[-0.04em] sm:text-5xl">
          Esta zona no existe.
        </h1>
        <p className="text-ink-soft mt-4 max-w-lg text-[1.02rem] leading-relaxed">
          La página que buscas no está disponible o cambió de lugar. Vuelve al inicio para conocer
          ZonaParkCol o entra a tu panel si ya tienes cuenta.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button
            asChild
            className="bg-ink text-paper hover:bg-ink-soft h-12 rounded-xl px-5 text-base font-semibold"
          >
            <Link href="/">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Volver al inicio
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-ink/20 bg-card text-ink hover:bg-signal/50 h-12 rounded-xl px-5 text-base font-semibold"
          >
            <Link href="/login">Iniciar sesión</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
