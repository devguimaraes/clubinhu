import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageTitle } from "@/components/club/page-title";
import { ProfileForm } from "@/components/club/profile-form";
import { serializeProfilesForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { getProfileByUserId } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Editar perfil",
};

export default async function EditProfilePage() {
  const runtime = await getRuntimeContext();
  const { user } = await requireMemberOrRedirect("/conta/perfil", runtime);
  const existing = await getProfileByUserId(runtime.db, user.id);
  const [profile] = await serializeProfilesForClient(
    runtime,
    existing ? [existing] : []
  );
  if (!profile) {
    redirect("/onboarding");
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <PageTitle title="Editar perfil" backHref={`/membros/${profile.handle}`} />
      <ProfileForm initialProfile={profile} />
    </div>
  );
}
