import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  PROFILE_NICHE_LABELS,
  PROFILE_NICHES,
  type ProfileNiche,
} from "@/db/constants";
import { getInitials, serializeProfilesForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { searchDirectory } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Membros",
};

function parseNiche(raw: string | string[] | undefined): ProfileNiche | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) {
    return undefined;
  }
  return (PROFILE_NICHES as readonly string[]).includes(value)
    ? (value as ProfileNiche)
    : undefined;
}

function readQuery(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value?.trim() ?? "";
}

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  await requireMemberOrRedirect("/membros", runtime);

  const query = readQuery(params.q);
  const selectedNiche = parseNiche(params.nicho);

  const profiles = await searchDirectory(runtime.db, {
    query: query || undefined,
    niche: selectedNiche,
    limit: 50,
    offset: 0,
  });

  const serialized = await serializeProfilesForClient(runtime, profiles);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Membros</h1>
          <p className="text-sm text-muted-foreground">
            Conheça os profissionais ativos no Clubinhu e filtre por área de
            atuação.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/onboarding">Editar meu perfil</Link>
        </Button>
      </div>

      <form action="/membros" method="get" className="flex flex-wrap gap-2">
        {selectedNiche ? (
          <input type="hidden" name="nicho" value={selectedNiche} />
        ) : null}
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Buscar por nome ou @handle..."
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="secondary">
          Filtrar
        </Button>
      </form>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <Link
          href={query ? `/membros?q=${encodeURIComponent(query)}` : "/membros"}
        >
          <Badge
            variant={!selectedNiche ? "default" : "outline"}
            className="h-7 px-3 text-xs"
          >
            Todos
          </Badge>
        </Link>
        {PROFILE_NICHES.map((niche) => {
          const qs = new URLSearchParams({ nicho: niche });
          if (query) {
            qs.set("q", query);
          }
          return (
            <Link key={niche} href={`/membros?${qs.toString()}`}>
              <Badge
                variant={selectedNiche === niche ? "default" : "outline"}
                className="h-7 px-3 text-xs"
              >
                {PROFILE_NICHE_LABELS[niche]}
              </Badge>
            </Link>
          );
        })}
      </div>

      {serialized.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-12 text-center">
          <p className="text-sm font-medium">Nenhum membro encontrado</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tente limpar os filtros ou buscar por outro termo.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {serialized.map((profile) => (
            <Link
              key={profile.userId}
              href={`/membros/${profile.handle}`}
              className="group block outline-none"
            >
              <Card className="h-full shadow-none transition-colors group-hover:border-foreground/30 group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50">
                <CardContent className="flex h-full flex-col gap-3 pt-5">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-10 shrink-0">
                      {profile.avatarUrl ? (
                        <AvatarImage
                          src={profile.avatarUrl}
                          alt={profile.displayName}
                        />
                      ) : null}
                      <AvatarFallback className="text-xs">
                        {getInitials(profile.displayName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {profile.displayName}
                      </p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        @{profile.handle}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="w-fit text-[11px]">
                    {PROFILE_NICHE_LABELS[profile.niche]}
                  </Badge>
                  {profile.bio ? (
                    <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                      {profile.bio}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
