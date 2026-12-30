import { existsSync } from "node:fs";
import path from "node:path";

import type { Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../../src/types/database.types";

export const DEMO_PASSWORD = "ZonaPark2026";

export const DEMO_USERS = {
  owner: "dueno@zonaparkcol.co",
  admin: "admin@zonaparkcol.co",
  cashier: "cajero@zonaparkcol.co",
  otherOwner: "dueno2@zonaparkcol.co",
  platformAdmin: "plataforma@zonaparkcol.co",
} as const;

export function loadTestEnv(): void {
  const envFile = path.resolve(process.cwd(), ".env.local");
  if (existsSync(envFile) && !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    process.loadEnvFile(envFile);
  }
}

/** Cliente con service_role: solo para verificar/limpiar datos creados por las pruebas. */
export function createAdminClient(): SupabaseClient<Database> {
  loadTestEnv();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY para las pruebas E2E.",
    );
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function loginAs(page: Page, email: string, password = DEMO_PASSWORD): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar a mi parqueadero" }).click();
}
