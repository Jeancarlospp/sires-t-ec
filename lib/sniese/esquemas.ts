import { z } from "zod";
import { esquemaId, esquemaModoSniese } from "@/lib/contracts/esquemas";

export const esquemaRemitir = z.object({ tramiteId: esquemaId });

export const esquemaSimulador = z.object({
  modo: esquemaModoSniese,
  motivo: z.string().trim().min(5).max(300).optional(),
});
