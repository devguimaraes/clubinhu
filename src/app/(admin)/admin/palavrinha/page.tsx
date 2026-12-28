import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-heading";
import { WordsManager } from "@/components/admin/words-manager";
import { formatLiveDay, formatLiveDayInline } from "@/lib/live-view";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import {
  getCurrentRound,
  getNextFreeDay,
  listRoundsForAdmin,
} from "@/modules/word-game";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Palavrinha",
};

export default async function AdminWordsPage() {
  const runtime = await getRuntimeContext();
  const { user } = await requireAdminOrRedirect("/admin/palavrinha", runtime);
  const [rounds, current, nextFreeDay] = await Promise.all([
    listRoundsForAdmin(runtime.db, { userId: user.id, role: user.role }),
    getCurrentRound(runtime.db),
    getNextFreeDay(runtime.db),
  ]);

  return (
    <div className="space-y-6">
      <AdminHeading title="Palavrinha">
        Uma palavra por dia, a mesma para todo mundo. A nova entra sozinha à
        meia-noite.
      </AdminHeading>
      <WordsManager
        nextFreeDay={formatLiveDayInline(nextFreeDay)}
        rounds={rounds.map((round, index) => ({
          id: round.id,
          number: index + 1,
          word: round.word,
          hint: round.hint,
          postId: round.postId,
          day: formatLiveDay(round.startsAt),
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
