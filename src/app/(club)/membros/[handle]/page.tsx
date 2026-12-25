import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ShareButton } from "@/components/share/share-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PROFILE_NICHE_LABELS } from "@/db/constants";
import {
  formatShortDate,
  getInitials,
  isSafeHttpUrl,
  serializeProfilesForClient,
} from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { getProfileByHandle } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Perfil do membro",
};

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const [{ handle }, runtime] = await Promise.all([
    params,
    getRuntimeContext(),
  ]);
  const session = await requireMemberOrRedirect(
    `/membros/${encodeURIComponent(handle)}`,
    runtime
  );

  const profile = await getProfileByHandle(runtime.db, handle);
  if (!profile) {
    notFound();
  }

  const [serialized] = await serializeProfilesForClient(runtime, [profile]);
  if (!serialized) {
    notFound();
  }

  const socialLinks = [
    { label: "Instagram", url: serialized.instagramUrl },
    { label: "TikTok", url: serialized.tiktokUrl },
    { label: "YouTube", url: serialized.youtubeUrl },
    { label: "LinkedIn", url: serialized.linkedinUrl },
    { label: "Site / portfólio", url: serialized.websiteUrl },
  ].filter(
    (entry): entry is { label: string; url: string } =>
      isSafeHttpUrl(entry.url)
  );

  const isOwnProfile = session.user.id === serialized.userId;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/membros">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Voltar ao diretório
          </Link>
        </Button>
        {isOwnProfile ? (
          <div className="flex gap-2">
            <ShareButton
              subject={{
                kind: "member",
                name: serialized.displayName,
                handle: serialized.handle,
              }}
              className={buttonVariants({ size: "sm" })}
            >
              Mostrar carteirinha
            </ShareButton>
            <Button variant="outline" size="sm" asChild>
              <Link href="/onboarding">Editar perfil</Link>
            </Button>
          </div>
        ) : null}
      </div>

      <Card className="shadow-none">
        <CardContent className="space-y-6 pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar className="size-20 border">
              {serialized.avatarUrl ? (
                <AvatarImage
                  src={serialized.avatarUrl}
                  alt={serialized.displayName}
                />
              ) : null}
              <AvatarFallback className="text-xl">
                {getInitials(serialized.displayName)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 space-y-1.5">
              <h1 className="truncate text-2xl font-semibold tracking-tight">
                {serialized.displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-muted-foreground">
                  @{serialized.handle}
                </span>
                <Badge variant="secondary">
                  {PROFILE_NICHE_LABELS[serialized.niche]}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Membro desde {formatShortDate(serialized.createdAt)}
              </p>
            </div>
          </div>

          {serialized.bio ? (
            <p className="whitespace-pre-wrap text-sm leading-relaxed">
              {serialized.bio}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Este membro ainda não adicionou uma bio.
            </p>
          )}

          {socialLinks.length > 0 ? (
            <div className="space-y-2 border-t pt-4">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Links profissionais
              </h2>
              <div className="flex flex-wrap gap-2">
                {socialLinks.map((item) => (
                  <Button key={item.label} variant="outline" size="sm" asChild>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                    >
                      <span>{item.label}</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
