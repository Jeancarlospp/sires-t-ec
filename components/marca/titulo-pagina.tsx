/** Encabezado común de las páginas internas. */
export function TituloPagina({
  etiqueta,
  titulo,
  texto,
  acciones,
}: {
  etiqueta: string;
  titulo: string;
  texto?: string;
  acciones?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-laton">{etiqueta}</p>
        <h1 className="mt-1.5 font-display text-4xl leading-tight text-tinta">{titulo}</h1>
        {texto ? <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{texto}</p> : null}
      </div>
      {acciones ? <div className="flex flex-wrap gap-2">{acciones}</div> : null}
    </div>
  );
}
