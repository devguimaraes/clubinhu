import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-heading";
import { TopicsManager } from "@/components/admin/topics-manager";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { listAllTopics } from "@/modules/community";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tópicos",
};

export default async function AdminTopicsPage() {
  const runtime = await getRuntimeContext();
  const admin = await requireAdminOrRedirect("/admin/topicos", runtime);

  const topics = await listAllTopics(runtime.db, {
    userId: admin.user.id,
    role: admin.user.role,
  });

  const serialized = topics.map((topic) => ({
    id: topic.id,
    slug: topic.slug,
    name: topic.name,
    description: topic.description,
    sortOrder: topic.sortOrder,
    archivedAt: topic.archivedAt ? topic.archivedAt.toISOString() : null,
  }));

  return (
    <div className="space-y-6">
      <AdminHeading title="Tópicos">
        Arquivar tira o tópico da lista. Os posts dele continuam.
      </AdminHeading>
      <TopicsManager topics={serialized} />
    </div>
  );
}
