import type { Metadata } from "next";
import Link from "@/components/link";
import { TextPage, TextSection } from "@/components/landing/text-page";
import { getRuntimeContactEmail, getRuntimeSiteOrigin } from "@/lib/runtime";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(await getRuntimeSiteOrigin()),
    title: "Privacidade",
    description:
      "Quais dados o Grupinho guarda, quem lê o que você escreve e como baixar ou apagar tudo.",
    alternates: { canonical: "/privacidade" },
  };
}

/**
 * Descreve o que o codigo faz hoje. Mudou o que se guarda, por quanto tempo ou
 * quem recebe, muda aqui no mesmo PR.
 */
export default async function PrivacyPolicyPage() {
  const contactEmail = await getRuntimeContactEmail();

  return (
    <TextPage
      path="/privacidade"
      title="Privacidade"
      intro="O que o Grupinho guarda, quem lê e como você apaga."
    >
      <TextSection title="O que guardamos">
        <ul>
          <li>
            Da lista de espera: nome e e-mail, usados só para enviar o convite.
          </li>
          <li>
            Da sua conta: nome, e-mail e senha cifrada. Quem entra com o Google
            não tem senha aqui, e recebemos o nome, o e-mail e a foto da conta.
          </li>
          <li>
            Do que você faz: perfil, posts, projetos, comentários, curtidas,
            votos, mensagens, metas, posts salvos, chat e lembretes das lives,
            denúncias, bloqueios e partidas da Palavrinha.
          </li>
          <li>
            Do acesso: data, endereço IP e navegador, para proteger a conta e
            cumprir a lei. Esse registro é apagado depois de 6 meses.
          </li>
        </ul>
      </TextSection>

      <TextSection title="Quem lê o que você escreve">
        <ul>
          <li>
            Posts, comentários, projetos e perfis: só membros. Nada disso
            aparece no Google.
          </li>
          <li>
            Um post só pode ser lido fora do Grupinho se você liberar. Aí, quem
            tiver o link lê o texto, o seu nome e a sua área.
          </li>
          <li>
            Mensagens: só as duas pessoas da conversa. Se alguém denunciar uma
            mensagem, a equipe do Grupinho recebe uma cópia dela.
          </li>
          <li>
            Metas: só a sua dupla ou todos os membros, como você escolher.
          </li>
        </ul>
      </TextSection>

      <TextSection title="Quem mais recebe dados">
        <p>
          O Grupinho não vende dados, não mostra anúncios e não usa ferramenta
          de rastreamento. Estes serviços fazem o site funcionar:
        </p>
        <ul>
          <li>Cloudflare: hospeda o site, o banco de dados e as imagens.</li>
          <li>
            Resend: envia os e-mails de conta, convite e lembrete de live.
          </li>
          <li>Google: confirma quem é você, se entrar com essa conta.</li>
          <li>
            GIPHY: entrega os GIFs, então recebe o que você busca e o IP de quem
            vê.
          </li>
          <li>
            YouTube: toca o vídeo das lives, então recebe o IP de quem assiste.
          </li>
        </ul>
        <p>Alguns deles guardam dados fora do Brasil.</p>
      </TextSection>

      <TextSection title="O que fica no seu navegador">
        <p>
          Um cookie mantém você na conta. Outros lembram o convite por 15
          minutos, o e-mail que falta confirmar por 7 dias e os seus palpites
          na Palavrinha por 90 dias. O rascunho de um post fica só no seu
          aparelho.
        </p>
      </TextSection>

      <TextSection title="Como baixar ou apagar">
        <p>
          Em <Link href="/conta/privacidade">Seus dados e conta</Link>, você
          baixa um arquivo com o que escreveu e fez aqui, ou exclui a conta na
          hora. Ao excluir, saem o perfil, os posts, os projetos, os
          comentários, as mensagens e as metas. Onde alguém respondeu a um
          comentário seu, fica só o aviso de comentário apagado. O registro de
          acesso segue o prazo acima. As cópias de segurança do
          banco se apagam sozinhas em até 30 dias.
        </p>
        <p>
          Quem está só na lista de espera sai pelo link que aparece depois do
          pedido e no e-mail de confirmação.
        </p>
        {contactEmail ? (
          <p>
            Dúvida ou pedido sobre os seus dados: escreva para{" "}
            <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
          </p>
        ) : null}
      </TextSection>
    </TextPage>
  );
}
