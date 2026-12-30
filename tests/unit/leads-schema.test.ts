import { describe, expect, it } from "vitest";

import {
  COLOMBIAN_CITIES,
  demoRequestSchema,
  normalizeColombianMobile,
} from "@/modules/leads/schema";

describe("normalizeColombianMobile", () => {
  it.each([
    ["3101234567", "+573101234567"],
    ["310 123 4567", "+573101234567"],
    ["310-123-4567", "+573101234567"],
    ["(310) 123.4567", "+573101234567"],
    ["+57 310 123 4567", "+573101234567"],
    ["573101234567", "+573101234567"],
    ["+57 (310) 123-4567", "+573101234567"],
    ["  300 987 6543  ", "+573009876543"],
  ])("normaliza un celular colombiano válido (%s → %s)", (input, expected) => {
    expect(normalizeColombianMobile(input)).toBe(expected);
  });

  it.each([
    "",
    "12345",
    "310123456", // 9 dígitos
    "31012345678", // 11 dígitos
    "6011234567", // fijo de Bogotá, no celular
    "310123456a",
    "+1 310 123 4567",
    "+57 310 123 456", // incompleto con indicativo
    "57 310 123 456", // incompleto sin '+'
    "+5731012345678",
  ])("rechaza números que no son celulares colombianos: %s", (input) => {
    expect(normalizeColombianMobile(input)).toBeNull();
  });
});

describe("demoRequestSchema", () => {
  const validForm = {
    name: "  Marcela Ramírez ",
    parkingName: " Parqueadero El Centro ",
    city: "Neiva",
    whatsapp: "310 123 4567",
    sedeCount: "2",
    message: "  Manejo mensualidades y motos.  ",
  };

  it("acepta y normaliza datos de FormData (strings)", () => {
    const parsed = demoRequestSchema.parse(validForm);

    expect(parsed).toEqual({
      name: "Marcela Ramírez",
      parkingName: "Parqueadero El Centro",
      city: "Neiva",
      whatsapp: "+573101234567",
      sedeCount: 2,
      message: "Manejo mensualidades y motos.",
    });
  });

  it("convierte un mensaje vacío o solo con espacios en null", () => {
    expect(demoRequestSchema.parse({ ...validForm, message: "   " }).message).toBeNull();
    expect(demoRequestSchema.parse({ ...validForm, message: undefined }).message).toBeNull();
  });

  it("acepta todas las ciudades del catálogo", () => {
    for (const city of COLOMBIAN_CITIES) {
      expect(demoRequestSchema.safeParse({ ...validForm, city }).success).toBe(true);
    }
  });

  it("rechaza una ciudad fuera del catálogo", () => {
    const result = demoRequestSchema.safeParse({ ...validForm, city: "Medellín" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Selecciona una ciudad.");
    }
  });

  it("rechaza nombres demasiado cortos", () => {
    const result = demoRequestSchema.safeParse({ ...validForm, name: "A" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Escribe tu nombre completo.");
    }
  });

  it("rechaza un WhatsApp inválido con mensaje para el usuario", () => {
    const result = demoRequestSchema.safeParse({ ...validForm, whatsapp: "12345" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "Escribe un celular colombiano de 10 dígitos (ej. 310 123 4567).",
      );
    }
  });

  it.each(["0", "501", "1.5", "abc", ""])(
    "rechaza una cantidad de sedes inválida: %s",
    (sedeCount) => {
      const result = demoRequestSchema.safeParse({ ...validForm, sedeCount });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe("Indica entre 1 y 500 sedes.");
      }
    },
  );

  it("acepta los extremos del rango de sedes", () => {
    expect(demoRequestSchema.safeParse({ ...validForm, sedeCount: "1" }).success).toBe(true);
    expect(demoRequestSchema.safeParse({ ...validForm, sedeCount: "500" }).success).toBe(true);
  });

  it("rechaza mensajes de más de 600 caracteres", () => {
    const result = demoRequestSchema.safeParse({ ...validForm, message: "x".repeat(601) });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("El mensaje no puede superar 600 caracteres.");
    }
  });
});
