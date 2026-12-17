// Guilloché: el entramado de curvas que usan diplomas y billetes contra la falsificación.
// Se calcula de forma determinista (sin azar) para que servidor y navegador dibujen lo mismo.

function roseta(radio: number, amplitud: number, lobulos: number, fase: number, puntos = 360): string {
  const partes: string[] = [];
  for (let i = 0; i <= puntos; i++) {
    const t = (i / puntos) * Math.PI * 2;
    const r = radio + amplitud * Math.cos(lobulos * t + fase) + (amplitud / 3) * Math.sin((lobulos * 2 + 1) * t);
    const x = 200 + r * Math.cos(t);
    const y = 200 + r * Math.sin(t);
    partes.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return partes.join(" ") + "Z";
}

const ANILLOS = [
  { radio: 150, amplitud: 26, lobulos: 18, lineas: 14 },
  { radio: 96, amplitud: 18, lobulos: 12, lineas: 10 },
  { radio: 48, amplitud: 10, lobulos: 9, lineas: 7 },
];

const TRAZOS = ANILLOS.flatMap((a, n) =>
  Array.from({ length: a.lineas }, (_, i) => ({
    d: roseta(a.radio, a.amplitud, a.lobulos, (i / a.lineas) * Math.PI * 2 / a.lobulos * 2),
    anillo: n,
  })),
);

export function Guilloche({
  className,
  colores = ["currentColor", "currentColor", "currentColor"],
  grosor = 0.6,
  animado = false,
}: {
  className?: string;
  colores?: [string, string, string];
  grosor?: number;
  animado?: boolean;
}) {
  return (
    <svg viewBox="0 0 400 400" className={`${className ?? ""} ${animado ? "trazo-animado" : ""}`} aria-hidden fill="none">
      {TRAZOS.map((t, i) => (
        <path key={i} d={t.d} stroke={colores[t.anillo]} strokeWidth={grosor} pathLength={1} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** Banda ondulada de guilloché para bordes y fondos horizontales. */
export function BandaGuilloche({ className, lineas = 9 }: { className?: string; lineas?: number }) {
  const trazos = Array.from({ length: lineas }, (_, i) => {
    const partes: string[] = [];
    for (let x = 0; x <= 1200; x += 6) {
      const y = 40 + 18 * Math.sin((x / 1200) * Math.PI * 12 + i * 0.55) + 8 * Math.sin((x / 1200) * Math.PI * 31 + i);
      partes.push(`${x === 0 ? "M" : "L"}${x} ${y.toFixed(1)}`);
    }
    return partes.join(" ");
  });
  return (
    <svg viewBox="0 0 1200 80" preserveAspectRatio="none" className={className} aria-hidden fill="none">
      {trazos.map((d, i) => (
        <path key={i} d={d} stroke="currentColor" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
