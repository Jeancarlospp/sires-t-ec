"use client";

// Ingreso del estudiante (cédula y contraseña) y del Ente (usuario, contraseña y OTP, CTL-03).
// No se guarda nada en el navegador: la sesión es una cookie httpOnly que pone el servidor (CTL-04).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { auth, codigoDe, mensajeDe } from "@/lib/api";

export function FormularioIngreso({ ambito, destino }: { ambito: "estudiante" | "ente"; destino: string }) {
  const router = useRouter();
  const [paso, setPaso] = useState<"credenciales" | "otp">("credenciales");
  const [identificador, setIdentificador] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviarCredenciales(ev: React.FormEvent) {
    ev.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const r = await auth.login(identificador.trim(), contrasena, ambito);
      setContrasena("");
      if (r.mfaRequerido) setPaso("otp");
      else router.replace(destino);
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
      router.replace(destino);
    } catch (e) {
      setOtp("");
      setError(e);
      // Sin el paso anterior no hay OTP pendiente: se vuelve a pedir la contraseña.
      if (codigoDe(e) === "NO_AUTENTICADO") setPaso("credenciales");
    } finally {
      setEnviando(false);
    }
  }

  const esEnte = ambito === "ente";

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{esEnte ? "Ente Universitario" : "Estudiantes"}</CardTitle>
        <CardDescription>
          {paso === "otp"
            ? "Ingresa el código de 6 dígitos de tu aplicación de autenticación."
            : esEnte
              ? "Personal autorizado de Secretaría General."
              : "Ingresa con tu cédula y tu contraseña institucional."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <ErrorAlert codigo={codigoDe(error)} mensaje={mensajeDe(error)} /> : null}

        {paso === "credenciales" ? (
          <form onSubmit={enviarCredenciales} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="identificador">{esEnte ? "Usuario" : "Cédula o pasaporte"}</Label>
              <Input
                id="identificador"
                autoComplete="username"
                inputMode={esEnte ? "text" : "numeric"}
                required
                maxLength={64}
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contrasena">Contraseña</Label>
              <Input
                id="contrasena"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={enviando}>
              {enviando ? "Ingresando…" : "Ingresar"}
            </Button>
          </form>
        ) : (
          <form onSubmit={enviarOtp} className="space-y-4">
            <InputOTP maxLength={6} value={otp} onChange={setOtp} autoFocus inputMode="numeric" pattern="^[0-9]*$">
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <Button type="submit" className="w-full" disabled={enviando || otp.length !== 6}>
              {enviando ? "Verificando…" : "Verificar"}
            </Button>
            <button
              type="button"
              className="text-muted-foreground w-full text-xs underline"
              onClick={() => {
                setPaso("credenciales");
                setOtp("");
                setError(null);
              }}
            >
              Volver
            </button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
