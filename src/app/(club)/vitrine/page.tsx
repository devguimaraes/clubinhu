import type { Metadata } from "next";
import Link from "@/components/link";
import { ComposeButton } from "@/components/club/compose-button";
import { EmptyState } from "@/components/club/empty-state";
import { PageTitle } from "@/components/club/page-title";
import { ProjectGrid } from "@/components/club/project-card";
import { SegmentMenu } from "@/components/club/segment-menu";
import { SortTabs } from "@/components/club/sort-tabs";
import { Button } from "@/components/ui/button";
import { parseSegment, type Segment, SEGMENT_LABELS } from "@/db/constants";
import { serializePostsForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import {
  readPage,
  readParam,
  type SearchParams,
} from "@/lib/search-params";
import { hrefsBySegment } from "@/lib/segment-hrefs";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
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

function showcaseHref(
  sort: ProjectSort,
  segment: Segment | undefined,
  page = 1
): string {
  const params = new URLSearchParams({
    ...(sort === "voted" ? { ordem: VOTED_PARAM } : {}),
    ...(segment ? { segmento: segment } : {}),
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
  const { user } = await requireCardholderOrRedirect("/vitrine", runtime);

  const sort: ProjectSort =
    readParam(params.ordem) === VOTED_PARAM ? "voted" : "recent";
  const segment = parseSegment(readParam(params.segmento));
  const page = readPage(params.pagina);
  const list = await listProjects(runtime.db, user.id, {
    sort,
    segment,
    limit: PROJECTS_PER_PAGE,
    offset: (page - 1) * PROJECTS_PER_PAGE,
  });
  const projects = await serializePostsForClient(runtime, list.items);

  if (projects.length === 0 && page === 1 && !segment) {
    return (
      <EmptyState
        level={1}
        mascot="pauta"
        title="A Vitrine está vazia"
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
      <div className="flex items-center justify-between gap-2">
        <SortTabs
          label="Ordem dos projetos"
          tabs={SORTS.map((option) => ({
            href: showcaseHref(option.value, segment),
            label: option.label,
            active: option.value === sort,
          }))}
        />
        <SegmentMenu
          current={segment}
          hrefs={hrefsBySegment((option) => showcaseHref(sort, option))}
        />
      </div>
      {projects.length > 0 ? (
        <ProjectGrid posts={projects} viewerUserId={user.id} />
      ) : (
        <EmptyState
          mascot="pauta"
          title={
            segment
              ? `Nada de ${SEGMENT_LABELS[segment]} na Vitrine ainda`
              : "Não há mais projetos"
          }
        >
          <Button variant="secondary" className="h-11" asChild>
            <Link href={showcaseHref(sort, undefined)}>
              {segment ? "Ver todos os segmentos" : "Voltar para o começo"}
            </Link>
          </Button>
        </EmptyState>
      )}
      {list.hasMore ? (
        <div className="flex justify-center py-6">
          <Button variant="secondary" className="h-11" asChild>
            <Link href={showcaseHref(sort, segment, page + 1)}>Ver mais projetos</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
