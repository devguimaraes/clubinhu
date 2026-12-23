import type { Metadata } from "next";
import { InvitationsManager } from "@/components/admin/invitations-manager";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { listInvitations } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Convites",
};

export default async function AdminInvitationsPage() {
  const runtime = await getRuntimeContext();
  const admin = await requireAdminOrRedirect("/admin/convites", runtime);
  const invitations = await listInvitations(runtime.db, admin.user);

  const serialized = invitations.map((item) => ({
    id: item.id,
    code: item.code,
    note: item.note,
    maxUses: item.maxUses,
    usesCount: item.usesCount,
    expiresAt: item.expiresAt.toISOString(),
    revokedAt: item.revokedAt ? item.revokedAt.toISOString() : null,
    createdAt: item.createdAt.toISOString(),
    status: item.status,
  }));

  const appOrigin =
    runtime.env.NEXT_PUBLIC_APP_URL ??
    runtime.env.BETTER_AUTH_URL ??
    "http://localhost:3000";

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Convites</h1>
        <p className="text-sm text-muted-foreground">
          Gere links de convite com expiração e limite de usos para novos
          membros.
        </p>
      </div>

      <InvitationsManager invitations={serialized} appOrigin={appOrigin} />
    </div>
  );
}
