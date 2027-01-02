import { expect, test } from "@playwright/test";

import { DEMO_USERS, loginAs } from "./helpers";

// Ids fijos del seed demo (scripts/seed.mjs).
const SEDE_CENTRO = "a1000000-0000-4000-8000-000000000001";
const SEDE_TATACOA = "b1000000-0000-4000-8000-000000000001";
// Con una sola sede, /app entra directo a ella: a la caja si hay turno abierto o a turno si no.
const urlCajaDe = (sedeId: string) => new RegExp(`/app/sedes/${sedeId}/(caja|turno)$`);

test.describe("Autenticación y control de acceso", () => {
  test("sin sesión, /app redirige al login conservando el destino", async ({ page }) => {
    await page.goto("/app");

    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
    await expect(page.getByRole("heading", { name: "Entra a tu caja" })).toBeVisible();
  });

  test("sin sesión, /admin redirige al login conservando el destino", async ({ page }) => {
    await page.goto("/admin");

    await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
    await expect(page.getByRole("heading", { name: "Entra a tu caja" })).toBeVisible();
  });

  test("credenciales inválidas muestran un error genérico y conservan el correo", async ({
    page,
  }) => {
    await loginAs(page, DEMO_USERS.owner, "ContraseñaIncorrecta1");

    await expect(page.locator('[data-slot="alert"]')).toContainText(
      "Correo o contraseña incorrectos.",
    );
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel("Correo electrónico")).toHaveValue(DEMO_USERS.owner);
  });

  test("el dueño inicia sesión, ve su parqueadero y puede cerrar sesión", async ({ page }) => {
    await loginAs(page, DEMO_USERS.owner);

    // Con varias sedes, el dueño elige en cuál operar.
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: "Hola, Marcela." })).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Entrar a la caja de la sede Centro de Parqueadero El Centro",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Entrar a la caja de la sede La Terminal de Parqueadero El Centro",
      }),
    ).toBeVisible();
    await expect(page.getByText("Parqueadero La Tatacoa")).toHaveCount(0);

    await page.goto("/login");
    await expect(page).toHaveURL(/\/app$/);

    await page.getByRole("button", { name: "Salir" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Entra a tu caja" })).toBeVisible();
  });

  test("el cajero solo ve la sede asignada (Sede Centro)", async ({ page }) => {
    await loginAs(page, DEMO_USERS.cashier);

    await expect(page).toHaveURL(urlCajaDe(SEDE_CENTRO));
    await expect(page.getByText("Cajero", { exact: true })).toBeVisible();
    await expect(page.getByText(/Parqueadero El Centro · /)).toBeVisible();
    await expect(page.getByText("La Terminal")).toHaveCount(0);
  });

  test("un dueño de otro tenant no ve datos de Parqueadero El Centro", async ({ page }) => {
    await loginAs(page, DEMO_USERS.otherOwner);

    await expect(page).toHaveURL(urlCajaDe(SEDE_TATACOA));
    await expect(page.getByText(/Parqueadero La Tatacoa · /)).toBeVisible();
    await expect(page.getByText("Parqueadero El Centro")).toHaveCount(0);
  });

  test("el super-admin aterriza en /admin y /app lo devuelve al panel de plataforma", async ({
    page,
  }) => {
    await loginAs(page, DEMO_USERS.platformAdmin);

    await expect(page).toHaveURL(/\/admin$/);
    await expect(
      page.getByRole("heading", { name: "Centro de control ZonaParkCol" }),
    ).toBeVisible();
    await expect(page.getByRole("main").getByText(DEMO_USERS.platformAdmin)).toBeVisible();
    await expect(page.getByText("Parqueadero El Centro")).toHaveCount(0);

    await page.goto("/app");
    await expect(page).toHaveURL(/\/admin$/);
  });

  test("un usuario sin membresía ni rol de plataforma no puede entrar a /admin", async ({
    page,
  }) => {
    await loginAs(page, DEMO_USERS.cashier);

    await expect(page).toHaveURL(urlCajaDe(SEDE_CENTRO));
    await page.goto("/admin");
    await expect(page).toHaveURL(urlCajaDe(SEDE_CENTRO));
    await expect(page.getByText("Centro de control ZonaParkCol")).toHaveCount(0);
  });

  test("una ruta inexistente muestra la página 404 de marca", async ({ page }) => {
    const response = await page.goto("/ruta-que-no-existe");
    expect(response?.status()).toBe(404);

    await expect(page.getByRole("heading", { name: "Esta zona no existe." })).toBeVisible();
    await page.getByRole("link", { name: "Volver al inicio" }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
