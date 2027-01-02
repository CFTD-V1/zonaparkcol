import { LogOut, ShieldCheck } from "lucide-react";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/modules/identity/actions";
import { requirePlatformAdmin } from "@/modules/identity/queries";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requirePlatformAdmin();

  return (
    <div className="bg-ink text-paper flex min-h-dvh flex-col">
      <div aria-hidden="true" className="parking-line h-1.5 w-full opacity-90" />

      <header className="border-paper/10 bg-ink/95 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <Brand href="/admin" inverted className="min-h-11" />
            <span className="border-signal/40 bg-signal/10 text-signal inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Plataforma
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right leading-tight md:block">
              <p className="text-paper text-sm font-semibold">{user.fullName}</p>
              <p className="text-paper/60 max-w-48 truncate text-xs">{user.email}</p>
            </div>

            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="text-paper/80 hover:bg-paper/10 hover:text-paper h-11 min-w-11 rounded-lg"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Salir</span>
                <span className="sr-only sm:hidden">Cerrar sesión</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-10">{children}</main>

      <footer className="border-paper/10 border-t">
        <div className="text-paper/50 mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>ZonaParkCol · Administración de plataforma</span>
          <span>Acceso restringido · Toda consulta a datos de clientes se audita</span>
        </div>
      </footer>
    </div>
  );
}
