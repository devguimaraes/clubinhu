---
status: accepted
---
# Direct messages by polling on D1

Dois `Member`s podem conversar em particular, em texto e com links. A mensagem direta estava fora do MVP e entrou por causa das metas em dupla, que precisam de um lugar para a dupla conversar. Ela vale para o clube inteiro.

## Decisões consolidadas

1. **Uma `Conversation` por dupla.** Os dois ids são gravados em ordem, com índice único. Quem escreve primeiro cria a conversa, e o outro lado cai na mesma.
2. **Leitura de tempos em tempos no D1, como no chat da live** ([ADR-0011](./0011-live-chat-polling-on-d1.md)). A conversa aberta pergunta a cada 5 segundos e passa para 30 depois de 2 minutos parada. Com a aba escondida, não pergunta nada.
3. **Cada conversa tem uma versão (`revision`).** Ela sobe quando alguém envia, apaga ou bloqueia. Se a versão não mudou, a resposta é `204` depois de ler uma linha só.
4. **O contador de não lidas vai na mesma chamada dos avisos** (`/api/avisos`), que já se repetia a cada minuto. Nenhuma requisição a mais por pessoa.
5. **Qualquer `Member` escreve para qualquer `Member`.** O clube é por convite, e um pedido de permissão travaria a primeira conversa. Contra abuso há o bloqueio, a denúncia e dois limites: 60 mensagens a cada 5 minutos e 20 conversas novas por dia.
6. **O `Admin` não abre conversa.** Quem recebeu uma mensagem pode denunciar, e a fila mostra uma cópia dela. Arquivada a denúncia, a cópia é apagada. Nenhuma tela ou rota do app mostra a conversa a quem não está nela.
7. **O bloqueio vale só para mensagens** e não avisa o outro lado. Posts e comentários continuam à vista dos dois, senão as conversas da timeline ficariam com buracos.

## Considered Options

- **Durable Objects com WebSocket:** entrega na hora, mas pede um segundo tipo de recurso no Worker e reconexão no navegador. O atraso de até 5 segundos é aceitável em conversa.
- **Um intervalo fixo:** mais simples, mas uma aba esquecida aberta o dia inteiro faria 5.760 chamadas em 8 horas. Com a espera maior são 960.
- **Colocar a mensagem na tabela `reports`:** a coluna `target_type` tem uma lista fechada, e mudá-la exige refazer a tabela. As migrations aqui só acrescentam, e a cópia do texto pede uma coluna própria. Ficou em `message_reports`.
- **Criptografia de ponta a ponta:** impediria a denúncia com cópia e a troca de aparelho sem perder o histórico. As mensagens ficam no D1, com a mesma proteção do resto dos dados.

## Consequences

- A mensagem apagada some para os dois. Não há edição.
- A exportação de dados leva só o que a pessoa escreveu. As mensagens recebidas são de quem mandou.
- Excluir a conta apaga a conversa inteira, dos dois lados, e as cópias denunciadas de quem saiu ([ADR-0006](./0006-lgpd-account-deletion-removes-member-content.md)).
- Imagem na mensagem ficou para depois: o acesso à mídia hoje parte do princípio de que todo `Member` pode ver o arquivo.
- Gatilho para rever: mais de 30 mil chamadas por dia em `/api/mensagens/[id]`, ou queixa de atraso.
