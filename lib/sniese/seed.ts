// El simulador arranca en modo "registrar" y sin registros: cada título se registra al remitirlo.
import { db } from "@/lib/db";
import { simulador } from "./schema";

export async function seed(): Promise<void> {
  await db.insert(simulador).values({ id: 1, modo: "registrar" }).onConflictDoNothing({ target: simulador.id });
}
