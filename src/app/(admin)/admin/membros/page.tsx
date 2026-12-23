import type { Metadata } from "next";
import { and, desc, eq } from "drizzle-orm";
import { MembersManager } from "@/components/admin/members-manager";
import { profiles, suspensions, users } from "@/db/schema";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Membros (Admin)",
};

export default async function AdminMembersPage() {
  const runtime = await getRuntimeContext();
  const admin = await requireAdminOrRedirect("/admin/membros", runtime);

  const rows = await runtime.db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      handle: profiles.handle,
      createdAt: users.createdAt,
      activeSuspensionReason: suspensions.reason,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .leftJoin(
      suspensions,
      and(eq(suspensions.userId, users.id), eq(suspensions.active, true))
    )
    .orderBy(desc(users.createdAt));

  const serialized = rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    handle: row.handle ?? null,
    createdAt: row.createdAt.toISOString(),
    activeSuspensionReason: row.activeSuspensionReason ?? null,
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Membros</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie acessos e aplique ou revogue suspensões administrativas.
        </p>
      </div>

      <MembersManager members={serialized} currentAdminId={admin.user.id} />
    </div>
  );
}
