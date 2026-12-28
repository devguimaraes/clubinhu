import Link from "@/components/link";
import { EmptyState } from "@/components/club/empty-state";
import { Button } from "@/components/ui/button";

export default function ClubNotFound() {
  return (
    <EmptyState
      level={1}
      mascot="pauta"
      mood="doubtful"
      title="Isto não está mais aqui"
      text="Pode ter sido apagado, ou o link veio incompleto."
    >
      <Button size="lg" asChild>
        <Link href="/feed">Voltar para a timeline</Link>
      </Button>
    </EmptyState>
  );
}
