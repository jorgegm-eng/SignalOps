import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignalOps — Centro de Operaciones e Incidencias con IA",
  description:
    "Plataforma B2B orientada a eventos con Hybrid RAG (pgvector), agentes de IA con guardrails, aprobaciones Human-in-the-Loop y orquestación con n8n.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
