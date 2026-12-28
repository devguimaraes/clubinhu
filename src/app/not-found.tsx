import type { Metadata } from "next";
import Link from "@/components/link";
import { EmptyState } from "@/components/club/empty-state";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Página não encontrada",
};

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col">
      <EmptyState
        level={1}
        mascot="pauta"
        mood="doubtful"
        title="Página não encontrada"
        text="O link pode estar errado, ou a página saiu do ar."
      >
        <Button size="lg" asChild>
          <Link href="/">Ir para o começo</Link>
        </Button>
      </EmptyState>
    </main>
  );
}
