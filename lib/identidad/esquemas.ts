import { z } from "zod";

export const esquemaLogin = z.object({
  usuario: z.string().trim().min(1).max(64),
  contrasena: z.string().min(1).max(128),
});

/** Sin `otp`, la reautenticación envía un código nuevo al correo. */
export const esquemaOtp = z.object({
  otp: z.string().regex(/^\d{6}$/, "El código tiene 6 dígitos").optional(),
});
