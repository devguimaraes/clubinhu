import type { Metadata } from "next";
import { ProfileForm } from "@/components/club/profile-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { serializeProfilesForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { requireMemberOrRedirect } from "@/lib/server-guards";
import { getProfileByUserId } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Seu perfil",
};

export default async function OnboardingPage() {
  const runtime = await getRuntimeContext();
  const session = await requireMemberOrRedirect("/onboarding", runtime);
  const existing = await getProfileByUserId(runtime.db, session.user.id);
  const [serialized] = existing
    ? await serializeProfilesForClient(runtime, [existing])
    : [];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {serialized ? "Editar seu perfil" : "Complete seu perfil"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Essas informações aparecem na timeline e no diretório de membros do
          Clubinhu.
        </p>
      </div>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Identidade profissional</CardTitle>
          <CardDescription>
            Escolha um @handle único, seu nicho principal e os links que você
            quer destacar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            initialProfile={serialized ?? null}
            defaultDisplayName={session.user.name}
            redirectTo={serialized ? undefined : "/feed"}
          />
        </CardContent>
      </Card>
    </div>
  );
}
