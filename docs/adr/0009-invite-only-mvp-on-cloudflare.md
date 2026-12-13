---
status: accepted
---
# Pivot MVP to an invite-only single club on Cloudflare (Workers, D1, and R2)

Para destravar o início imediato da construção do Clubinhu, o MVP passa a focar exclusivamente na ferramenta de comunidade em si (acesso, perfil, timeline, mídia privada, busca, moderação e base técnica de LGPD), removendo cobrança, paywall, pacote jurídico pré-lançamento e abstração white-label do escopo inicial, e consolidando toda a infraestrutura na **Cloudflare**.

## Decisões consolidadas

1. **Produto único (sem white-label):** o projeto atende um único clube (o Clubinhu), sem a camada genérica de configuração multi-instância (`club.config.ts`).
2. **Entrada por convite no beta fechado:** o acesso inicial acontece exclusivamente via `Invitation` gerado pelo `Admin`. A regra de entrada fica isolada em uma configuração de modo de acesso (`invite_only` preparado para `open`), permitindo abrir cadastros no futuro sem reescrever autenticação nem guards.
3. **Sem pagamentos no MVP:** cobrança, gateways, assinaturas, NFS-e e pacote jurídico comercial ficam fora do MVP e só entram se e quando o clube decidir monetizar.
4. **LGPD técnica mantida:** por armazenar dados pessoais e mídia em banco próprio, o MVP mantém exportação de dados em JSON, exclusão definitiva de conta (apagando `Post`s, `Comment`s e arquivos no R2, conforme o [ADR-0006](./0006-lgpd-account-deletion-removes-member-content.md)) e `AccessLog` com expurgo em 6 meses.
5. **Stack consolidada na Cloudflare:** Next.js rodando em **Cloudflare Workers** (via `@opennextjs/cloudflare`), banco SQL relacional em **Cloudflare D1** (SQLite + Drizzle ORM + FTS5), mídia privada em **Cloudflare R2** e rotinas agendadas via **Cloudflare Cron Triggers**. Na Fase 2 (lives), o mesmo ecossistema suporta **Cloudflare Durable Objects** (WebSocket para chat) e **Cloudflare Stream Live**. Apenas e-mail transacional (verificação, convites e alertas) permanece em provedor dedicado (**Resend**).

## Considered Options

- **Manter stack distribuída (Vercel + Neon + R2 + Resend + Sentry) com cobrança Pix no MVP:** gera atrito operacional com múltiplos painéis e mantém o início do projeto travado em decisões fiscais (NFS-e), jurídicas (Termos/CDC) e de aprovação de conta em gateway.
- **Consolidar tudo no Google / Firebase (App Hosting + Auth + Firestore + Storage):** acelera autenticação e tempo real no dia 1, mas impõe banco NoSQL (pior para busca textual, diretório filtrável e exclusão LGPD) e maior lock-in.
- **Consolidar tudo na Cloudflare (Workers + D1 + R2) sem cobrança no MVP (escolhida):** concentra hospedagem, banco relacional, storage sem custo de egress e cron jobs num único painel, preserva Drizzle + Better Auth e elimina todos os bloqueios externos para começar a codar.

## Consequences

- Substitui o [ADR-0007](./0007-managed-infra-with-brazil-postgres.md) (Vercel + Neon) e adia os [ADR-0003](./0003-decoupled-payment-gateway-abacatepay.md) e [ADR-0008](./0008-monthly-one-time-pix-in-mvp.md) (billing e AbacatePay) para uma eventual fase futura de monetização.
- O schema Drizzle passa a mirar SQLite (`cloudflare:d1` / `drizzle-orm/sqlite-core`), usando FTS5 para busca nos posts.
- O runtime de Next.js na Cloudflare via OpenNext exige atenção à compatibilidade de APIs Node.js em Workers durante o setup da Fase 0.
