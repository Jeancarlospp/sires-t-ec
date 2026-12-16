import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

function fallar(paso: string, detalle?: string): never {
  console.error(`\n[reset] FALLÓ el paso: ${paso}${detalle ? ` (${detalle})` : ""}`);
  process.exit(1);
}

function ejecutar(paso: string, comando: string): void {
  console.log(`\n[reset] ${paso}\n  > ${comando}`);
  const resultado = spawnSync(comando, { stdio: "inherit", shell: true });
  if (resultado.status !== 0) fallar(paso, `código ${resultado.status}`);
}

async function main(): Promise<void> {
  // 1. .env desde .env.example, con secretos generados
  console.log("[reset] 1/7 Preparando .env");
  if (!existsSync(".env")) {
    if (!existsSync(".env.example")) fallar("preparar .env", "no existe .env.example");
    copyFileSync(".env.example", ".env");
    const contenido = readFileSync(".env", "utf8")
      .replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET=${randomBytes(48).toString("base64")}`)
      .replace(/^ARCHIVOS_KEY=.*$/m, `ARCHIVOS_KEY=${randomBytes(32).toString("base64")}`);
    writeFileSync(".env", contenido);
    console.log("  .env creado con SESSION_SECRET y ARCHIVOS_KEY nuevos.");
  } else {
    console.log("  .env ya existe, se conserva.");
  }
  process.loadEnvFile(".env");

  // 2 y 3. Contenedores
  ejecutar("2/7 Borrando contenedores y volúmenes", "docker compose --profile app down -v --remove-orphans");
  ejecutar("3/7 Levantando base de datos y correo", "docker compose up -d --wait db mail");

  // 4. storage/
  console.log("\n[reset] 4/7 Vaciando storage/");
  try {
    rmSync("storage", { recursive: true, force: true });
    mkdirSync("storage", { recursive: true });
  } catch (error) {
    fallar("vaciar storage/", String(error));
  }

  // 5 y 6. Esquemas y datos
  ejecutar("5/7 Aplicando esquemas (db:push)", "pnpm db:push");
  ejecutar("6/7 Cargando datos de prueba (db:seed)", "pnpm db:seed");

  // 7. Correos de Mailpit: las huellas de una base anterior darían falsas alarmas de fraude
  const api = process.env.MAILPIT_API ?? "http://localhost:8025";
  console.log(`\n[reset] 7/7 Borrando correos de Mailpit (${api})`);
  try {
    const respuesta = await fetch(`${api}/api/v1/messages`, { method: "DELETE" });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    console.log("  Correos borrados.");
  } catch (error) {
    console.warn(
      `  AVISO: no se pudieron borrar los correos de Mailpit (${String(error)}). ` +
        "Las huellas de una base anterior darían falsas alarmas de fraude; bórralos a mano en http://localhost:8025.",
    );
  }

  console.log("\n[reset] Listo: base y correo reiniciados.");
}

main().catch((error) => fallar("reset", String(error)));
