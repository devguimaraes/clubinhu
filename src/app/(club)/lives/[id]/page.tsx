import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LiveRoom } from "@/components/lives/live-room";
import { getRuntimeContext } from "@/lib/runtime";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { getLive, listLiveMessages } from "@/modules/lives";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live",
};

export default async function LiveRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, runtime] = await Promise.all([params, getRuntimeContext()]);
  const { user } = await requireCardholderOrRedirect(
    `/lives/${encodeURIComponent(id)}`,
    runtime
  );
  const live = await getLive(runtime.db, id);
  if (!live) {
    notFound();
  }
  if (live.status === "scheduled" || !live.youtubeId) {
    redirect("/lives");
  }
  const messages = await listLiveMessages(runtime.db, id);

  return (
    <LiveRoom
      live={{
        id: live.id,
        title: live.title,
        guestName: live.guestName,
        youtubeId: live.youtubeId,
      }}
      initialRoom={{
        status: live.status,
        laughCount: live.laughCount,
        heartCount: live.heartCount,
        messages: messages.map(({ id, authorId, authorName, body }) => ({
          id,
          authorId,
          authorName,
          body,
        })),
      }}
      viewer={{ id: user.id, isAdmin: user.role === "admin" }}
    />
  );
}
