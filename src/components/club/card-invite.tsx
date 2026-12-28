"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Mascot } from "@/components/brand";
import { ShareButton } from "@/components/share/share-button";
import { useDismissed } from "@/lib/dismissed";

/** So na timeline, e so ate a pessoa abrir ou fechar. */
export function CardInvite({ own }: { own: { name: string; handle: string } }) {
  const pathname = usePathname();
  const [dismissed, dismiss] = useDismissed(`carteirinha:${own.handle}`);

  if (dismissed || pathname !== "/feed") {
    return null;
  }

  return (
    <section
      aria-labelledby="card-invite"
      className="relative flex flex-col items-start gap-3 overflow-hidden rounded-2xl bg-brand-yellow px-4 pt-4 text-brand-ink"
    >
      <h2
        id="card-invite"
        className="pr-10 text-xl leading-tight font-extrabold"
      >
        A sua carteirinha está pronta
      </h2>
      <button
        type="button"
        aria-label="Fechar"
        onClick={dismiss}
        className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full outline-none hover:bg-brand-ink/10 focus-visible:ring-[3px] focus-visible:ring-brand-ink"
      >
        <X className="size-5" aria-hidden="true" />
      </button>
      <ShareButton
        subject={{ kind: "member", ...own }}
        onClosed={dismiss}
        className="relative z-10 inline-flex h-11 items-center rounded-lg bg-brand-ink px-4 text-sm font-semibold text-white outline-none hover:bg-brand-ink/85 focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        Compartilhar carteirinha
      </ShareButton>
      <Mascot crop="peek" decorative className="mx-auto w-36" />
    </section>
  );
}
