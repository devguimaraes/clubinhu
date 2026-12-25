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
        title="Essa página não existe."
        text="O Pauta procurou e voltou sem nada."
      >
        <Button size="lg" asChild>
          <Link href="/">Ir para o começo</Link>
        </Button>
      </EmptyState>
    </main>
  );
}
