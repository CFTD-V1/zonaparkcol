"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Calculator,
  CarFront,
  Clock3,
  HandCoins,
  RefreshCw,
  WifiOff,
} from "lucide-react";

import { SuspensionBanner } from "@/components/caja/suspension-banner";
import { SedeCajaProvider } from "@/components/caja/sede-context";
import { TenantStatusBadge } from "@/components/caja/estado-badges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatHoraBogota } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { cajaKeys, useEstadoCaja } from "@/modules/caja/hooks";
import type { CuposSede, EstadoCaja } from "@/modules/caja/types";
import { ROLE_LABELS } from "@/modules/identity/access";

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return online;
}

function textoCupos(cupos: CuposSede): string {
  if (cupos.capacidad_total === null) {
    return "Sin límite de cupos";
  }

  return `${cupos.disponibles ?? 0} de ${cupos.capacidad_total} cupos libres`;
}

function EstadoTurnoPill({ estado }: { estado: EstadoCaja }) {
  const turno = estado.turno_abierto;

  if (!turno) {
    return (
      <span className="border-ink/15 bg-muted/60 text-ink-soft inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold">
        <span aria-hidden="true" className="bg-ink/35 size-2 rounded-full" />
        Sin turno abierto
      </span>
    );
  }

  return (
    <span className="border-paid/35 bg-paid-soft text-paid inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold">
      <span aria-hidden="true" className="bg-paid size-2 rounded-full" />
      Turno abierto · desde {formatHoraBogota(turno.turno.abierto_at)}
    </span>
  );
}

const NAV_ICONS = {
  entrada: CarFront,
  salida: HandCoins,
  cierre: Calculator,
  turno: Clock3,
} as const;

export function SedeShell({
  sedeId,
  initialState,
  children,
}: {
  sedeId: string;
  initialState: EstadoCaja;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const online = useOnlineStatus();
  const { data, isError, refetch } = useEstadoCaja(sedeId, initialState);
  const estado = data ?? initialState;

  const refrescar = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: cajaKeys.estado(sedeId) });
  }, [queryClient, sedeId]);

  const contextValue = useMemo(() => ({ sedeId, estado, refrescar }), [sedeId, estado, refrescar]);

  const turnoAbierto = Boolean(estado.turno_abierto);
  const base = `/app/sedes/${sedeId}`;
  const navItems = [
    { key: "entrada", href: `${base}/caja`, label: "Entrada", corto: "Entrada" },
    { key: "salida", href: `${base}/salida`, label: "Salida y cobro", corto: "Salida" },
    { key: "cierre", href: `${base}/cierre`, label: "Cierre y arqueo", corto: "Cierre" },
    {
      key: "turno",
      href: `${base}/turno`,
      label: turnoAbierto ? "Turno" : "Abrir turno",
      corto: turnoAbierto ? "Turno" : "Abrir turno",
    },
  ] as const;

  return (
    <div className="space-y-5">
      <header
        data-print-hide
        className="border-ink/10 bg-card rounded-2xl border p-4 shadow-[0_18px_40px_-32px_rgba(22,26,38,0.5)] sm:p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-2">
            <Link
              href="/app"
              className="text-ink-soft hover:text-ink focus-visible:outline-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-8"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Mis sedes
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-ink text-2xl font-extrabold tracking-[-0.03em] break-words sm:text-[1.7rem]">
                {estado.sede.nombre}
              </p>
              <Badge className="bg-ink text-paper rounded-md">{ROLE_LABELS[estado.rol]}</Badge>
              <TenantStatusBadge estado={estado.sede.tenant_estado} />
            </div>
            <p className="text-ink-soft text-sm leading-relaxed break-words">
              {estado.sede.tenant_nombre} · {estado.sede.direccion}, {estado.sede.ciudad}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <EstadoTurnoPill estado={estado} />
            <span className="border-ink/15 bg-card text-ink-soft inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-semibold">
              {textoCupos(estado.cupos)}
            </span>
          </div>
        </div>

        <nav aria-label="Secciones de la sede" className="border-ink/10 mt-4 border-t pt-3">
          {/* En móvil, cuadrícula 2×2: las cuatro secciones siempre visibles, sin scroll lateral. */}
          <ul className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap sm:items-center">
            {navItems.map((item) => {
              const Icon = NAV_ICONS[item.key];
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <li key={item.key} className="min-w-0">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    // Nombre accesible completo aunque en móvil se vea la etiqueta corta.
                    aria-label={item.label}
                    className={cn(
                      "focus-visible:outline-ring flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:w-auto sm:justify-start sm:px-3.5",
                      active ? "bg-ink text-paper" : "text-ink-soft hover:bg-muted hover:text-ink",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span className="sm:hidden">{item.corto}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      {estado.sede.tenant_estado === "suspended" ? (
        <div data-print-hide>
          <SuspensionBanner />
        </div>
      ) : null}

      {!online ? (
        <div data-print-hide>
          <Alert className="border-signal-strong/60 bg-accent/70 text-ink">
            <WifiOff aria-hidden="true" />
            <AlertTitle className="font-semibold">Sin conexión a internet</AlertTitle>
            <AlertDescription className="text-ink-soft">
              Aún no puedes registrar operaciones sin conexión. Los últimos datos cargados siguen
              visibles; reconecta para seguir operando en caja.
            </AlertDescription>
          </Alert>
        </div>
      ) : null}

      {isError ? (
        <div data-print-hide>
          <Alert className="border-destructive/30 bg-destructive/5">
            <RefreshCw aria-hidden="true" />
            <AlertTitle className="text-destructive">No pudimos actualizar el estado</AlertTitle>
            <AlertDescription className="text-ink-soft flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>Estás viendo los últimos datos conocidos de la sede.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-ink/15 min-h-11 rounded-lg sm:min-h-8"
                onClick={() => void refetch()}
              >
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      ) : null}

      <SedeCajaProvider value={contextValue}>{children}</SedeCajaProvider>
    </div>
  );
}
