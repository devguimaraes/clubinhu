import type { Metadata } from "next";
import { PageTitle } from "@/components/club/page-title";
import { PrivacyControls } from "@/components/club/privacy-controls";
import { SiteLinks } from "@/components/site-links";
import { requireUserOrRedirect } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Seus dados e conta",
};

export default async function PrivacyPage() {
  const session = await requireUserOrRedirect("/conta/privacidade");

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <PageTitle title="Seus dados e conta" />
        <p className="wrap-anywhere text-muted-foreground">
          {session.user.email}
        </p>
      </div>
      <PrivacyControls />
      <SiteLinks />
    </div>
  );
}
