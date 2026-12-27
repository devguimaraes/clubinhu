import type { Metadata } from "next";
import { TextPage, TextSection } from "@/components/landing/text-page";
import { getRuntimeSiteOrigin } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(await getRuntimeSiteOrigin()),
    title: "Regras",
    description:
      "O que vale no Grupinho: respeito, cuidado com o cliente, crédito a quem fez e nada de spam.",
    alternates: { canonical: "/regras" },
  };
}

export default function RulesPage() {
  return (
    <TextPage
      path="/regras"
      title="Regras do Grupinho"
      intro="Valem para posts, comentários, projetos, mensagens, metas, perfis e o chat das lives."
    >
      <TextSection title="Trate bem as pessoas">
        <p>
          Discordar faz parte da conversa. Assédio, preconceito, ameaça e
          exposição de alguém levam à suspensão da conta.
        </p>
      </TextSection>
      <TextSection title="Cuide do que é do cliente">
        <p>
          Conte o caso sem expor quem confiou em você. Só publique nome de
          cliente, contrato, resultado ou print se você tiver autorização.
        </p>
      </TextSection>
      <TextSection title="Dê crédito">
        <p>
          Diga quem criou e quem participou. Fotos, vídeos e textos de outras
          pessoas precisam da autorização de quem fez.
        </p>
      </TextSection>
      <TextSection title="Respeite o que é dito aqui">
        <p>
          Quem escreve decide se o post pode ser compartilhado fora do Grupinho.
          Se o post não estiver liberado, não leve print nem cópia para outro
          lugar.
        </p>
      </TextSection>
      <TextSection title="Sem spam">
        <p>
          Mostrar o seu trabalho e indicar vaga é bem-vindo. Repetir oferta,
          mandar propaganda por mensagem e publicar link enganoso, não.
        </p>
      </TextSection>
      <TextSection title="Se algo passar do limite">
        <p>
          Use Denunciar no post, no comentário, na mensagem, na meta ou no
          perfil. A equipe do Grupinho lê a denúncia, pode remover o conteúdo e,
          se precisar, suspender a conta. Quem é suspenso vê o motivo ao entrar.
          No chat das lives, a equipe pode apagar qualquer mensagem.
        </p>
      </TextSection>
    </TextPage>
  );
}
