import type { Metadata } from "next";
import "./globals.css";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });
const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-display" });

export const metadata: Metadata = {
  title: { default: "SIRES-T EC · Títulos universitarios verificables", template: "%s · SIRES-T EC" },
  description:
    "Emisión, firma electrónica, registro en el SNIESE y entrega de títulos universitarios con integridad verificable de extremo a extremo.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={cn("font-sans antialiased", geist.variable, mono.variable, display.variable)}>
      <body>{children}</body>
    </html>
  );
}
