import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CajaCierre } from "@/components/caja/caja-cierre";
import { SedeCajaProvider } from "@/components/caja/sede-context";
import type { EstadoCaja } from "@/modules/caja/types";

const { cerrarTurnoAction } = vi.hoisted(() => ({ cerrarTurnoAction: vi.fn() }));

vi.mock("@/modules/caja/actions", () => ({ cerrarTurnoAction }));

const SEDE_ID = "a1000000-0000-4000-8000-000000000001";

function estadoConTurno(): EstadoCaja {
  return {
    es_admin: false,
    es_admin_activo: false,
    rol: "cashier",
    ultimo_turno_cerrado: null,
    turno_abierto: {
      turno: {
        id: "b1000000-0000-4000-8000-000000000001",
        cajero_nombre: "Cajero Uno",
        abierto_at: "2026-12-30T12:00:00.000Z",
        base_efectivo_cop: 50_000,
        estado: "abierto",
        cerrado_at: null,
      },
      resumen: {
        total_vehiculos: 3,
        total_mensualidades: 0,
        total_ventas_cop: 21_500,
        ventas: { efectivo: 17_500, transferencia: 4_000, otro: 0 },
        esperado: { efectivo: 67_500, transferencia: 4_000, otro: 0, total: 71_500 },
        tickets_abiertos: [],
      },
    },
  } as unknown as EstadoCaja;
}

function renderCierre() {
  render(
    <SedeCajaProvider
      value={{ sedeId: SEDE_ID, estado: estadoConTurno(), refrescar: vi.fn(async () => {}) }}
    >
      <CajaCierre />
    </SedeCajaProvider>,
  );
}

async function contar(efectivo: string, transferencia = "4000", otro = "0") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Efectivo contado (COP)"), efectivo);
  await user.type(screen.getByLabelText("Transferencia contada (COP)"), transferencia);
  await user.type(screen.getByLabelText("Otro medio contado (COP)"), otro);
  await user.click(screen.getByRole("button", { name: "Registrar conteo y ver diferencias" }));
  return user;
}

describe("CajaCierre · arqueo a ciegas", () => {
  beforeEach(() => {
    cerrarTurnoAction.mockReset();
  });

  it("arranca con los campos vacíos y sin mostrar el esperado", () => {
    renderCierre();

    expect(screen.getByLabelText("Efectivo contado (COP)")).toHaveValue("");
    expect(screen.getByLabelText("Transferencia contada (COP)")).toHaveValue("");
    expect(screen.getByLabelText("Otro medio contado (COP)")).toHaveValue("");
    expect(screen.queryByText(/\$67\.500/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Esperado:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Diferencias/)).not.toBeInTheDocument();
  });

  it("exige contar todos los métodos antes de mostrar el esperado", async () => {
    renderCierre();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Efectivo contado (COP)"), "67500");
    await user.click(screen.getByRole("button", { name: "Registrar conteo y ver diferencias" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/Transferencia:.*Si no hubo, escribe 0/);
    expect(screen.queryByText(/Esperado:/)).not.toBeInTheDocument();
    expect(cerrarTurnoAction).not.toHaveBeenCalled();
  });

  it("al registrar el conteo lo bloquea y revela esperado y diferencias sin cerrar", async () => {
    renderCierre();
    await contar("60000");

    expect(screen.getByLabelText("Efectivo contado (COP)")).toHaveAttribute("readonly");
    expect(screen.getByText("Esperado: $67.500")).toBeInTheDocument();
    expect(screen.getByText(/Diferencias \(contado − esperado\)/)).toBeInTheDocument();
    expect(screen.getByText(/obligatoria por diferencia/)).toBeInTheDocument();
    expect(cerrarTurnoAction).not.toHaveBeenCalled();
  });

  it("con diferencia, no cierra sin observación", async () => {
    renderCierre();
    const user = await contar("60000");

    await user.click(screen.getByRole("button", { name: "Cerrar turno de forma inmutable" }));

    expect(screen.getByText(/Debes escribir una observación/)).toBeInTheDocument();
    expect(cerrarTurnoAction).not.toHaveBeenCalled();
  });

  it("con la caja cuadrada, envía el conteo registrado al cerrar", async () => {
    cerrarTurnoAction.mockResolvedValue({ ok: false, code: "NETWORK", message: "Sin conexión" });
    renderCierre();
    const user = await contar("67500");

    await user.click(screen.getByRole("button", { name: "Cerrar turno de forma inmutable" }));

    expect(cerrarTurnoAction).toHaveBeenCalledWith(
      expect.objectContaining({
        contadoEfectivoCop: 67_500,
        contadoTransferenciaCop: 4_000,
        contadoOtroCop: 0,
      }),
    );
  });
});
