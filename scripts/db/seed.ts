import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { sql } from "../../lib/db";

const modulos = [
  "identidad",
  "academico",
  "tramites",
  "emision",
  "sniese",
  "notificaciones",
  "auditoria",
];

// Contrato: lib/<módulo>/seed.ts exporta `async function seed(): Promise<void>`
async function main(): Promise<void> {
  for (const modulo of modulos) {
    const archivo = join(process.cwd(), "lib", modulo, "seed.ts");
    if (!existsSync(archivo)) {
      console.log(`[seed] ${modulo}: sin seed.ts, se omite.`);
      continue;
    }
    console.log(`[seed] ${modulo}: cargando datos...`);
    const { seed } = (await import(pathToFileURL(archivo).href)) as {
      seed: () => Promise<void>;
    };
    await seed();
  }
  console.log("[seed] Datos de prueba cargados.");
}

main()
  .catch((error) => {
    console.error("[seed] Error:", error);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
