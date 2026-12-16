// STUB de Fase 0: datos fijos en memoria. Lo reemplaza Kenned en su rama; la firma del puerto no cambia.
// Identidad: devuelve lo mismo. El cifrado AES-256-GCM real lo trae Kenned en el Merge 1.
import type { PuertoCripto } from "@/lib/contracts/puertos";

export const cripto: PuertoCripto = {
  cifrar(d: Buffer): Buffer {
    return d;
  },
  descifrar(d: Buffer): Buffer {
    return d;
  },
};
