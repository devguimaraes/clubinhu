---
status: accepted
---
# Projects are posts, and a vote is the post's like

A Vitrine é onde o `Member` publica um trabalho e recebe voto e comentário de quem é da área. Um `Project` é um `Post` com uma linha em `projects` (nome, link e "ainda em andamento"), e o `Vote` é a curtida desse `Post`.

## Decisões consolidadas

1. **Um `Project` também aparece na timeline.** O clube ainda é pequeno, e um trabalho publicado só na Vitrine passaria despercebido. Ele entra no `Topic` Bastidores e Cases ou, se este for arquivado, no primeiro ativo.
2. **Um voto por `Member`, nunca no próprio projeto.** O índice único de `likes` garante o primeiro; a regra do segundo fica em `toggleLike`, no servidor.
3. **Sem posição nem pódio.** "Mais votados" é uma ordem de leitura, não um placar de pessoas.
4. **Um `Post` comum não vira `Project` na edição.** Quem quer levar um trabalho para a Vitrine publica por lá.
5. **Nome e texto são obrigatórios; link e imagem, não.** O texto é o que abre a conversa, e nem todo trabalho tem página no ar.

## Considered Options

- **Tabela própria, com comentários e votos próprios:** separa bem os assuntos, mas repete comentário, denúncia, moderação, aviso, compartilhamento, busca e LGPD. As restrições de `likes.target_type` e `reports.target_type` também teriam de mudar, e as migrations deste projeto só acrescentam.
- **Um `Topic` "Vitrine", sem tabela nova:** quase sem código, mas sem nome, sem link próprio e sem lista por votos.
- **`Post` com uma linha em `projects` (escolhida):** tudo o que protege um `Post` já vale para o `Project`, inclusive a exclusão da conta ([ADR-0006](./0006-lgpd-account-deletion-removes-member-content.md)) e a permissão de sair do clube ([ADR-0010](./0010-opt-in-external-sharing.md)).

## Consequences

- O nome do projeto segue a mesma regra do texto: fora do clube, só aparece se o autor liberar.
- `posts_fts` guarda nome e texto juntos. O gatilho de edição do `Post` reescreve a linha só com o texto, então toda edição de `Project` atualiza `projects` por último.
- Serviços e vagas continuam no `Topic` Oportunidades e Parcerias. Se virarem algo com preço ou prazo, pedem uma tabela própria.
