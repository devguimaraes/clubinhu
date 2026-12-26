import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { BRAND_NAME } from "@/components/brand";
import { EmptyState } from "@/components/club/empty-state";
import Link from "@/components/link";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { WordGame } from "@/components/word-game/word-game";
import { formatLiveDate } from "@/lib/live-view";
import { getRuntimeContext, getRuntimeSiteOrigin } from "@/lib/runtime";
import { hasWordGame, loadWordGame } from "@/lib/word-game";
import { MAX_GUESSES } from "@/modules/word-game";

export const dynamic = "force-dynamic";

const TITLE = "Palavrinha: o jogo de palavras de social media";
const DESCRIPTION = `Descubra a palavra de marketing e social media em até ${MAX_GUESSES} tentativas. É grátis e não precisa de conta.`;

export async function generateMetadata(): Promise<Metadata> {
  const [origin, isOpen] = await Promise.all([
    getRuntimeSiteOrigin(),
    hasWordGame(),
  ]);
  return {
    metadataBase: new URL(origin),
    title: { absolute: `${TITLE} | ${BRAND_NAME}` },
    description: DESCRIPTION,
    alternates: { canonical: "/palavrinha" },
    // Sem palavra marcada a pagina esta vazia, e o Google nao precisa dela.
    robots: { index: isOpen, follow: true },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: "/palavrinha",
      siteName: BRAND_NAME,
      title: TITLE,
      description: DESCRIPTION,
      images: [
        {
          url: "/og-palavrinha.png",
          width: 1200,
          height: 630,
          alt: "Palavrinha, o jogo de palavras do Grupinho",
        },
      ],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function WordGamePage() {
  const runtime = await getRuntimeContext();
  const { isMember, state, nextStart } = await loadWordGame(runtime);
  const nextDate = nextStart ? formatLiveDate(nextStart) : null;
  const isInviteOnly = runtime.accessMode === "invite_only";

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        homeHref={isMember ? "/feed" : "/"}
        actions={
          <Button variant="ghost" className="h-11" asChild>
            {isMember ? (
              <Link href="/feed">
                <ArrowLeft aria-hidden="true" />
                Timeline
              </Link>
            ) : (
              <Link href="/entrar?next=/palavrinha">Entrar</Link>
            )}
          </Button>
        }
      />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pt-5 pb-8 sm:pt-8">
        {state ? (
          <>
            <div className="space-y-1.5 text-center">
              <h1 className="text-[2rem] leading-none font-extrabold sm:text-5xl">
                Palavrinha
              </h1>
              <p className="text-balance sm:text-lg">
                Descubra a palavra de social media em até {MAX_GUESSES}{" "}
                tentativas.
              </p>
            </div>
            <WordGame
              initial={state}
              isMember={isMember}
              joinHref={isInviteOnly ? "/#lista" : "/cadastro"}
              joinLabel={isInviteOnly ? "Pedir convite" : "Criar conta"}
              nextDate={nextDate}
            />
          </>
        ) : (
          <EmptyState
            level={1}
            title="A Palavrinha ainda não começou"
            text={
              nextDate
                ? `A primeira palavra sai em ${nextDate}.`
                : "A primeira palavra sai em breve."
            }
          >
            <Button size="lg" asChild>
              <Link href={isMember ? "/feed" : "/"}>
                {isMember ? "Ir para a timeline" : "Conhecer o Grupinho"}
              </Link>
            </Button>
          </EmptyState>
        )}
      </main>
    </div>
  );
}
