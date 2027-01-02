import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";

import { Brand } from "@/components/brand";
import { CajaQueryProvider } from "@/components/caja/query-provider";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/modules/identity/actions";
import { isPlatformAdmin, requireSessionUser } from "@/modules/identity/queries";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await requireSessionUser();
  const platformAdmin = await isPlatformAdmin();

  return (
    <div className="bg-background flex min-h-dvh flex-col">
      <div aria-hidden="true" data-print-hide className="parking-line h-1.5 w-full" />

      <header
        data-print-hide
        className="border-ink/10 bg-paper/95 sticky top-0 z-30 border-b backdrop-blur"
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Brand href="/app" className="min-h-11" />
            <span className="border-ink/15 text-ink-soft hidden rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex">
              Panel del parqueadero
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {platformAdmin ? (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="border-ink/15 h-11 min-w-11 rounded-lg"
              >
                <Link href="/admin">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Plataforma</span>
                </Link>
              </Button>
            ) : null}

            <div className="hidden text-right leading-tight md:block">
              <p className="text-ink text-sm font-semibold">{user.fullName}</p>
              <p className="text-muted-foreground max-w-48 truncate text-xs">{user.email}</p>
            </div>

            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="text-ink-soft hover:bg-ink/5 hover:text-ink h-11 min-w-11 rounded-lg"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Salir</span>
                <span className="sr-only sm:hidden">Cerrar sesión</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-8 sm:py-8">
        <CajaQueryProvider>{children}</CajaQueryProvider>
      </main>

      <footer data-print-hide className="border-ink/10 border-t">
        <div className="text-muted-foreground mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>ZonaParkCol · Panel del parqueadero</span>
          <span>Fechas en hora de Colombia (UTC−5) · Cobros en pesos colombianos</span>
        </div>
      </footer>
    </div>
  );
}
