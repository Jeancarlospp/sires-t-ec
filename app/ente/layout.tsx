"use client";

// Layout del Ente: menú según los permisos de la cuenta (plan, sección 4). Ocultar un enlace es
// solo comodidad; cada ruta de la API vuelve a exigir el permiso en el servidor (CTL-06, CTL-14).
import { usePathname } from "next/navigation";
import { Encabezado } from "@/components/encabezado";
import { menuPara } from "@/components/menu-ente";
import { RequiereSesion, useSesion } from "@/components/sesion";

function Marco({ children }: { children: React.ReactNode }) {
  const yo = useSesion();
  const enlaces = menuPara(yo.permisos);
  return (
    <div className="min-h-screen bg-neutral-50">
      <Encabezado inicio="/ente" ingreso="/ente/ingresar" enlaces={enlaces} />
      {children}
    </div>
  );
}

export default function LayoutEnte({ children }: { children: React.ReactNode }) {
  const ruta = usePathname();
  if (ruta === "/ente/ingresar") return <>{children}</>;
  return (
    <RequiereSesion rol="ENTE" ingreso="/ente/ingresar">
      <Marco>{children}</Marco>
    </RequiereSesion>
  );
}
