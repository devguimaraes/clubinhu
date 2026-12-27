import Link from "@/components/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/club/sign-out-button";
import { ToastProvider } from "@/components/club/toast";
import { SiteHeader } from "@/components/site-header";
import { CONTENT_ID, SkipLink } from "@/components/skip-link";
import { Button } from "@/components/ui/button";
import { requireAdminOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  await requireAdminOrRedirect("/admin");

  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-col">
        <SkipLink />
        <SiteHeader
          homeHref="/admin"
          badgeText="Admin"
          actions={
            <div className="flex items-center gap-1">
              <Button variant="ghost" className="h-11" asChild>
                <Link href="/feed" aria-label="Timeline">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Timeline</span>
                </Link>
              </Button>
              <SignOutButton />
            </div>
          }
        />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
          <AdminNav />
          <div id={CONTENT_ID} tabIndex={-1} className="outline-none">
            {children}
          </div>
        </main>
      </div>
    </ToastProvider>
  );
}
