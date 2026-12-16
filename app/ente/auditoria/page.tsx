import type { Metadata } from "next";

import { PanelAuditoria } from "./panel-auditoria";

export const metadata: Metadata = {
  title: "Auditoría de la bitácora | SIRES-T EC",
};

export default function PaginaAuditoria() {
  return <PanelAuditoria />;
}
