import { describe, expect, it } from "vitest";

import {
  ROLE_LABELS,
  resolveLandingPath,
  roleLabel,
  sanitizeNextPath,
  type MemberRole,
} from "@/modules/identity/access";

describe("sanitizeNextPath", () => {
  it.each([
    ["/app", "/app"],
    ["/app/sedes?tab=caja", "/app/sedes?tab=caja"],
    ["/admin", "/admin"],
    ["/admin/tenants?page=2", "/admin/tenants?page=2"],
    ["  /app/caja  ", "/app/caja"],
  ])("acepta rutas internas permitidas (%s → %s)", (input, expected) => {
    expect(sanitizeNextPath(input)).toBe(expected);
  });

  it.each([
    "https://evil.example/app",
    "//evil.example/app",
    "/\\evil.example/app",
    "javascript:alert(1)",
    "/login",
    "/",
    "/app-falsa",
    "/administracion",
    "app",
    "",
    "   ",
  ])("rechaza destinos no permitidos o maliciosos: %s", (input) => {
    expect(sanitizeNextPath(input)).toBeNull();
  });

  it("rechaza valores que no son texto", () => {
    expect(sanitizeNextPath(null)).toBeNull();
    expect(sanitizeNextPath(undefined)).toBeNull();
    expect(sanitizeNextPath(["/app"])).toBeNull();
    expect(sanitizeNextPath(42)).toBeNull();
  });

  it("normaliza segmentos relativos sin salir del prefijo permitido", () => {
    expect(sanitizeNextPath("/app/../admin")).toBe("/admin");
    expect(sanitizeNextPath("/app/../login")).toBeNull();
  });
});

describe("resolveLandingPath", () => {
  it("envía al panel del parqueadero a dueños, administradores y cajeros", () => {
    expect(resolveLandingPath({ hasMembership: true, isPlatformAdmin: false })).toBe("/app");
  });

  it("envía al panel de plataforma a un super-admin sin parqueadero asignado", () => {
    expect(resolveLandingPath({ hasMembership: false, isPlatformAdmin: true })).toBe("/admin");
  });

  it("prioriza /app cuando el super-admin también tiene membresía", () => {
    expect(resolveLandingPath({ hasMembership: true, isPlatformAdmin: true })).toBe("/app");
  });

  it("envía a /app a un usuario sin membresía ni rol de plataforma (allí ve el estado vacío)", () => {
    expect(resolveLandingPath({ hasMembership: false, isPlatformAdmin: false })).toBe("/app");
  });
});

describe("roleLabel", () => {
  it("traduce los tres roles operativos al español", () => {
    const roles: MemberRole[] = ["owner", "admin", "cashier"];

    expect(roles.map(roleLabel)).toEqual(["Dueño", "Administrador", "Cajero"]);
    expect(ROLE_LABELS).toEqual({ owner: "Dueño", admin: "Administrador", cashier: "Cajero" });
  });
});
