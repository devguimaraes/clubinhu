"use client";

import { Button } from "@/components/ui/button";
import { useCompose } from "./compose-provider";

export function ComposeButton({ children }: { children: string }) {
  return (
    <Button size="lg" onClick={useCompose()}>
      {children}
    </Button>
  );
}
