"use client";

import { RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/club/empty-state";
import { Button } from "@/components/ui/button";

export function ErrorScreen({
  retry,
  draftsKept = false,
}: {
  retry: () => void;
  draftsKept?: boolean;
}) {
  return (
    <EmptyState
      level={1}
      mood="tired"
      title="Esta tela não abriu"
      text={
        draftsKept
          ? "O que você estava escrevendo continua salvo neste aparelho."
          : "O erro foi nosso. Tente de novo em instantes."
      }
    >
      <Button size="lg" onClick={retry}>
        <RefreshCw className="size-[1.125rem]" aria-hidden="true" />
        Tentar de novo
      </Button>
    </EmptyState>
  );
}
