import type { Metadata } from "next";
import { PrivacyControls } from "@/components/club/privacy-controls";
import { Badge } from "@/components/ui/badge";
import { requireUserOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacidade e dados",
};

export default async function PrivacyPage() {
  const session = await requireUserOrRedirect("/conta/privacidade");

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            Privacidade e LGPD
          </h1>
          {session.suspensionReason ? (
            <Badge variant="destructive">Conta suspensa</Badge>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          Gerencie seus dados pessoais da conta{" "}
          <span className="font-mono">{session.user.email}</span>.
        </p>
      </div>

      <PrivacyControls />
    </div>
  );
}
