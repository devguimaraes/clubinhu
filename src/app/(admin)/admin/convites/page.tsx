import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-heading";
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
    status: item.status,
  }));

  return (
    <div className="space-y-6">
      <AdminHeading title="Convites" />
      <InvitationsManager invitations={serialized} />
    </div>
  );
}
