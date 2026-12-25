import type { ReactNode } from "react";
import {
  ClubSidebar,
  ClubTabBar,
  type ClubViewer,
} from "@/components/club-nav";
import { ComposeProvider } from "@/components/club/compose-provider";
import { NewestMembers } from "@/components/club/newest-members";
import { SignOutButton } from "@/components/club/sign-out-button";
import { ToastProvider } from "@/components/club/toast";
import { SiteHeader } from "@/components/site-header";
import { serializeProfilesForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireUserOrRedirect } from "@/lib/server-guards";
import { listActiveTopics } from "@/modules/community";
import { getProfileByUserId, searchDirectory } from "@/modules/identity";

export const dynamic = "force-dynamic";

export default async function ClubLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const runtime = await getRuntimeContext();
  const session = await requireUserOrRedirect("/feed", runtime);

  if (session.suspensionReason !== null) {
    return (
      <div className="flex min-h-dvh flex-col">
        <SiteHeader
          homeHref="/conta/suspensa"
          badgeText="Conta suspensa"
          actions={<SignOutButton />}
        />
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    );
  }

  const [topics, ownProfile, newest] = await Promise.all([
    listActiveTopics(runtime.db),
    getProfileByUserId(runtime.db, session.user.id),
    searchDirectory(runtime.db, { sort: "newest", limit: 5 }),
  ]);
  const [newestMembers, [ownMember]] = await Promise.all([
    serializeProfilesForClient(runtime, newest),
    serializeProfilesForClient(runtime, ownProfile ? [ownProfile] : []),
  ]);

  const viewer: ClubViewer = {
    id: session.user.id,
    isAdmin: session.user.role === "admin",
    author: {
      handle: ownMember?.handle ?? null,
      displayName: ownMember?.displayName ?? null,
      avatarUrl: ownMember?.avatarUrl ?? null,
    },
  };

  return (
    <ToastProvider>
      <ComposeProvider
        topics={topics.map(({ id, slug, name }) => ({ id, slug, name }))}
      >
        <div className="mx-auto flex min-h-dvh w-full max-w-7xl md:px-4">
          <ClubSidebar viewer={viewer} />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="sticky top-0 z-40 md:hidden">
              <SiteHeader homeHref="/feed" />
            </div>
            <main className="flex w-full flex-1 flex-col px-4 py-4 md:px-8 md:py-6">
              {children}
            </main>
            <ClubTabBar viewer={viewer} />
          </div>
          <NewestMembers members={newestMembers} />
        </div>
      </ComposeProvider>
    </ToastProvider>
  );
}
