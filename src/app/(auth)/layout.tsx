import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Brand } from "@/components/brand";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-paper relative flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="bay-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_75%)] opacity-70"
      />
      <div aria-hidden="true" className="parking-line h-1.5 w-full" />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Brand />
        <Link
          href="/"
          className="text-ink-soft hover:text-ink focus-visible:outline-ink inline-flex items-center gap-1.5 rounded-lg text-sm font-medium underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver al inicio
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
        {children}
      </main>

      <footer className="text-muted-foreground relative z-10 mx-auto w-full max-w-6xl px-5 pb-6 text-center text-xs sm:px-8">
        ZonaParkCol · Hecho en Neiva, Huila · Conexión cifrada
      </footer>
    </div>
  );
}
