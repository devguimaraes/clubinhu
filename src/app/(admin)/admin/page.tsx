import type { Metadata } from "next";
import Link from "@/components/link";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import {
  Flag,
  FolderKanban, Hourglass,
  MailPlus,
  Users,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { invitations, reports, topics, users, waitlistEntries } from "@/db/schema";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Administração",
};

export default async function AdminOverviewPage() {
  const runtime = await getRuntimeContext();
  await requireAdminOrRedirect("/admin", runtime);
  const now = new Date();

  const [
    [membersRow],
    [activeInvitesRow],
    [waitlistRow],
    [openReportsRow],
    [activeTopicsRow],
  ] = await Promise.all([
    runtime.db.select({ count: sql<number>`count(*)` }).from(users),
    runtime.db
      .select({ count: sql<number>`count(*)` })
      .from(invitations)
      .where(
        and(
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, now),
          sql`${invitations.usesCount} < ${invitations.maxUses}`
        )
      ),
    runtime.db
      .select({ count: sql<number>`count(*)` })
      .from(waitlistEntries)
      .where(isNull(waitlistEntries.invitedAt)),
    runtime.db
      .select({ count: sql<number>`count(*)` })
      .from(reports)
      .where(eq(reports.status, "open")),
    runtime.db
      .select({ count: sql<number>`count(*)` })
      .from(topics)
      .where(isNull(topics.archivedAt)),
  ]);

  const cards = [
    {
      title: "Membros cadastrados",
      value: Number(membersRow?.count ?? 0),
      description: "Contas registradas no Grupinho",
      href: "/admin/membros",
      icon: Users,
    },
    {
      title: "Convites ativos",
      value: Number(activeInvitesRow?.count ?? 0),
      description: "Disponíveis dentro da validade",
      href: "/admin/convites",
      icon: MailPlus,
    },
    {
      title: "Lista de espera",
      value: Number(waitlistRow?.count ?? 0),
      description: "Pessoas esperando convite",
      href: "/admin/lista",
      icon: Hourglass,
    },
    {
      title: "Denúncias abertas",
      value: Number(openReportsRow?.count ?? 0),
      description: "Aguardando análise da moderação",
      href: "/admin/denuncias",
      icon: Flag,
    },
    {
      title: "Tópicos ativos",
      value: Number(activeTopicsRow?.count ?? 0),
      description: "Categorias visíveis na timeline",
      href: "/admin/topicos",
      icon: FolderKanban,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Visão geral</h1>
        <p className="text-sm text-muted-foreground">
          Acompanhe convites, membros, denúncias e tópicos do Grupinho.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.href} href={card.href} className="group block">
              <Card className="h-full shadow-none transition-colors group-hover:border-foreground/30">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    {card.title}
                  </CardTitle>
                  <Icon
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </CardHeader>
                <CardContent className="space-y-1">
                  <p className="font-mono text-2xl font-semibold tabular-nums">
                    {card.value}
                  </p>
                  <CardDescription className="text-xs">
                    {card.description}
                  </CardDescription>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
