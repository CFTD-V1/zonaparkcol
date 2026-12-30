import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CajaCierre } from "@/components/caja/caja-cierre";
import { SedeCajaProvider } from "@/components/caja/sede-context";
import type { EstadoCaja, TurnoRecibo } from "@/modules/caja/types";

const { cerrarTurnoAction, registrarConteoTurnoAction } = vi.hoisted(() => ({
  cerrarTurnoAction: vi.fn(),
  registrarConteoTurnoAction: vi.fn(),
}));

vi.mock("@/modules/caja/actions", () => ({ cerrarTurnoAction, registrarConteoTurnoAction }));

const SEDE_ID = "a1000000-0000-4000-8000-000000000001";
const TURNO_ID = "b1000000-0000-4000-8000-000000000001";
const ESPERADO = { efectivo: 67_500, transferencia: 4_000, otro: 0, total: 71_500 };

const turnoBase = {
  id: TURNO_ID,
  cajero_nombre: "Cajero Uno",
  abierto_at: "2026-12-30T12:00:00.000Z",
  base_efectivo_cop: 50_000,
  estado: "abierto",
  cerrado_at: null,
};

/** Lo que envía el servidor a un cajero antes de contar: sin ventas ni esperado. */
function estadoOculto(): EstadoCaja {
  return {
    es_admin: false,
    es_admin_activo: false,
    rol: "cashier",
    ultimo_turno_cerrado: null,
    turno_abierto: {
      turno: { ...turnoBase, total_ventas_cop: null },
      resumen: {
        montos_ocultos: true,
        conteo_registrado_at: null,
        total_vehiculos: 3,
        total_mensualidades: 0,
        total_ventas_cop: null,
        ventas: null,
        devoluciones_ajustes: null,
        esperado: null,
        contado: null,
        diferencias: null,
        tickets_abiertos: [],
      },
    },
  } as unknown as EstadoCaja;
}

/** Respuesta de registrar_conteo_turno: conteo fijo, esperado y diferencias del servidor. */
function reciboConConteo(contado: { efectivo: number; transferencia: number; otro: number }) {
  return {
    turno: { ...turnoBase, total_ventas_cop: 21_500 },
    sede: {
      id: SEDE_ID,
      name: "Sede Centro",
      address: "Calle 5 # 4-21",
      city: "Neiva",
      department: "Huila",
    },
    resumen: {
      montos_ocultos: false,
      conteo_registrado_at: "2026-12-30T20:00:00.000Z",
      total_vehiculos: 3,
      total_mensualidades: 0,
      total_ventas_cop: 21_500,
      ventas: { efectivo: 17_500, transferencia: 4_000, otro: 0, total: 21_500 },
      devoluciones_ajustes: { efectivo: 0, transferencia: 0, otro: 0, total: 0 },
      esperado: ESPERADO,
      contado: { ...contado, total: contado.efectivo + contado.transferencia + contado.otro },
      diferencias: {
        efectivo: contado.efectivo - ESPERADO.efectivo,
        transferencia: contado.transferencia - ESPERADO.transferencia,
        otro: contado.otro - ESPERADO.otro,
        total: contado.efectivo + contado.transferencia + contado.otro - ESPERADO.total,
      },
      tickets_abiertos: [],
    },
    idempotente: false,
  } as unknown as TurnoRecibo;
}

function renderCierre() {
  render(
    <SedeCajaProvider
      value={{ sedeId: SEDE_ID, estado: estadoOculto(), refrescar: vi.fn(async () => {}) }}
    >
      <CajaCierre />
    </SedeCajaProvider>,
  );
}

async function escribirConteo(efectivo: string, transferencia = "4000", otro = "0") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Efectivo contado (COP)"), efectivo);
  await user.type(screen.getByLabelText("Transferencia contada (COP)"), transferencia);
  await user.type(screen.getByLabelText("Otro medio contado (COP)"), otro);
  return user;
}

async function registrar(efectivo: string) {
  registrarConteoTurnoAction.mockResolvedValue({
    ok: true,
    data: reciboConConteo({ efectivo: Number(efectivo), transferencia: 4_000, otro: 0 }),
  });
  const user = await escribirConteo(efectivo);
  await user.click(screen.getByRole("button", { name: "Registrar conteo y ver diferencias" }));
  return user;
}

