import { cn } from "@/lib/utils";

/** Monograma: roseta de 12 pétalos dentro de un sello, con el trazo de una firma. */
export function Monograma({ className }: { className?: string }) {
  const petalos = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg viewBox="0 0 40 40" className={cn("size-8", className)} aria-hidden fill="none">
      <circle cx="20" cy="20" r="18.5" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="15" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1 1.6" />
      {petalos.map((g) => (
        <ellipse key={g} cx="20" cy="13.2" rx="2.1" ry="6.6" stroke="currentColor" strokeWidth="0.55" transform={`rotate(${g} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="2.4" fill="currentColor" />
    </svg>
  );
}

export function Logo({ className, claro = false }: { className?: string; claro?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Monograma className={claro ? "text-laton" : "text-tinta"} />
      <span className="leading-none">
        <span className={cn("block text-[15px] font-semibold tracking-tight", claro ? "text-white" : "text-tinta")}>
          SIRES-T <span className="text-laton">EC</span>
        </span>
        <span className={cn("block text-[10px] uppercase tracking-[0.18em]", claro ? "text-white/55" : "text-muted-foreground")}>
          Títulos verificables
        </span>
      </span>
    </span>
  );
}
