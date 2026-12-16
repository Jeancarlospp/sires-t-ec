// Contrato congelado: esquemas Zod compartidos (Zod 4).
import { z } from "zod";
import { ESTADOS } from "./tramite";

/** Cédula ecuatoriana: 10 dígitos, provincia 01-24 o 30, tercer dígito < 6 y verificador módulo 10. */
export function cedulaValida(cedula: string): boolean {
  if (!/^\d{10}$/.test(cedula)) return false;
  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) return false;
  if (Number(cedula[2]) >= 6) return false;
  const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let producto = Number(cedula[i]) * coeficientes[i];
    if (producto > 9) producto -= 9;
    suma += producto;
  }
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === Number(cedula[9]);
}

export const esquemaCedula = z
  .string()
  .refine(cedulaValida, { message: "La cédula no es válida" });

export const esquemaId = z.string().uuid();

/** Id corto de carrera, por ejemplo "SIS". */
export const esquemaCarreraId = z.string().regex(/^[A-Z0-9_-]{2,20}$/, "Identificador de carrera inválido");

export const esquemaEstado = z.enum(ESTADOS);

export const esquemaModoSniese = z.enum(["registrar", "observar", "caido"]);
export type ModoSniese = z.infer<typeof esquemaModoSniese>;

export const esquemaModoAlteracion = z.enum(["simple", "recalcular"]);
export type ModoAlteracion = z.infer<typeof esquemaModoAlteracion>;
