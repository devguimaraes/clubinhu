import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/club/page-title";
import { ProfileForm } from "@/components/club/profile-form";
import { serializeProfilesForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireCardholderOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Editar perfil",
};

export default async function EditProfilePage() {
  const runtime = await getRuntimeContext();
  const session = await requireCardholderOrRedirect("/conta/perfil", runtime);
  const [profile] = await serializeProfilesForClient(runtime, [
    session.profile,
  ]);
  if (!profile) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <PageTitle title="Editar perfil" backHref={`/membros/${profile.handle}`} />
      <ProfileForm initialProfile={profile} />
    </div>
  );
}
