import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConversationRoom } from "@/components/messages/conversation-room";
import { toClientMessages } from "@/lib/message-view";
import { serializeProfilesForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { getProfileByHandle } from "@/modules/identity";
import { getRoom } from "@/modules/messages";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Conversa",
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const [{ handle }, runtime] = await Promise.all([
    params,
    getRuntimeContext(),
  ]);
  const { user } = await requireCardholderOrRedirect(
    `/mensagens/${encodeURIComponent(handle)}`,
    runtime
  );
  const profile = await getProfileByHandle(runtime.db, handle);
  if (!profile) {
    notFound();
  }
  if (profile.userId === user.id) {
    redirect("/mensagens");
  }
  const [room, [member]] = await Promise.all([
    getRoom(runtime.db, user.id, profile.userId),
    serializeProfilesForClient(runtime, [profile]),
  ]);
  if (!member) {
    notFound();
  }

  return (
    <ConversationRoom
      key={member.userId}
      member={member}
      initialRoom={{
        ...room,
        messages: toClientMessages(room.messages, user.id),
      }}
    />
  );
}
