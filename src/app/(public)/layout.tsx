import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND_NAME } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { getRuntimeAccessMode } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const accessMode = await getRuntimeAccessMode();
  const isInviteOnly = accessMode === "invite_only";

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        homeHref="/"
        badgeText={isInviteOnly ? "Beta por convite" : "Cadastro aberto"}
        actions={
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/entrar">Entrar</Link>
            </Button>
            {!isInviteOnly ? (
              <Button size="sm" asChild>
                <Link href="/cadastro">Criar conta</Link>
              </Button>
            ) : null}
          </div>
        }
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-10 sm:px-6 sm:py-16">
        {children}
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>{BRAND_NAME}</span>
          <span className="font-mono">
            {isInviteOnly
              ? "Acesso mediante convite de administrador"
              : "Acesso aberto para novos cadastros"}
          </span>
        </div>
      </footer>
    </div>
  );
}
