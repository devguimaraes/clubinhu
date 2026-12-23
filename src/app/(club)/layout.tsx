import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { ClubNav } from "@/components/club-nav";
import { SignOutButton } from "@/components/club/sign-out-button";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { requireUserOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function ClubLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await requireUserOrRedirect("/feed");
  const isAdmin = session.user.role === "admin";
  const isSuspended = session.suspensionReason !== null;

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        homeHref={isSuspended ? "/conta/suspensa" : "/feed"}
        badgeText={isSuspended ? "Conta suspensa" : undefined}
        navigation={isSuspended ? undefined : <ClubNav isAdmin={isAdmin} />}
        actions={
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/conta/privacidade">
                <ShieldCheck className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Privacidade</span>
              </Link>
            </Button>
            <SignOutButton />
          </div>
        }
      />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-12">
        {children}
      </main>

      {isSuspended ? null : <ClubNav isAdmin={isAdmin} variant="mobile" />}
    </div>
  );
}
