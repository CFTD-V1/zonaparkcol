import { expect, test, type Page } from "@playwright/test";

import {
  abrirTurno,
  abrirTurnoConVehiculo,
  cambiarEstadoTenant,
  crearParqueaderoE2E,
  type ParqueaderoE2E,
} from "./caja-fixtures";
import { createAdminClient, loginAs } from "./helpers";

/** Inicia sesión y espera a entrar a la sede, para no cortar el login con otra navegación. */
async function entrarComoCajero(page: Page, parqueadero: ParqueaderoE2E) {
  await loginAs(page, parqueadero.cajeroEmail);
  await expect(page).toHaveURL(new RegExp(`/app/sedes/${parqueadero.sedeId}/`));
}

// Sede del otro tenant del seed demo (Parqueadero La Tatacoa).
const SEDE_OTRO_TENANT = "b1000000-0000-4000-8000-000000000001";

const rutaSede = (p: ParqueaderoE2E, pantalla: "turno" | "caja" | "salida" | "cierre") =>
  `/app/sedes/${p.sedeId}/${pantalla}`;

async function contarCaja(page: Page, efectivo: string, transferencia: string, otro = "0") {
  await page.getByLabel("Efectivo contado (COP)").fill(efectivo);
  await page.getByLabel("Transferencia contada (COP)").fill(transferencia);
  await page.getByLabel("Otro medio contado (COP)").fill(otro);
  await page.getByRole("button", { name: "Registrar conteo y ver diferencias" }).click();
}

