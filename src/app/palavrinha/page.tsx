import type { Metadata } from "next";
import { BRAND_NAME } from "@/components/brand";
import { EmptyState } from "@/components/club/empty-state";
import Link from "@/components/link";
import { PublicHeader } from "@/components/public-header";
import { Button } from "@/components/ui/button";
import { WordGame } from "@/components/word-game/word-game";
import { formatLiveDayInline } from "@/lib/live-view";
import { getRuntimeContext, getRuntimeSiteOrigin } from "@/lib/runtime";
import { hasWordGame, loadWordGame } from "@/lib/word-game";
import { MAX_GUESSES } from "@/modules/word-game";

export const dynamic = "force-dynamic";

const TITLE = "Palavrinha: o jogo de palavras de social media";
const DESCRIPTION = `Uma palavra de marketing e social media por dia, com dicas e até ${MAX_GUESSES} tentativas. É grátis e não precisa de conta.`;

export async function generateMetadata(): Promise<Metadata> {
  const [origin, isOpen] = await Promise.all([
    getRuntimeSiteOrigin(),
    hasWordGame(),
  ]);
  return {
    metadataBase: new URL(origin),
    title: { absolute: TITLE },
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
  const nextDay = nextStart ? formatLiveDayInline(nextStart) : null;
  const isInviteOnly = runtime.accessMode === "invite_only";

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader signedIn={isMember} path="/palavrinha" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-8 short:pt-3 short:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {state ? (
          <WordGame
            initial={state}
            isMember={isMember}
            joinHref={isInviteOnly ? "/#lista" : "/cadastro"}
            joinLabel={isInviteOnly ? "Pedir convite" : "Criar conta"}
            nextDay={nextDay}
          />
        ) : (
          <EmptyState
            level={1}
            title="A Palavrinha ainda não começou"
            text={
              nextDay
                ? `A primeira palavra sai ${nextDay}.`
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
