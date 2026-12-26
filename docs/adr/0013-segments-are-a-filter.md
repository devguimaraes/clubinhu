---
status: accepted
---
# Segments are a filter, not a space

As dores mudam muito de quem atende clínica para quem atende restaurante. `Segment` é o mercado atendido: vários no `Profile`, no máximo um por `Post`. Ele filtra a timeline, a Vitrine e as pessoas do Explorar.

## Decisões consolidadas

1. **Filtro, e não grupo separado.** O clube ainda é pequeno, e um grupo por mercado nasceria vazio. Um espaço próprio só faz sentido quando um segmento tiver conversa frequente.
2. **Complementa o `Topic`.** Todo `Post` continua em um `Topic`; o segmento é opcional.
3. **Separado do `niche`.** `niche` é o que a pessoa faz (na tela, "Área"); `Segment` é para quem ela faz.
4. **Lista curta no código (`SEGMENTS`).** São oito para começar. Acrescentar um não pede migration; tirar um exige limpar o que já foi marcado.

## Considered Options

- **Tabela `profile_segments`:** permite índice por segmento, mas pede junção em toda leitura de perfil. O diretório já é lido inteiro na busca por nome.
- **Lista em JSON no `Profile` e coluna no `Post` (escolhida):** entra sozinha na exportação e na exclusão de dados ([ADR-0006](./0006-lgpd-account-deletion-removes-member-content.md)). A timeline tem índice próprio (`idx_posts_segment_feed`).

## Consequences

- O segmento de um `Post` não muda na edição, igual ao `Topic`.
- Fora do clube, a página pública do `Post` não mostra o segmento.
