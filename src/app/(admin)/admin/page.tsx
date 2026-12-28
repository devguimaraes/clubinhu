import type { Metadata } from "next";
import { and, gt, isNull, lt } from "drizzle-orm";
import { AdminHeading } from "@/components/admin/admin-heading";
import Link from "@/components/link";
import { invitations, profiles, topics, waitlistEntries } from "@/db/schema";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { countOpenReports } from "@/modules/moderation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Administração",
};

export default async function AdminOverviewPage() {
  const runtime = await getRuntimeContext();
  await requireAdminOrRedirect("/admin", runtime);
  const now = new Date();

  const [members, activeInvites, waiting, openReports, activeTopics] =
    await Promise.all([
      // Com carteirinha: quem so criou a conta ainda nao entrou.
      runtime.db.$count(profiles),
      runtime.db.$count(
        invitations,
        and(
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, now),
          lt(invitations.usesCount, invitations.maxUses)
        )
      ),
      runtime.db.$count(waitlistEntries, isNull(waitlistEntries.invitedAt)),
      countOpenReports(runtime.db),
      runtime.db.$count(topics, isNull(topics.archivedAt)),
    ]);

  // O que pede acao vem primeiro.
  const numbers = [
    {
      label: "Denúncias abertas",
      value: openReports,
      href: "/admin/denuncias",
    },
    { label: "Na lista de espera", value: waiting, href: "/admin/lista" },
    {
      label: "Convites valendo",
      value: activeInvites,
      href: "/admin/convites",
    },
    { label: "Membros", value: members, href: "/admin/membros" },
    { label: "Tópicos", value: activeTopics, href: "/admin/topicos" },
  ];

  return (
    <div className="space-y-6">
      <AdminHeading title="Visão geral" />
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {numbers.map(({ label, value, href }) => (
          <li key={href} className="last:max-lg:col-span-2">
            <Link
              href={href}
              className="flex h-full flex-col gap-1 rounded-2xl bg-muted p-4 outline-none hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <span className="font-heading text-3xl font-extrabold tabular-nums">
                {value}
              </span>
              <span className="leading-snug">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
