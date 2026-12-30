import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SedeShell } from "@/components/caja/sede-shell";
import { SelectorSedes } from "@/components/caja/selector-sedes";
import { SuspensionBanner } from "@/components/caja/suspension-banner";
import type { EstadoCaja } from "@/modules/caja/types";
import type { SedeAccesible } from "@/modules/caja/queries";

const { obtenerEstadoCajaAction, pathname } = vi.hoisted(() => ({
  obtenerEstadoCajaAction: vi.fn(),
  pathname: { actual: "/app/sedes/a1000000-0000-4000-8000-000000000001/caja" },
}));

vi.mock("@/modules/caja/actions", () => ({ obtenerEstadoCajaAction }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.actual }));

const SEDE_ID = "a1000000-0000-4000-8000-000000000001";

function sede(parcial: Partial<SedeAccesible> = {}): SedeAccesible {
  return {
    sedeId: SEDE_ID,
    nombre: "Centro",
    direccion: "Calle 5 # 4-21",
    ciudad: "Neiva",
    departamento: "Huila",
    activa: true,
    capacidadTotal: 40,
    permiteSobrecupo: false,
    tenantId: "aa000000-0000-4000-8000-000000000001",
    tenantNombre: "Parqueadero El Centro",
    tenantEstado: "active",
    rol: "owner",
    ...parcial,
  };
}

function estado(parcial: Partial<EstadoCaja["sede"]> = {}): EstadoCaja {
  return {
    servidor_at: "2026-12-30T20:00:00.000Z",
    rol: "cashier",
    es_admin: false,
    es_admin_activo: false,
    sede: {
      id: SEDE_ID,
      tenant_id: "aa000000-0000-4000-8000-000000000001",
      tenant_nombre: "Parqueadero El Centro",
      tenant_estado: "active",
      nombre: "Centro",
      direccion: "Calle 5 # 4-21",
      ciudad: "Neiva",
      departamento: "Huila",
      activa: true,
      capacidad_total: 40,
      permite_sobrecupo: false,
      ...parcial,
    },
    cupos: {
      sede_id: SEDE_ID,
      capacidad_total: 40,
      permite_sobrecupo: false,
      ocupados: 3,
      disponibles: 37,
      sobrecupo: false,
      por_tipo: [],
    },
    turno_abierto: null,
    ultimo_turno_cerrado: null,
    tipos_vehiculo: [],
    tickets_abiertos: [],
  };
}

function renderShell(inicial: EstadoCaja) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SedeShell sedeId={SEDE_ID} initialState={inicial}>
        <p>Contenido de la caja</p>
      </SedeShell>
    </QueryClientProvider>,
  );
}

describe("SelectorSedes", () => {
  it("lleva cada sede a su caja con la sede en la URL", () => {
    render(
      <SelectorSedes
        sedes={[
          sede(),
          sede({ sedeId: "a1000000-0000-4000-8000-000000000002", nombre: "Terminal" }),
        ]}
      />,
    );

    expect(
      screen.getByRole("link", {
        name: "Entrar a la caja de la sede Centro de Parqueadero El Centro",
      }),
    ).toHaveAttribute("href", `/app/sedes/${SEDE_ID}`);
    expect(
      screen.getByRole("link", {
        name: "Entrar a la caja de la sede Terminal de Parqueadero El Centro",
      }),
    ).toHaveAttribute("href", "/app/sedes/a1000000-0000-4000-8000-000000000002");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("muestra el aviso de suspensión y marca las sedes inactivas", () => {
    render(
      <SelectorSedes
        sedes={[
          sede({ tenantEstado: "suspended" }),
          sede({ sedeId: "b1000000-0000-4000-8000-000000000001", activa: false }),
        ]}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/salida de vehículos sigue disponible/);
    expect(screen.getByText("Sede inactiva")).toBeInTheDocument();
  });

  it("indica cuando una sede no tiene límite de cupos", () => {
    render(<SelectorSedes sedes={[sede({ capacidadTotal: null })]} />);

    expect(screen.getByText("Sin límite de cupos configurado")).toBeInTheDocument();
  });
});

describe("SuspensionBanner", () => {
  it("explica la regla de oro: salidas y cierres siguen disponibles", () => {
    render(<SuspensionBanner />);

    const aviso = screen.getByRole("alert");
    expect(aviso).toHaveTextContent("Suscripción suspendida por mora");
    expect(aviso).toHaveTextContent(/cobrar salidas y cerrar turnos/);
  });
});

describe("SedeShell", () => {
  beforeEach(() => {
    obtenerEstadoCajaAction.mockReset();
    pathname.actual = `/app/sedes/${SEDE_ID}/caja`;
    Object.defineProperty(window.navigator, "onLine", { configurable: true, value: true });
  });

  it("muestra la sede, los cupos, el estado del turno y marca la sección actual", () => {
    renderShell(estado());

    expect(screen.getByText("Centro")).toBeInTheDocument();
    expect(screen.getByText("37 de 40 cupos libres")).toBeInTheDocument();
    expect(screen.getByText("Sin turno abierto")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Entrada" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Cierre y arqueo" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(screen.getByText("Contenido de la caja")).toBeInTheDocument();
  });

  it("con el tenant suspendido muestra el aviso sin bloquear la caja", () => {
    renderShell(estado({ tenant_estado: "suspended" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Suscripción suspendida por mora");
    expect(screen.getByText("Contenido de la caja")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Salida y cobro" })).toBeInTheDocument();
  });

  it("avisa cuando el equipo pierde la conexión y lo quita al volver", async () => {
    renderShell(estado());
    expect(screen.queryByText("Sin conexión a internet")).not.toBeInTheDocument();

    act(() => {
      Object.defineProperty(window.navigator, "onLine", { configurable: true, value: false });
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByText("Sin conexión a internet")).toBeInTheDocument();

    act(() => {
      Object.defineProperty(window.navigator, "onLine", { configurable: true, value: true });
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.queryByText("Sin conexión a internet")).not.toBeInTheDocument();
  });

  it("si falla la actualización, conserva los datos y permite reintentar", async () => {
    obtenerEstadoCajaAction.mockResolvedValue({
      ok: false,
      code: "NETWORK",
      message: "No hay conexión con el servidor.",
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <SedeShell sedeId={SEDE_ID} initialState={estado()}>
          <p>Contenido de la caja</p>
        </SedeShell>
      </QueryClientProvider>,
    );

    await act(async () => {
      await queryClient.refetchQueries();
    });

    expect(await screen.findByText("No pudimos actualizar el estado")).toBeInTheDocument();
    expect(screen.getByText("37 de 40 cupos libres")).toBeInTheDocument();

    obtenerEstadoCajaAction.mockResolvedValue({ ok: true, data: estado() });
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));

    await waitFor(() =>
      expect(screen.queryByText("No pudimos actualizar el estado")).not.toBeInTheDocument(),
    );
    expect(obtenerEstadoCajaAction).toHaveBeenCalledWith({ sedeId: SEDE_ID });
  });
});