test.describe("Operación de caja", () => {
  test("turno completo: abrir, registrar entrada, cobrar con cambio, ver tiquete y cerrar a ciegas", async ({
    page,
  }) => {
    // Recorre un turno entero (unos 20 pasos de UI): necesita más tiempo que una prueba corta.
    test.slow();
    const parqueadero = await crearParqueaderoE2E();
    await loginAs(page, parqueadero.cajeroEmail);

    // Sin turno abierto, la sede lleva a abrir turno.
    await expect(page).toHaveURL(new RegExp(`${rutaSede(parqueadero, "turno")}$`));
    await page.getByLabel("Base de efectivo inicial (COP)").fill("50000");
    await page.getByRole("button", { name: /Abrir turno/ }).click();
    await expect(page.getByText("Ya hay un turno abierto en esta sede")).toBeVisible();

    // Entrada: la placa se normaliza (minúsculas y espacios).
    await page.goto(rutaSede(parqueadero, "caja"));
    await page.getByLabel("Placa", { exact: true }).fill("abc 123");
    await page.getByRole("button", { name: "Registrar entrada" }).click();
    await expect(
      page.getByText("Entrada registrada: ABC123 · Tiquete #1", { exact: true }),
    ).toBeVisible();

    // Salida: buscar la placa, cobrar en efectivo y ver el cambio.
    await page.goto(rutaSede(parqueadero, "salida"));
    await page.getByLabel("Placa", { exact: true }).fill("ABC123");
    await page.getByRole("button", { name: "Buscar", exact: true }).click();
    await expect(page.getByText("Total a cobrar")).toBeVisible();
    await page.getByLabel("Efectivo recibido (COP)").fill("5000");
    await expect(page.getByText("Cambio: $1.500")).toBeVisible();
    await page.getByRole("button", { name: "Confirmar cobro de $3.500" }).click();

    // Tiquete digital con los datos exigidos y opción de imprimir.
    await expect(
      page.getByRole("heading", { name: "Tiquete #1 · ABC123", exact: true }),
    ).toBeVisible();
    const tiquete = page.getByLabel("Tiquete de salida número 1 para la placa ABC123");
    await expect(tiquete.getByText("Tarifa congelada al entrar")).toBeVisible();
    for (const dato of ["Entrada", "Salida", "Duración", "Sede", "Método de pago"]) {
      await expect(
        tiquete.locator("dt").filter({ hasText: new RegExp(`^${dato}$`) }),
      ).toBeVisible();
    }
    await expect(tiquete.getByText("Sede E2E", { exact: true })).toBeVisible();

    // Ancho de impresión: 80 mm por defecto, se puede cambiar a 58 mm.
    const anchos = page.getByRole("group", { name: "Ancho de impresión del tiquete" });
    await expect(anchos.getByRole("button", { name: "80 mm" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await anchos.getByRole("button", { name: "58 mm" }).click();
    await expect(anchos.getByRole("button", { name: "58 mm" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.evaluate(() => {
      window.print = () => document.body.setAttribute("data-impreso", "si");
    });
    await page.getByRole("button", { name: "Imprimir tiquete" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-impreso", "si");

    // Cierre a ciegas: el esperado aparece solo después de registrar el conteo.
    await page.goto(rutaSede(parqueadero, "cierre"));
    await expect(page.getByLabel("Efectivo contado (COP)")).toHaveValue("");
    await expect(page.getByText(/Esperado:/)).toHaveCount(0);
    await contarCaja(page, "53500", "0");
    await expect(page.getByText("Esperado: $53.500")).toBeVisible();
    await expect(page.getByLabel("Efectivo contado (COP)")).toHaveAttribute("readonly");

    // El conteo quedó fijo en el servidor: recargar no permite volver a escribirlo.
    await page.reload();
    await expect(page.getByLabel("Efectivo contado (COP)")).toHaveValue("53500");
    await expect(page.getByLabel("Efectivo contado (COP)")).toHaveAttribute("readonly");
    const { data: conteo } = await createAdminClient()
      .from("turno_conteos")
      .select("contado_efectivo_cop, contado_transferencia_cop")
      .eq("sede_id", parqueadero.sedeId)
      .single();
    expect(conteo).toEqual({ contado_efectivo_cop: 53_500, contado_transferencia_cop: 0 });

    await page.getByRole("button", { name: "Cerrar turno de forma inmutable" }).click();
    await expect(
      page.getByRole("heading", { name: "Comprobante de cierre inmutable" }),
    ).toBeVisible();

    const { data: turno } = await createAdminClient()
      .from("turnos")
      .select("estado, contado_efectivo_cop, diferencia_efectivo_cop, total_ventas_cop")
      .eq("sede_id", parqueadero.sedeId)
      .single();
    expect(turno).toEqual({
      estado: "cerrado",
      contado_efectivo_cop: 53_500,
      diferencia_efectivo_cop: 0,
      total_ventas_cop: 3_500,
    });
  });

  test("la placa se valida en línea y una placa ya estacionada no entra dos veces", async ({
    page,
  }) => {
    const parqueadero = await crearParqueaderoE2E();
    await abrirTurno(parqueadero);
    await entrarComoCajero(page, parqueadero);
    await page.goto(rutaSede(parqueadero, "caja"));

    const placa = page.getByLabel("Placa", { exact: true });
    await placa.fill("AB1");
    await page.getByRole("button", { name: "Registrar entrada" }).click();
    await expect(page.locator("#placa-error")).toContainText("formato colombiano");
    await expect(placa).toHaveAttribute("aria-invalid", "true");

    await placa.fill("XYZ987");
    await page.getByRole("button", { name: "Registrar entrada" }).click();
    // La numeración es por sede: el primer tiquete de esta sede es el #1.
    await expect(
      page.getByText("Entrada registrada: XYZ987 · Tiquete #1", { exact: true }),
    ).toBeVisible();

    // Lector de código de barras: escribe como un teclado muy rápido y termina con Enter.
    await page.goto(rutaSede(parqueadero, "caja"));
    await page.getByLabel("Placa", { exact: true }).focus();
    await page.keyboard.type("QWE456", { delay: 0 });
    await page.keyboard.press("Enter");
    await expect(
      page.getByText("Entrada registrada: QWE456 · Tiquete #2", { exact: true }),
    ).toBeVisible();

    await page.goto(rutaSede(parqueadero, "caja"));
    await page.getByLabel("Placa", { exact: true }).fill("XYZ987");
    await page.getByRole("button", { name: "Registrar entrada" }).click();
    await expect(page.getByText(/La placa XYZ987 ya tiene un ticket abierto/)).toBeVisible();

    await page.getByRole("link", { name: "Ir a la salida", exact: true }).click();
    await expect(page).toHaveURL(/\/salida\?placa=XYZ987$/);
    await expect(page.getByText("Total a cobrar")).toBeVisible();

    const { count } = await createAdminClient()
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("sede_id", parqueadero.sedeId);
    // XYZ987 una sola vez (el duplicado se rechazó) más QWE456 del lector.
    expect(count).toBe(2);
  });

  test("el cajero no puede operar otra sede ni ver datos de otro tenant", async ({ page }) => {
    const parqueadero = await crearParqueaderoE2E();
    await entrarComoCajero(page, parqueadero);

    for (const sedeAjena of [parqueadero.otraSedeId, SEDE_OTRO_TENANT]) {
      for (const pantalla of ["caja", "salida", "cierre"]) {
        await page.goto(`/app/sedes/${sedeAjena}/${pantalla}`);
        await expect(page.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();
        await expect(page.getByText("Parqueadero La Tatacoa")).toHaveCount(0);
        await expect(page.getByText("Sede E2E Norte")).toHaveCount(0);
      }
    }
  });

  test("regla de oro: con el tenant suspendido se cobra la salida y se cierra el turno", async ({
    page,
  }) => {
    const parqueadero = await crearParqueaderoE2E();
    await abrirTurnoConVehiculo(parqueadero, "SUS123");
    await cambiarEstadoTenant(parqueadero.tenantId, "suspended");

    await entrarComoCajero(page, parqueadero);
    await page.goto(`${rutaSede(parqueadero, "salida")}?placa=SUS123`);
    await expect(
      page.getByText("Suscripción suspendida por mora. La salida de vehículos sigue disponible."),
    ).toBeVisible();

    await page.getByRole("radio", { name: /Transferencia/ }).click();
    await page.getByRole("button", { name: "Confirmar cobro de $3.500" }).click();
    await expect(
      page.getByRole("heading", { name: "Tiquete #1 · SUS123", exact: true }),
    ).toBeVisible();

    await page.goto(rutaSede(parqueadero, "cierre"));
    await contarCaja(page, "50000", "3500");
    await expect(page.getByText("Esperado: $3.500")).toBeVisible();
    await page.getByRole("button", { name: "Cerrar turno de forma inmutable" }).click();
    await expect(
      page.getByRole("heading", { name: "Comprobante de cierre inmutable" }),
    ).toBeVisible();

    const admin = createAdminClient();
    const { data: ticket } = await admin
      .from("tickets")
      .select("estado, total_cop")
      .eq("sede_id", parqueadero.sedeId)
      .single();
    expect(ticket).toEqual({ estado: "cerrado", total_cop: 3_500 });

    const { data: tenant } = await admin
      .from("tenants")
      .select("status")
      .eq("id", parqueadero.tenantId)
      .single();
    expect(tenant?.status).toBe("suspended");
  });
});