describe("CajaCierre · arqueo a ciegas", () => {
  beforeEach(() => {
    cerrarTurnoAction.mockReset();
    registrarConteoTurnoAction.mockReset();
  });

  it("arranca con los campos vacíos y sin montos: el servidor no los envió", () => {
    renderCierre();

    expect(screen.getByLabelText("Efectivo contado (COP)")).toHaveValue("");
    expect(screen.getByLabelText("Transferencia contada (COP)")).toHaveValue("");
    expect(screen.getByLabelText("Otro medio contado (COP)")).toHaveValue("");
    expect(screen.getByText(/se muestran después de registrar el conteo/)).toBeInTheDocument();
    expect(screen.queryByText(/Esperado:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Diferencias/)).not.toBeInTheDocument();
  });

  it("exige contar todos los métodos antes de enviar el conteo", async () => {
    renderCierre();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Efectivo contado (COP)"), "67500");
    await user.click(screen.getByRole("button", { name: "Registrar conteo y ver diferencias" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/Transferencia:.*Si no hubo, escribe 0/);
    expect(registrarConteoTurnoAction).not.toHaveBeenCalled();
  });

  it("registra el conteo en el servidor, lo bloquea y muestra esperado y diferencias", async () => {
    renderCierre();
    await registrar("60000");

    expect(registrarConteoTurnoAction).toHaveBeenCalledWith(
      expect.objectContaining({
        turnoId: TURNO_ID,
        contadoEfectivoCop: 60_000,
        contadoTransferenciaCop: 4_000,
        contadoOtroCop: 0,
      }),
    );
    expect(screen.getByLabelText("Efectivo contado (COP)")).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Efectivo contado (COP)")).toHaveValue("60000");
    expect(screen.getByText("Esperado: $67.500")).toBeInTheDocument();
    expect(screen.getByText(/Diferencias \(contado − esperado\)/)).toBeInTheDocument();
    expect(screen.getByText(/obligatoria por diferencia/)).toBeInTheDocument();
    expect(cerrarTurnoAction).not.toHaveBeenCalled();
  });

  it("con diferencia, no cierra sin observación", async () => {
    renderCierre();
    const user = await registrar("60000");

    await user.click(screen.getByRole("button", { name: "Cerrar turno de forma inmutable" }));

    expect(screen.getByText(/Debes escribir una observación/)).toBeInTheDocument();
    expect(cerrarTurnoAction).not.toHaveBeenCalled();
  });

  it("con la caja cuadrada, cierra con el conteo que fijó el servidor", async () => {
    cerrarTurnoAction.mockResolvedValue({ ok: false, code: "NETWORK", message: "Sin conexión" });
    renderCierre();
    const user = await registrar("67500");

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

describe("CajaCierre · errores y reintento", () => {
  beforeEach(() => {
    cerrarTurnoAction.mockReset();
    registrarConteoTurnoAction.mockReset();
  });

  it("si falla la red al registrar el conteo, avisa, no revela nada y reintenta con el mismo id", async () => {
    registrarConteoTurnoAction.mockResolvedValueOnce({
      ok: false,
      code: "NETWORK",
      message: "No hay conexión con el servidor.",
    });
    renderCierre();
    const user = await escribirConteo("67500");
    const boton = screen.getByRole("button", { name: "Registrar conteo y ver diferencias" });

    await user.click(boton);

    expect(screen.getByText("No se pudo registrar el conteo")).toBeInTheDocument();
    expect(screen.getByText("No hay conexión con el servidor.")).toBeInTheDocument();
    expect(screen.queryByText(/Esperado:/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Efectivo contado (COP)")).not.toHaveAttribute("readonly");

    registrarConteoTurnoAction.mockResolvedValueOnce({
      ok: true,
      data: reciboConConteo({ efectivo: 67_500, transferencia: 4_000, otro: 0 }),
    });
    await user.click(boton);

    const primero = registrarConteoTurnoAction.mock.calls[0]?.[0];
    const segundo = registrarConteoTurnoAction.mock.calls[1]?.[0];
    expect(segundo?.clientOperationId).toBe(primero?.clientOperationId);
    expect(screen.getByText("Esperado: $67.500")).toBeInTheDocument();
  });

  it("si falla la red al cerrar, muestra el error y reintenta con el mismo id de operación", async () => {
    cerrarTurnoAction.mockResolvedValue({
      ok: false,
      code: "NETWORK",
      message: "No hay conexión con el servidor.",
    });
    renderCierre();
    const user = await registrar("67500");
    const cerrar = screen.getByRole("button", { name: "Cerrar turno de forma inmutable" });

    await user.click(cerrar);
    expect(screen.getByText("No se pudo cerrar el turno")).toBeInTheDocument();

    await user.click(cerrar);
    expect(cerrarTurnoAction).toHaveBeenCalledTimes(2);
    const primero = cerrarTurnoAction.mock.calls[0]?.[0];
    const segundo = cerrarTurnoAction.mock.calls[1]?.[0];
    expect(segundo?.clientOperationId).toBe(primero?.clientOperationId);
  });

  it("muestra el comprobante inmutable cuando el cierre se confirma", async () => {
    cerrarTurnoAction.mockResolvedValue({
      ok: true,
      data: {
        ...reciboConConteo({ efectivo: 67_500, transferencia: 4_000, otro: 0 }),
        turno: {
          ...turnoBase,
          estado: "cerrado",
          cerrado_at: "2026-12-30T20:05:00.000Z",
          total_ventas_cop: 21_500,
        },
      },
    });
    renderCierre();
    const user = await registrar("67500");

    await user.click(screen.getByRole("button", { name: "Cerrar turno de forma inmutable" }));

    expect(
      screen.getByRole("heading", { name: "Comprobante de cierre inmutable" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Cerrar turno/ })).not.toBeInTheDocument();
  });
});
