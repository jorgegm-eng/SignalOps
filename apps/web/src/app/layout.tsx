import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignalOps — AI Operations & Incident Command Center",
  description:
    "Event-driven B2B Operations Platform with Hybrid RAG (pgvector), Guarded AI Agents, Human-in-the-Loop approvals, and n8n orchestration.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
