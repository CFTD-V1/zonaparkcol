import { expect, test } from "@playwright/test";

import { createAdminClient, loadTestEnv } from "./helpers";

test.describe("Landing pública", () => {
  test("presenta la propuesta, el precio de lanzamiento y el cotizador interactivo", async ({
    page,
  }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Tu parqueadero");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("sin papelitos.");
    await expect(page.getByText("Piloto abierto en Neiva y el Huila")).toBeVisible();
    await expect(page.getByText("$79.999").first()).toBeVisible();

    await page.waitForLoadState("networkidle");
    const calculator = page.getByRole("region", { name: "Calculadora de mensualidad" });
    const addSede = calculator.getByRole("button", { name: "Agregar una sede" });
    await addSede.scrollIntoViewIfNeeded();
    await addSede.click();

    await expect(calculator).toContainText("$159.998");
    await expect(calculator).toContainText(/2\s*sedes/);
  });

  test("publica datos estructurados JSON-LD coherentes con el precio de lanzamiento", async ({
    page,
  }) => {
    await page.goto("/");

    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(jsonLd).toBeTruthy();

    const parsed = JSON.parse(jsonLd ?? "{}") as {
      "@type"?: string;
      name?: string;
      offers?: { price?: string; priceCurrency?: string };
    };

    expect(parsed["@type"]).toBe("SoftwareApplication");
    expect(parsed.name).toBe("ZonaParkCol");
    expect(parsed.offers).toMatchObject({ price: "79999", priceCurrency: "COP" });
  });

  test("permite navegar por anclas y abrir las preguntas frecuentes", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: "Ver cómo funciona" }).click();
    await expect(page).toHaveURL(/#como-funciona$/);

    const faq = page.locator("details").filter({ hasText: "¿Necesito internet todo el tiempo?" });
    await faq.locator("summary").click();
    await expect(faq).toHaveAttribute("open", "");
    await expect(faq.getByText("ZonaParkCol sincroniza lo pendiente")).toBeVisible();
  });

  test("un visitante anónimo puede enviar una solicitud de demo que queda guardada", async ({
    page,
  }) => {
    loadTestEnv();
    const admin = createAdminClient();
    const suffix = String(Date.now() % 10_000_000).padStart(7, "0");
    const localMobile = `310${suffix}`;
    const normalizedMobile = `+57${localMobile}`;
    const marker = `e2e-${suffix}`;

    // Limpia restos de una ejecución interrumpida con el mismo número (poco probable).
    await admin.from("demo_requests").delete().eq("whatsapp", normalizedMobile);

    try {
      await page.goto("/#demo");
      await page.getByLabel("Tu nombre").fill("Prueba E2E");
      await page
        .getByLabel("WhatsApp")
        .fill(`${localMobile.slice(0, 3)} ${localMobile.slice(3, 6)} ${localMobile.slice(6)}`);
      await page.getByLabel("Nombre del parqueadero").fill("Parqueadero Prueba E2E");
      await page.getByLabel("Ciudad").selectOption("Neiva");
      await page.getByLabel("¿Cuántas sedes tienes?").fill("2");
      await page.getByLabel(/¿Algo que debamos saber\?/).fill(`Solicitud automatizada ${marker}`);
      await page.getByRole("button", { name: "Solicitar demo gratis" }).click();

      const status = page.getByRole("status").filter({ hasText: "Solicitud recibida" });
      await expect(status).toBeVisible();
      await expect(status.getByText("Solicitud recibida")).toBeVisible();

      const { data, error } = await admin
        .from("demo_requests")
        .select("id, name, parking_name, city, whatsapp, sede_count, message, status")
        .eq("whatsapp", normalizedMobile)
        .maybeSingle();

      expect(error).toBeNull();
      expect(data).toMatchObject({
        name: "Prueba E2E",
        parking_name: "Parqueadero Prueba E2E",
        city: "Neiva",
        whatsapp: normalizedMobile,
        sede_count: 2,
        message: `Solicitud automatizada ${marker}`,
        status: "new",
      });
    } finally {
      await admin.from("demo_requests").delete().eq("whatsapp", normalizedMobile);
    }
  });

  test("el formulario de demo muestra errores de validación sin perder lo escrito", async ({
    page,
  }) => {
    await page.goto("/#demo");

    await page.getByLabel("Tu nombre").fill("A");
    await page.getByLabel("WhatsApp").fill("12345");
    await page.getByRole("button", { name: "Solicitar demo gratis" }).click();

    await expect(page.locator('[data-slot="alert"]')).toContainText("Revisa los datos marcados.");
    await expect(page.getByText("Escribe tu nombre completo.")).toBeVisible();
    await expect(
      page.getByText("Escribe un celular colombiano de 10 dígitos (ej. 310 123 4567)."),
    ).toBeVisible();
    await expect(page.getByLabel("Tu nombre")).toHaveValue("A");
    await expect(page.getByLabel("WhatsApp")).toHaveValue("12345");
  });
});
