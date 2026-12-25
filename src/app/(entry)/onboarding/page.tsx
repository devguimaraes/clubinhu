import type { Metadata } from "next";
import { OnboardingFlow } from "@/components/auth/onboarding-flow";
import { formatMonthYear, serializeProfilesForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { hasPinnedPost } from "@/modules/community";
import { getProfileByUserId } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sua carteirinha",
};

export default async function OnboardingPage() {
  const runtime = await getRuntimeContext();
  const { user } = await requireMemberOrRedirect("/onboarding", runtime);
  const [existing, pinned] = await Promise.all([
    getProfileByUserId(runtime.db, user.id),
    hasPinnedPost(runtime.db),
  ]);
  const [profile] = await serializeProfilesForClient(
    runtime,
    existing ? [existing] : []
  );
  // No cadastro por e-mail o nome ainda e so o comeco do endereco.
  const isPlaceholderName = user.name === user.email.split("@")[0];

  return (
    <OnboardingFlow
      profile={
        profile
          ? { ...profile, since: formatMonthYear(profile.createdAt) }
          : null
      }
      defaultName={isPlaceholderName ? "" : user.name}
      hasPinnedPost={pinned}
    />
  );
}
