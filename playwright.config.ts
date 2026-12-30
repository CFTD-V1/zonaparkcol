import { existsSync } from "node:fs";
import path from "node:path";

import { defineConfig, devices } from "@playwright/test";

// Las pruebas E2E necesitan la URL y las llaves locales de Supabase.
// Next.js carga .env.local por su cuenta; aquí lo cargamos para el cliente admin de los tests.
const envFile = path.resolve(process.cwd(), ".env.local");
if (existsSync(envFile) && !process.env.NEXT_PUBLIC_SUPABASE_URL) {
  process.loadEnvFile(envFile);
}

const port = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [["github"], ["list"]]
    : [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    // El service worker se instala en cada contexto nuevo y precachea la landing: en paralelo
    // eso solo agrega carga. Se bloquea por defecto y tests/e2e/pwa.spec.ts lo habilita.
    serviceWorkers: "block",
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // Servidor de producción: pruebas más rápidas y cercanas al entorno real.
        command: `npm run build && npm run start -- -p ${port}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 240_000,
      },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
