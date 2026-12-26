import type { Metadata } from "next";
import { WordsManager } from "@/components/admin/words-manager";
import { formatLiveWhen } from "@/lib/live-view";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { getCurrentRound, listRoundsForAdmin } from "@/modules/word-game";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Palavrinha",
};

export default async function AdminWordsPage() {
  const runtime = await getRuntimeContext();
  const { user } = await requireAdminOrRedirect("/admin/palavrinha", runtime);
  const [rounds, current] = await Promise.all([
    listRoundsForAdmin(runtime.db, { userId: user.id, role: user.role }),
    getCurrentRound(runtime.db),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Palavrinha</h1>
        <p className="text-sm text-muted-foreground">
          Uma palavra por vez, a mesma para todo mundo. A nova entra sozinha no
          dia marcado.
        </p>
      </div>
      <WordsManager
        rounds={rounds.map((round, index) => ({
          id: round.id,
          number: index + 1,
          word: round.word,
          explanation: round.explanation,
          postId: round.postId,
          startsAt: round.startsAt.toISOString(),
          when: formatLiveWhen(round.startsAt),
          players: round.players,
          status:
            round.id === current?.id
              ? "current"
              : current && round.startsAt < current.startsAt
                ? "past"
                : "next",
        }))}
      />
    </div>
  );
}
