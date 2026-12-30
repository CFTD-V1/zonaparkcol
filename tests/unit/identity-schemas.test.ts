import { describe, expect, it } from "vitest";

import { loginSchema } from "@/modules/identity/schemas";

describe("loginSchema", () => {
  it("normaliza correo y contraseña válidos", () => {
    const parsed = loginSchema.parse({
      email: "  Dueno@ZonaParkCol.co ",
      password: "ZonaPark2026",
    });

    expect(parsed).toEqual({
      email: "dueno@zonaparkcol.co",
      password: "ZonaPark2026",
    });
  });

  it("rechaza correos con formato inválido", () => {
    const result = loginSchema.safeParse({ email: "dueno-sin-arroba", password: "ZonaPark2026" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Ingresa un correo electrónico válido.");
    }
  });

  it("exige una contraseña de al menos 8 caracteres", () => {
    const result = loginSchema.safeParse({ email: "dueno@zonaparkcol.co", password: "corta" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "La contraseña debe tener al menos 8 caracteres.",
      );
    }
  });

  it("rechaza contraseñas que superan el límite de bcrypt (72 caracteres)", () => {
    const result = loginSchema.safeParse({
      email: "dueno@zonaparkcol.co",
      password: "a".repeat(73),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("La contraseña es demasiado larga.");
    }
  });

  it("rechaza valores ausentes o que no son texto", () => {
    expect(loginSchema.safeParse({ email: null, password: null }).success).toBe(false);
    expect(loginSchema.safeParse({}).success).toBe(false);
  });
});
