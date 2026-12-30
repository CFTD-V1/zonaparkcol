import Link from "next/link";
import { LogIn } from "lucide-react";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#funciones", label: "Funciones" },
  { href: "#precio", label: "Precio" },
  { href: "#preguntas", label: "Preguntas" },
] as const;

export function SiteHeader() {
  return (
    <header className="border-ink/10 bg-paper/92 sticky top-0 z-40 border-b backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
        <Brand />

        <nav aria-label="Navegación principal" className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-ink-soft hover:text-ink focus-visible:outline-ink rounded-md text-sm font-medium underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            asChild
            variant="ghost"
            className="text-ink hover:bg-ink/5 h-10 rounded-xl px-2.5 text-sm font-semibold sm:px-3.5"
          >
            <Link href="/login" aria-label="Iniciar sesión">
              <LogIn className="size-4 sm:hidden" aria-hidden="true" />
              <span className="hidden sm:inline">Iniciar sesión</span>
            </Link>
          </Button>
          <Button
            asChild
            className="bg-ink text-paper hover:bg-ink-soft h-10 rounded-xl px-3.5 text-sm font-semibold sm:px-4"
          >
            <a href="#demo">
              <span className="sm:hidden">Demo</span>
              <span className="hidden sm:inline">Solicitar demo</span>
            </a>
          </Button>
        </div>
      </div>
    </header>
  );
}
