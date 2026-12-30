import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Ingresa un correo electrónico válido." })),
  password: z
    .string()
    .min(8, { error: "La contraseña debe tener al menos 8 caracteres." })
    .max(72, { error: "La contraseña es demasiado larga." }),
});

export type LoginInput = z.infer<typeof loginSchema>;
