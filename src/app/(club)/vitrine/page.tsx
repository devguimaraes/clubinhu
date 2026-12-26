import type { Metadata } from "next";
import Link from "@/components/link";
import { ComposeButton } from "@/components/club/compose-button";
import { EmptyState } from "@/components/club/empty-state";
import { PageTitle } from "@/components/club/page-title";
import { ProjectGrid } from "@/components/club/project-card";
import { SortTabs } from "@/components/club/sort-tabs";
import { Button } from "@/components/ui/button";
import { serializePostsForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import {
  readPage,
  readParam,
  type SearchParams,
} from "@/lib/search-params";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { listProjects, type ProjectSort } from "@/modules/community";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Vitrine",
};

const PROJECTS_PER_PAGE = 20;
const VOTED_PARAM = "votados";
const SORTS: readonly { value: ProjectSort; label: string }[] = [
  { value: "recent", label: "Mais novos" },
  { value: "voted", label: "Mais votados" },
];

function showcaseHref(sort: ProjectSort, page = 1): string {
  const params = new URLSearchParams({
    ...(sort === "voted" ? { ordem: VOTED_PARAM } : {}),
    ...(page > 1 ? { pagina: String(page) } : {}),
  }).toString();
  return params ? `/vitrine?${params}` : "/vitrine";
}

export default async function ShowcasePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [params, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const { user } = await requireMemberOrRedirect("/vitrine", runtime);

  const sort: ProjectSort =
    readParam(params.ordem) === VOTED_PARAM ? "voted" : "recent";
  const page = readPage(params.pagina);
  const list = await listProjects(runtime.db, user.id, {
    sort,
    limit: PROJECTS_PER_PAGE,
    offset: (page - 1) * PROJECTS_PER_PAGE,
  });
  const projects = await serializePostsForClient(runtime, list.items);

  if (projects.length === 0 && page === 1) {
    return (
      <EmptyState
        level={1}
        mascot="pauta"
        title="A Vitrine está vazia."
        text="Publique um trabalho seu. Quem é da área comenta e vota."
      >
        <ComposeButton kind="project">Publicar projeto</ComposeButton>
      </EmptyState>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3">
      <PageTitle
        title="Vitrine"
        actions={
          <ComposeButton
            kind="project"
            variant="outline"
            size="default"
            className="h-11"
          >
            Publicar projeto
          </ComposeButton>
        }
      />
      <SortTabs
        label="Ordem dos projetos"
        tabs={SORTS.map((option) => ({
          href: showcaseHref(option.value),
          label: option.label,
          active: option.value === sort,
        }))}
      />
      <ProjectGrid posts={projects} viewerUserId={user.id} />
      {list.hasMore ? (
        <div className="flex justify-center py-6">
          <Button variant="secondary" className="h-11" asChild>
            <Link href={showcaseHref(sort, page + 1)}>Ver mais projetos</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
