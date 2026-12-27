import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-heading";
import { ReportsQueue } from "@/components/admin/reports-queue";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { listOpenReports } from "@/modules/moderation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Denúncias",
};

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

export default async function AdminReportsPage() {
  const runtime = await getRuntimeContext();
  const admin = await requireAdminOrRedirect("/admin/denuncias", runtime);

  const reports = await listOpenReports(runtime.db, {
    userId: admin.user.id,
    role: admin.user.role,
  });

  return (
    <div className="space-y-6">
      <AdminHeading title="Denúncias" />
      <ReportsQueue
        reports={reports.map((report) => ({
          id: report.id,
          targetType: report.targetType,
          reasonCategory: report.reasonCategory,
          details: report.details,
          targetPreview: report.targetPreview,
          targetExists: report.targetExists,
          targetAuthorHandle: report.targetAuthorHandle,
          targetPostId: report.targetPostId,
          createdAt: dateFormat.format(report.createdAt).replace(",", " às"),
        }))}
      />
    </div>
  );
}
