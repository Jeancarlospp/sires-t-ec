import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { sql } from "../../lib/db";

// Aplica los .sql propios del repo (triggers, restricciones) de lib/*/sql/
async function main(): Promise<void> {
  const raiz = join(process.cwd(), "lib");
  const archivos: string[] = [];
  for (const modulo of readdirSync(raiz, { withFileTypes: true })) {
    const carpeta = join(raiz, modulo.name, "sql");
    if (!modulo.isDirectory() || !existsSync(carpeta)) continue;
    for (const archivo of readdirSync(carpeta)) {
      if (archivo.endsWith(".sql")) archivos.push(join(carpeta, archivo));
    }
  }
  archivos.sort();

  if (archivos.length === 0) {
    console.log("[aplicar-sql] No hay archivos .sql en lib/*/sql/; nada que aplicar.");
    return;
  }

  for (const archivo of archivos) {
    console.log(`[aplicar-sql] Aplicando ${relative(process.cwd(), archivo)}`);
    await sql.unsafe(readFileSync(archivo, "utf8"));
  }
  console.log(`[aplicar-sql] ${archivos.length} archivo(s) aplicado(s).`);
}

main()
  .catch((error) => {
    console.error("[aplicar-sql] Error:", error);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
