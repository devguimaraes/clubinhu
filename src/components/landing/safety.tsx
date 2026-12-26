import { Eyes } from "@/components/brand";
import { cn } from "@/lib/utils";
import { LANDING_TITLE, LANDING_WRAP } from "./styles";

/** So entra aqui o que o produto garante de fato. */
function facts(isInviteOnly: boolean) {
  return [
    isInviteOnly
      ? {
          name: "Entrada por convite",
          text: "Só entra quem recebeu um convite e confirmou o e-mail.",
        }
      : {
          name: "E-mail confirmado",
          text: "Só entra quem confirmou o e-mail.",
        },
    {
      name: "Leitura só para membros",
      text: "Posts, comentários e perfis não abrem para quem está fora, nem no Google.",
    },
    {
      name: "Você decide o que sai",
      text: "O seu post só pode ser compartilhado fora daqui se você liberar.",
    },
    {
      name: "Denúncia e moderação",
      text: "Você pode denunciar qualquer post ou comentário. A equipe analisa, remove e, se precisar, suspende a conta.",
    },
  ];
}

export function Safety({ isInviteOnly }: { isInviteOnly: boolean }) {
  return (
    <section id="seguranca" className="scroll-mt-16 bg-brand-ink text-white">
      <div
        className={cn(
          LANDING_WRAP,
          "grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.35fr] lg:gap-16"
        )}
      >
        <div>
          <Eyes
            mood="awake"
            animated
            className="mb-7 w-40 text-brand-blue sm:w-56"
          />
          <h2 className={LANDING_TITLE}>
            Aqui dá para falar de cliente, dinheiro e cansaço
          </h2>
        </div>
        <dl className="grid content-end gap-x-10 gap-y-8 sm:grid-cols-2">
          {facts(isInviteOnly).map((fact) => (
            <div key={fact.name}>
              <dt className="font-heading text-2xl font-bold">{fact.name}</dt>
              <dd className="mt-1.5 text-[1.0625rem] text-pretty text-white/80">
                {fact.text}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
