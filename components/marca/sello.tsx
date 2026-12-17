import { cn } from "@/lib/utils";

/** Sello circular con texto en el borde, para marcar un documento verificado. */
export function Sello({ texto, className, tono = "verificado" }: { texto: string; className?: string; tono?: "verificado" | "laton" }) {
  const color = tono === "verificado" ? "text-verificado" : "text-laton";
  const id = `sello-${tono}`;
  return (
    <svg viewBox="0 0 120 120" className={cn("size-28", color, className)} aria-hidden fill="none">
      <defs>
        <path id={id} d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
      </defs>
      <circle cx="60" cy="60" r="56" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="34" stroke="currentColor" strokeWidth="1" />
      {Array.from({ length: 48 }, (_, i) => (
        <line key={i} x1="60" y1="7" x2="60" y2="10" stroke="currentColor" strokeWidth="0.8" transform={`rotate(${i * 7.5} 60 60)`} />
      ))}
      <text fill="currentColor" fontSize="8.6" letterSpacing="2.4" fontWeight="600">
        <textPath href={`#${id}`}>{texto}</textPath>
      </text>
      <path d="M45 61 l10 10 l21 -23" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
