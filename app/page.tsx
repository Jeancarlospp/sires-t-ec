import Link from "next/link";

export default function Inicio() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold">SIRES-T EC</h1>
      <p className="text-neutral-600">
        Sistema de emisión y seguimiento de títulos universitarios.
      </p>
      <nav className="flex flex-col gap-3">
        <Link
          href="/ingresar"
          className="rounded-md border border-neutral-300 px-4 py-3 hover:bg-neutral-100"
        >
          Ingresar como estudiante
        </Link>
        <Link
          href="/ente/ingresar"
          className="rounded-md border border-neutral-300 px-4 py-3 hover:bg-neutral-100"
        >
          Ingresar como Ente Universitario
        </Link>
      </nav>
    </main>
  );
}
