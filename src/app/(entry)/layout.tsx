import type { ReactNode } from "react";
import { ToastProvider } from "@/components/club/toast";

export const dynamic = "force-dynamic";

/** Telas de chegada: sem cabecalho, a carteirinha ocupa o lugar dele. */
export default function EntryLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return <ToastProvider>{children}</ToastProvider>;
}
