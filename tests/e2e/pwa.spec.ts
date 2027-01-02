import { expect, test, type Page } from "@playwright/test";

import { DEMO_USERS, loginAs } from "./helpers";

/** Espera a que el service worker esté activo y controle la página actual. */
async function esperarServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), {
          once: true,
        }),
      );
    }
  });
}

/** Todas las URLs guardadas en las cachés de la PWA. */
async function urlsEnCache(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const urls: string[] = [];
    for (const nombre of await caches.keys()) {
      const cache = await caches.open(nombre);
      for (const request of await cache.keys()) {
        urls.push(request.url);
      }
    }
    return urls;
  });
}

test.describe("PWA instalable", () => {
  test.use({ serviceWorkers: "allow" });

  test("publica un manifest válido con íconos que existen", async ({ request }) => {
    const respuesta = await request.get("/manifest.webmanifest");
    expect(respuesta.status()).toBe(200);

    const manifest = await respuesta.json();
    expect(manifest).toMatchObject({
      name: "ZonaParkCol · Caja de parqueadero",
      short_name: "ZonaParkCol",
      lang: "es-CO",
      start_url: "/app",
      scope: "/",
      display: "standalone",
    });

    const propositos = manifest.icons.map((icono: { purpose: string }) => icono.purpose);
    expect(propositos).toEqual(expect.arrayContaining(["any", "maskable"]));
    expect(manifest.icons.map((icono: { sizes: string }) => icono.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );

    for (const icono of manifest.icons as Array<{ src: string }>) {
      const imagen = await request.get(icono.src);
      expect(imagen.status(), icono.src).toBe(200);
      expect(imagen.headers()["content-type"]).toBe("image/png");
    }
  });

  test("el service worker no se cachea en HTTP y solo ejecuta código propio", async ({
    request,
  }) => {
    const respuesta = await request.get("/sw.js");
    expect(respuesta.status()).toBe(200);
    expect(respuesta.headers()["cache-control"]).toContain("no-store");
    expect(respuesta.headers()["content-security-policy"]).toBe(
      "default-src 'self'; script-src 'self'",
    );
  });

  test("la landing carga sin errores ni recursos rotos y registra el service worker", async ({
    page,
  }) => {
    const errores: string[] = [];
    page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
    page.on("pageerror", (e) => errores.push(String(e)));
    page.on("response", (r) => {
      if (r.url().startsWith(new URL(page.url() || "http://x").origin) && r.status() >= 400) {
        errores.push(`${r.status()} ${r.url()}`);
      }
    });

    await page.goto("/");
    await esperarServiceWorker(page);

    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );
    expect(errores).toEqual([]);

    // Diagnóstico de Chromium: lista vacía = la app cumple los requisitos para instalarse.
    const cdp = await page.context().newCDPSession(page);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    expect(installabilityErrors).toEqual([]);
  });

  test("sin conexión, la landing carga desde la caché y la caja muestra la página offline", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await esperarServiceWorker(page);

    await context.setOffline(true);

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Tu parqueadero");

    await page.goto("/app");
    await expect(
      page.getByRole("heading", { name: "No hay internet en este equipo." }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Reintentar" })).toHaveAttribute("href", "/app");

    await context.setOffline(false);
  });

  test("después de usar la caja, la caché no guarda páginas autenticadas ni datos de Supabase", async ({
    page,
  }) => {
    await page.goto("/");
    await esperarServiceWorker(page);

    await loginAs(page, DEMO_USERS.cashier);
    await expect(page).toHaveURL(/\/app\/sedes\/[^/]+\/(caja|turno)$/);
    await page.getByRole("link", { name: "Salida y cobro" }).click();
    await expect(page).toHaveURL(/\/salida$/);

    const urls = await urlsEnCache(page);
    expect(urls.length).toBeGreaterThan(0);

    const origen = new URL(page.url()).origin;
    const prohibidas = urls.filter((url) => {
      const u = new URL(url);
      if (u.origin !== origen) {
        return true;
      }
      const permitida =
        ["/", "/offline", "/manifest.webmanifest"].includes(u.pathname) ||
        u.pathname.startsWith("/_next/static/") ||
        u.pathname.startsWith("/icons/");
      return !permitida || u.searchParams.has("_rsc");
    });
    expect(prohibidas).toEqual([]);
  });
});
