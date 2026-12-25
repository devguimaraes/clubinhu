"use client";

import { useCompose } from "./compose-provider";

export function ComposePrompt() {
  const openCompose = useCompose();

  return (
    <button
      type="button"
      onClick={openCompose}
      className="h-12 w-full rounded-full bg-muted px-4 text-left text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      Conta pra gente. Fica entre nós.
    </button>
  );
}
