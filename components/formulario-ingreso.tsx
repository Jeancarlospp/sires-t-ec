"use client";

// Ingreso del graduado (cédula y contraseña) y del Ente (usuario, contraseña y código por correo, CTL-03).
// No se guarda nada en el navegador: la sesión es una cookie httpOnly que pone el servidor (CTL-04).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { auth, codigoDe, mensajeDe } from "@/lib/api";

// El destino depende de la cuenta, no del formulario: las del Ente siempre piden segundo factor.
const DESTINO_GRADUADO = "/inicio";
const DESTINO_ENTE = "/ente";

export function FormularioIngreso({ ambito }: { ambito: "estudiante" | "ente" }) {
  const router = useRouter();
  const [paso, setPaso] = useState<"credenciales" | "otp">("credenciales");
  const [identificador, setIdentificador] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviarCredenciales(ev: React.FormEvent) {
    ev.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const r = await auth.login(identificador.trim(), contrasena);
      setContrasena("");
      if (r.mfaRequerido) {
        setAviso(null);
        setPaso("otp");
      } else router.replace(DESTINO_GRADUADO);
    } catch (e) {
      setError(e);
    } finally {
      setEnviando(false);
    }
  }

  async function enviarOtp(ev: React.FormEvent) {
    ev.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      await auth.otp(otp);
      router.replace(DESTINO_ENTE);
    } catch (e) {
      setOtp("");
      setError(e);
      // Sin el paso anterior no hay código pendiente: se vuelve a pedir la contraseña.
      if (codigoDe(e) === "NO_AUTENTICADO") setPaso("credenciales");
    } finally {
      setEnviando(false);
    }
  }

  async function reenviar() {
    setError(null);
    try {
      await auth.reenviarOtp();
      setAviso("Te enviamos un código nuevo. El anterior ya no sirve.");
    } catch (e) {
      setError(e);
      if (codigoDe(e) === "NO_AUTENTICADO") setPaso("credenciales");
    }
  }

  const esEnte = ambito === "ente";

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-laton">
        {paso === "otp" ? "Paso 2 de 2 · Verificación" : esEnte ? "Paso 1 de 2 · Credenciales" : "Ingreso seguro"}
      </p>
      <h2 className="mt-2 font-display text-4xl leading-tight text-tinta">
        {paso === "otp" ? "Confirma que eres tú" : esEnte ? "Acceso institucional" : "Bienvenido de nuevo"}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {paso === "otp"
          ? "Enviamos un código de 6 dígitos a tu correo institucional. Vence en 5 minutos."
          : esEnte
            ? "Personal autorizado de Secretaría General."
            : "Ingresa con tu cédula o pasaporte y tu contraseña institucional."}
      </p>

      <div className="mt-8 space-y-5">
        {error ? <ErrorAlert codigo={codigoDe(error)} mensaje={mensajeDe(error)} /> : null}
        {aviso ? (
          <p className="rounded-lg border border-verificado/30 bg-verificado-suave px-3 py-2 text-sm text-verificado">{aviso}</p>
        ) : null}

        {paso === "credenciales" ? (
          <form onSubmit={enviarCredenciales} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="identificador">{esEnte ? "Usuario" : "Cédula o pasaporte"}</Label>
              <Input
                id="identificador"
                className="h-11 bg-white"
                autoComplete="username"
                inputMode={esEnte ? "text" : "numeric"}
                required
                maxLength={64}
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contrasena">Contraseña</Label>
              <Input
                id="contrasena"
                className="h-11 bg-white"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
              />
            </div>
            <Button type="submit" className="h-11 w-full text-sm" disabled={enviando}>
              {enviando ? "Verificando…" : esEnte ? "Continuar" : "Ingresar"}
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tras cinco intentos fallidos la cuenta se bloquea durante 15 minutos.
            </p>
          </form>
        ) : (
          <form onSubmit={enviarOtp} className="space-y-5">
            <InputOTP maxLength={6} value={otp} onChange={setOtp} autoFocus inputMode="numeric" pattern="^[0-9]*$" autoComplete="one-time-code">
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} className="size-12 bg-white text-lg" />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <Button type="submit" className="h-11 w-full text-sm" disabled={enviando || otp.length !== 6}>
              {enviando ? "Verificando…" : "Verificar e ingresar"}
            </Button>
            <div className="flex justify-between text-xs">
              <button
                type="button"
                className="text-muted-foreground underline-offset-4 hover:underline"
                onClick={() => {
                  setPaso("credenciales");
                  setOtp("");
                  setError(null);
                  setAviso(null);
                }}
              >
                Volver
              </button>
              <button type="button" className="font-medium text-tinta underline-offset-4 hover:underline" onClick={reenviar}>
                Reenviar código
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
