// Cuentas del seed (plan 7.5). Cada contraseña se guarda como hash Argon2id con su propia sal
// (CTL-01): aunque todas usen la misma contraseña de prueba, los hashes son distintos (R-08).
import { CONTRASENA_DEMO, CUENTAS_ENTE, ESTUDIANTES } from "@/lib/contracts/seed";
import { db } from "@/lib/db";
import { hashContrasena } from "./index";
import { usuarios } from "./schema";

export async function seed(): Promise<void> {
  for (const e of ESTUDIANTES) {
    await db
      .insert(usuarios)
      .values({
        usuarioId: e.usuarioId,
        rol: "ESTUDIANTE",
        identificacion: e.cedula,
        nombres: e.nombres,
        correo: e.correo,
        hashContrasena: await hashContrasena(CONTRASENA_DEMO),
        permisos: [],
      })
      .onConflictDoNothing({ target: usuarios.usuarioId });
  }
  for (const c of CUENTAS_ENTE) {
    await db
      .insert(usuarios)
      .values({
        usuarioId: c.usuarioId,
        rol: "ENTE",
        identificacion: null,
        nombres: c.nombres,
        correo: c.correo,
        hashContrasena: await hashContrasena(CONTRASENA_DEMO),
        permisos: [...c.permisos],
      })
      .onConflictDoNothing({ target: usuarios.usuarioId });
  }
}
