---
status: accepted
---
# Live chat by polling on D1 before Durable Objects

A primeira versão da sala de `LiveSession` lê mensagens e reações do D1 a cada 8 segundos, enquanto a live está no ar e a aba está visível. O vídeo vem do YouTube (não listado, `youtube-nocookie.com`). O WebSocket com Durable Objects, previsto nos [ADR-0004](./0004-defer-websocket-to-phase-2.md) e [ADR-0009](./0009-invite-only-mvp-on-cloudflare.md), fica para quando o uso pedir.

## Considered Options

- **Durable Objects com WebSocket desde já**: conversa em tempo real de verdade, mas pede um segundo tipo de recurso no Worker, autenticação da conexão e reconexão, antes de existir uma live com público.
- **Serviço gerenciado (Pusher ou Ably)**: menos código, mas traz custo recorrente e envia conteúdo dos membros para outro operador.
- **Polling no D1 (escolhida)**: usa só o que já está em produção. A mensagem demora até 8 segundos para chegar aos outros.

## Consequences

- Cada pessoa na sala faz cerca de 450 leituras por hora em `/api/lives/[id]`. Com 100 pessoas são 45 mil requisições por hora de live, quase metade das 100 mil diárias do plano gratuito. O intervalo começou em 4 segundos e dobrou por isso.
- As mensagens já ficam em `live_chat_messages`, então trocar o transporte por Durable Objects não muda o banco nem o replay.
- Gatilho para rever: lives com mais de 100 pessoas ao mesmo tempo ou com mais de uma hora e meia, ou queixa de atraso na conversa.
