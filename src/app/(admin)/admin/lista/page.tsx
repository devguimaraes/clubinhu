import type { Metadata } from "next";
import { WaitlistManager } from "@/components/admin/waitlist-manager";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { listWaitlist } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lista de espera",
};

export default async function AdminWaitlistPage() {
  const runtime = await getRuntimeContext();
  const admin = await requireAdminOrRedirect("/admin/lista", runtime);
  const entries = await listWaitlist(runtime.db, admin.user);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Lista de espera
        </h1>
        <p className="text-sm text-muted-foreground">
          Quem pediu para entrar pelo site, por ordem de chegada. O convite vale
          para uma pessoa e dura 14 dias.
        </p>
      </div>

      <WaitlistManager
        entries={entries.map((entry) => ({
          ...entry,
          createdAt: entry.createdAt.toISOString(),
          invitedAt: entry.invitedAt?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
