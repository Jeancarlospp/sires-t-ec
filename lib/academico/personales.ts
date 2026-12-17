// Datos personales del estudiante cifrados en la base (RNF-02), con el puerto de Kenned.
import { z } from "zod";
import { esquemaCedula } from "@/lib/contracts/esquemas";
import { cripto } from "@/lib/cripto";

const esquemaPersonales = z.object({
  estudianteId: z.string(),
  cedula: esquemaCedula,
  nombres: z.string().min(1),
  apellidos: z.string().min(1),
  correo: z.email(),
});
type DatosPersonales = Omit<z.infer<typeof esquemaPersonales>, "estudianteId">;

/**
 * El id va dentro del paquete cifrado: si alguien con acceso a la base copia los datos de una
 * persona en la fila de otra, al leerlos no coinciden y el título no sale a nombre ajeno (AM-34).
 */
export function cifrarPersonales(estudianteId: string, datos: DatosPersonales): string {
  const json = JSON.stringify(esquemaPersonales.parse({ ...datos, estudianteId }));
  return cripto.cifrar(Buffer.from(json, "utf8")).toString("base64");
}

/** Falla si el paquete fue alterado o pertenece a otro estudiante. El error no incluye los datos. */
export function descifrarPersonales(estudianteId: string, cifrado: string): DatosPersonales {
  const json: unknown = JSON.parse(cripto.descifrar(Buffer.from(cifrado, "base64")).toString("utf8"));
  const { estudianteId: titular, ...datos } = esquemaPersonales.parse(json);
  if (titular !== estudianteId) {
    throw new Error("Los datos personales no corresponden al estudiante");
  }
  return datos;
}
