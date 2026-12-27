import type { Metadata } from "next";
import { LivesManager } from "@/components/admin/lives-manager";
import { formatLiveWhen } from "@/lib/live-view";
import { resolveAvatarUrls } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireAdminOrRedirect } from "@/lib/server-guards";
import { listLivesForAdmin } from "@/modules/lives";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lives",
};

export default async function AdminLivesPage() {
  const runtime = await getRuntimeContext();
  const { user } = await requireAdminOrRedirect("/admin/lives", runtime);
  const lives = await listLivesForAdmin(runtime.db, {
    userId: user.id,
    role: user.role,
  });
  const photos = await resolveAvatarUrls(
    runtime,
    lives.map((live) => live.guestPhotoMediaId)
  );

  const now = new Date();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Lives</h1>
        <p className="text-sm text-muted-foreground">
          A transmissão acontece no YouTube, como vídeo não listado. Aqui você
          marca, abre e encerra a sala.
        </p>
      </div>
      <LivesManager
        lives={lives.map((live) => ({
          id: live.id,
          title: live.title,
          guestName: live.guestName,
          guestRole: live.guestRole,
          startsAt: live.startsAt.toISOString(),
          when: formatLiveWhen(live.startsAt),
          status: live.status,
          isLate: live.status === "scheduled" && live.startsAt < now,
          youtubeId: live.youtubeId,
          guestPhotoMediaId: live.guestPhotoMediaId,
          photoUrl: live.guestPhotoMediaId
            ? (photos.get(live.guestPhotoMediaId) ?? null)
            : null,
        }))}
      />
    </div>
  );
}
