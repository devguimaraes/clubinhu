---
status: accepted
---
# Defer dedicated WebSocket server to Phase 2

Na Fase 1 (MVP), a timeline não usará um servidor WebSocket dedicado (Socket.IO em processo separado); atualizações na interface acontecerão via atualizações otimistas nas ações do próprio membro e revalidação leve (polling ou SSE no Next.js) para sinalizar novos posts e comentários. A introdução de tempo real persistente fica reservada para a Fase 2, junto com o chat ao vivo das lives.

## Considered Options

- **Socket.IO dedicado (Fly.io ou Railway) já na Fase 1**: exigido no rascunho inicial do roadmap, mas dobra a superfície de deploy, autenticação entre serviços e depuração durante a fase mais crítica do MVP.
- **Serviço gerenciado de realtime (Pusher ou Ably) na Fase 1**: evita operar um segundo processo, mas introduz custo recorrente e transferência internacional adicional desde o lançamento.
- **Adiar WebSocket para a Fase 2**: mantém a Fase 1 em um único app Next.js + PostgreSQL + R2 + Resend e evita deslocamento indesejado do feed durante a leitura.

## Consequences

- O tempo entre um post novo e o aviso na tela de outros membros na Fase 1 será da ordem de segundos, não sub-segundo.
- A decisão entre processo dedicado Socket.IO ou serviço gerenciado de realtime será tomada na Fase 2, orientada pela carga real do chat das lives.
