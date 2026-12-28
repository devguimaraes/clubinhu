import { cache } from "react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound, redirect } from "next/navigation";
import { BRAND_NAME, EyesAvatar, Logo } from "@/components/brand";
import { BodyText } from "@/components/club/body-text";
import { Button } from "@/components/ui/button";
import { PROFILE_NICHE_LABELS } from "@/db/constants";
import {
  getRuntimeAccessMode,
  getRuntimeContext,
  getRuntimeSiteOrigin,
  requireServerMember,
} from "@/lib/runtime";
import { shareQuote } from "@/lib/share-quote";
import { cn } from "@/lib/utils";
import { getPublicPost } from "@/modules/community";
import { IdentityError } from "@/modules/identity";

export const dynamic = "force-dynamic";

const loadPost = cache(async (id: string) => {
  const runtime = await getRuntimeContext();
  return getPublicPost(runtime.db, id);
});

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ id }, origin] = await Promise.all([params, getRuntimeSiteOrigin()]);
  const post = await loadPost(id);
  if (!post) {
    return { title: "Página não encontrada", robots: { index: false } };
  }
  const title = post.shared
    ? post.shared.projectTitle
      ? `${post.shared.projectTitle}, de ${post.shared.authorName}`
      : `${post.shared.authorName} no Grupinho`
    : post.isProject
      ? "Projeto na Vitrine"
      : `Conversa em ${post.topicName}`;
  const description = post.shared
    ? shareQuote(post.shared.body)
    : "A conversa completa é só para membros.";
  return {
    metadataBase: new URL(origin),
    title,
    description,
    // Fora do Google, mas as redes ainda leem a previa do link.
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: BRAND_NAME,
      title,
      description,
      images: [{ url: "/og.png", width: 1200, height: 630, alt: BRAND_NAME }],
    },
    twitter: { card: "summary_large_image" },
  };
}

async function isMember(): Promise<boolean> {
  try {
    await requireServerMember();
    return true;
  } catch (error) {
    if (error instanceof IdentityError) {
      return false;
    }
    throw error;
  }
}

const TITLE = "text-3xl leading-tight font-extrabold text-balance";

const commentsLabel = (count: number) =>
  count === 1 ? "1 comentário" : `${count} comentários`;

const membersOnly = (count: number) =>
  count === 0
    ? "Membros do Grupinho respondem a este post."
    : `Este post tem ${commentsLabel(count)}. Só membros leem.`;

/** O link de um Post visto de fora: so o que o autor liberou. */
export default async function PublicPostPage({ params }: Props) {
  const { id } = await params;
  const [post, member, accessMode] = await Promise.all([
    loadPost(id),
    isMember(),
    getRuntimeAccessMode(),
  ]);
  if (!post) {
    notFound();
  }
  if (member) {
    redirect(`/posts/${id}`);
  }
  const { shared, commentCount } = post;
  const place = post.isProject ? "na Vitrine" : `em ${post.topicName}`;

  return (
    <div className="min-h-dvh bg-brand-sky text-brand-ink">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pb-8">
        <header className="flex h-16 items-center justify-between">
          <Link
            href="/"
            className="rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-brand-ink"
          >
            <Logo className="w-36" />
          </Link>
          <Link
            href={`/entrar?next=${encodeURIComponent(`/posts/${id}`)}`}
            className="flex min-h-11 items-center rounded-lg px-3 font-bold outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-brand-ink"
          >
            Entrar
          </Link>
        </header>

        <main className="flex flex-1 flex-col">
          {shared ? (
            <article className="rounded-3xl bg-white p-5">
              <div className="flex items-center gap-3">
                <span className="size-11 shrink-0">
                  <EyesAvatar seed={shared.avatarSeed} />
                </span>
                <p className="min-w-0 text-sm">
                  <strong className="block truncate text-base">
                    {shared.authorName}
                  </strong>
                  <span className="block first-letter:uppercase">
                    {shared.authorNiche
                      ? `${PROFILE_NICHE_LABELS[shared.authorNiche]}, `
                      : null}
                    {place}
                  </span>
                </p>
              </div>
              {shared.projectTitle ? (
                <h1 className="mt-4 text-3xl leading-tight font-extrabold wrap-anywhere">
                  {shared.projectTitle}
                </h1>
              ) : (
                <h1 className="sr-only">
                  Post de {shared.authorName} {place}
                </h1>
              )}
              <p className="mt-4 text-xl leading-snug font-medium break-words whitespace-pre-wrap">
                <BodyText text={shared.body} mentions={[]} />
              </p>
            </article>
          ) : null}

          <div className={cn("space-y-3", shared ? "mt-10" : "my-auto py-10")}>
            {shared ? (
              <h2 className={TITLE}>{membersOnly(commentCount)}</h2>
            ) : (
              <>
                <h1 className={TITLE}>
                  {post.isProject
                    ? "Este projeto é só para membros."
                    : "Este post é só para membros."}
                </h1>
                <p className="text-lg">
                  Ele está {place}
                  {commentCount > 0
                    ? ` e tem ${commentsLabel(commentCount)}`
                    : null}
                  .
                </p>
              </>
            )}
            <p className="text-lg text-pretty">
              {BRAND_NAME} é uma comunidade fechada para quem trabalha com
              social media.
            </p>
            <Button className="h-13 w-full text-base" asChild>
              {accessMode === "invite_only" ? (
                <Link href="/#lista">Pedir convite</Link>
              ) : (
                <Link href="/cadastro">Criar conta</Link>
              )}
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}
