import type { Metadata } from "next";
import { ReportsQueue } from "@/components/admin/reports-queue";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { listOpenReports } from "@/modules/moderation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Denúncias",
};

export default async function AdminReportsPage() {
  const runtime = await getRuntimeContext();
  const admin = await requireAdminOrRedirect("/admin/denuncias", runtime);

  const reports = await listOpenReports(runtime.db, {
    userId: admin.user.id,
    role: admin.user.role,
  });

  const serialized = reports.map((report) => ({
    id: report.id,
    targetType: report.targetType,
    targetId: report.targetId,
    reasonCategory: report.reasonCategory,
    details: report.details,
    targetPreview: report.targetPreview,
    targetExists: report.targetExists,
    targetAuthorHandle: report.targetAuthorHandle,
    createdAt: report.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Denúncias</h1>
        <p className="text-sm text-muted-foreground">
          Revise sinalizações abertas pelos membros e remova conteúdo ou arquive
          a denúncia.
        </p>
      </div>

      <ReportsQueue reports={serialized} />
    </div>
  );
}
