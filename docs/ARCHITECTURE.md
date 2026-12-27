# Arquitetura Técnica: Clubinhu (Fases 0 e 1 na Cloudflare)

Desenho técnico das **Fases 0 (Setup na Cloudflare)** e **1 (MVP do Clubinhu em beta fechado por convite)**, com pontos de extensão preparados para a **Fase 2 (Live + chat em Durable Objects)** e **Fase 3 (Cadastro aberto e extras)**.

Este documento operacionaliza o vocabulário em [GLOSSARY.md](../GLOSSARY.md), o escopo em [ROADMAP.md](./ROADMAP.md) e os ADRs ativos em [docs/adr/](./adr/):
- [ADR-0001: Single-tenant architecture](./adr/0001-single-tenant-architecture.md)
- [ADR-0002: Build from scratch over Roost](./adr/0002-build-from-scratch-over-roost.md)
- [ADR-0004: Defer dedicated WebSocket to Phase 2](./adr/0004-defer-websocket-to-phase-2.md)
- [ADR-0006: LGPD account deletion removes member content](./adr/0006-lgpd-account-deletion-removes-member-content.md)
- [ADR-0009: Pivot MVP to an invite-only single club on Cloudflare](./adr/0009-invite-only-mvp-on-cloudflare.md)

*(ADRs 0003, 0005, 0007 e 0008 foram substituídos ou adiados pelo ADR-0009.)*

---

## 1. Restrições técnicas críticas

> [!IMPORTANT]
> **Runtime Cloudflare Workers com `@opennextjs/cloudflare`:**
> Toda a aplicação roda em Cloudflare Workers com bindings nativos para **D1 (`env.DB`)** e **R2 (`env.MEDIA_BUCKET`)**, além de **Cron Triggers** para manutenção diária. Evitar dependências que exijam APIs nativas de filesystem ou binários C++ no servidor; usar APIs Web padrão (`crypto.subtle`, `fetch`) e bibliotecas compatíveis com Workers.

> [!WARNING]
> **Upload direto de imagens e GIFs para o Cloudflare R2:**
> Como `Post` aceita até 4 imagens ou GIFs e `Comment` aceita imagem ou GIF, todos os uploads vão **direto do navegador para o Cloudflare R2 via URL assinada (`PUT`)**, sem trafegar binários pelos Workers. Para leitura no feed, o servidor gera **URLs assinadas (`GET`) de curta duração (10 minutos)** no carregamento autenticado.

> [!CAUTION]
> **Revogação imediata com `cookieCache` do Better Auth:**
> O `src/proxy.ts` do Next.js executa apenas checagem síncrona de presença de cookie (`getSessionCookie`), sem consultar o D1. Toda autorização real (`requireUser`, `requireMember`, `requireAdmin`) roda no servidor validando sessão e ausência de `Suspension` ativa direto no **Cloudflare D1**, garantindo bloqueio imediato em caso de `Suspension` mesmo com `cookieCache` ativo.

---

## 2. Sequência de trabalho e decisões operacionais (Fases 0A e 0B)

### Ordem obrigatória: telas e Design System antes do banco

Antes de gerar as migrations finais no Cloudflare D1, a **Fase 0A** define:
1. **Identidade visual e Design System:** paleta, tipografia, tokens e componentes base sobre Tailwind CSS e shadcn/ui.
2. **Hierarquia de páginas, estados e fluxos:** prototipagem das telas públicas, internas e administrativas em desktop e mobile, validando exatamente quais dados, contadores, filtros e aninhamentos cada tela exige do D1.

### Decisões operacionais da Fase 0
1. **Gerenciador de pacotes e testes:** `pnpm` + Vitest (unitário e integração com D1/SQLite em memória e fakes) + Playwright (E2E e verificação visual desktop/mobile).
2. **Imagens e GIFs na Fase 1 (definido):** imagens e uploads locais vão para o **R2 privado** (URLs assinadas PUT/GET); busca de GIFs usa a **API do GIPHY** através de um proxy autenticado no Worker (`/api/gifs/search`), mantendo a chave `GIPHY_API_KEY` apenas no servidor.
3. **Preview automático de links em `Post`:** extração server-side de metadados Open Graph com proteção anti-SSRF (bloqueio de IPs privados/loopback, timeout de 3s e cache em `post_link_previews`). A foto da prévia sai por `GET /api/previa/[id]`, só para `Member`: o endereço vem do banco, passa pela mesma proteção e o tipo é lido do conteúdo. Assim o CSP não libera domínios externos e o site de fora não vê o IP de quem lê.
4. **Nichos e `Topic`s iniciais:** definidos junto com a identidade visual e o protótipo do feed na Fase 0A.

---

## 3. Visão em módulos profundos

A base é organizada em **5 módulos profundos** sob `src/modules/`, cada um expondo uma interface pequena e testável na borda, encapsulando regras de negócio, invariantes e acesso ao Drizzle (D1) e adaptadores externos.

```mermaid
flowchart TD
    Browser["Browser (Next.js App Router + shadcn/ui)"]
    Proxy["src/proxy.ts (cookie check)"]
    Routes["App Router: (public), (club), (admin), api/*"]
    Cron["Cloudflare Cron Triggers (manutencao diaria)"]

    subgraph Core["Modulos Profundos (src/modules/)"]
        Identity["identity (auth guards, AccessMode, Invitation, Profile)"]
        Community["community (Topic, Post, Comment, Like, busca FTS5, feed cursor)"]
        Media["media (presigned PUT/GET, lifecycle, outbox de exclusao)"]
        Moderation["moderation (Report, fila Admin, Suspension)"]
        Compliance["compliance (AccessLog 6m, export JSON, exclusao LGPD)"]
    end

    subgraph Seams["Seams e Adaptadores"]
        StorageSeam["MediaStorage Seam"]
        R2["R2StorageAdapter"]
        FakeR2["InMemoryMediaStorage (testes)"]
        EmailSeam["EmailSender Seam"]
        Resend["ResendAdapter"]
        FakeEmail["InMemoryEmailSender (testes)"]
    end

    subgraph Infra["Cloudflare + E-mail"]
        D1["Cloudflare D1 (SQLite + FTS5)"]
        R2Bucket["Cloudflare R2 (bucket privado)"]
        ResendAPI["Resend (e-mail transacional)"]
        Logs["Cloudflare Workers Logs"]
    end

    Browser --> Proxy --> Routes
    Routes --> Identity
    Routes --> Community
    Routes --> Media
    Routes --> Moderation
    Routes --> Compliance
    Cron --> Compliance
    Cron --> Media

    Media --> StorageSeam
    StorageSeam --> R2 --> R2Bucket
    StorageSeam --> FakeR2

    Identity --> EmailSeam
    Moderation --> EmailSeam
    EmailSeam --> Resend --> ResendAPI
    EmailSeam --> FakeEmail

    Compliance --> Media

    Core --> D1
    Core --> Logs
```

---

## 4. Controle de acesso e fluxo de `Invitation`

O acesso de entrada é governado pela variável de ambiente `ACCESS_MODE`:
- **`invite_only` (Beta fechado):** novos cadastros exigem um `Invitation` ativo (`revokedAt IS NULL`, não expirado e `usesCount < maxUses`). O consumo do convite e a criação do `User` ocorrem de forma atômica, incrementando `usesCount` e vinculando `invitedByInvitationId`.
- **`open` (Cadastro aberto futuro):** libera cadastro direto sem exigir `Invitation`, mantendo a mesma autenticação, verificação de e-mail e guards de `Member`.

**Regra única de acesso (`hasActiveMembership`):**
Um `User` é considerado `Member` se e somente se **não** possuir `Suspension` ativa (`active = true`).

### Sequência: convite, cadastro e entrada no clube

```mermaid
sequenceDiagram
    actor Admin
    actor Visitor
    participant App as Next.js em Cloudflare Workers
    participant Auth as Better Auth + Resend
    participant D1 as Cloudflare D1

    Admin->>App: Gera Invitation (expiracao, maxUses)
    App->>D1: Salva invitations (code unico)
    Admin-->>Visitor: Envia link /convite/[code]
    Visitor->>App: Abre /convite/[code] e cria conta (Google ou e-mail/senha)
    App->>D1: Valida Invitation ativo e cria User
    App->>Auth: Envia verificacao de e-mail (se e-mail/senha)
    App->>D1: Incrementa usesCount e grava AccessLog
    App-->>Visitor: Redireciona para /onboarding como Member
```

---

## 5. Modelo de dados (Drizzle / Cloudflare D1 SQLite)

```mermaid
erDiagram
    users ||--o{ sessions : has
    users ||--o{ accounts : has
    users ||--o| profiles : has
    users ||--o{ invitations : creates
    users ||--o{ suspensions : receives
    users ||--o{ posts : authors
    users ||--o{ comments : authors
    users ||--o{ likes : creates
    users ||--o{ media_assets : uploads
    users ||--o{ reports : submits
    users ||--o{ access_logs : generates

    topics ||--o{ posts : categorizes
    posts ||--o{ comments : has
    comments ||--o{ comments : replies
    posts ||--o{ media_assets : attaches
    posts ||--o| post_link_previews : previews
    comments ||--o{ media_assets : attaches
```

> [!NOTE]
> **Exclusão segura de mídia no R2 (Outbox Pattern):**
> `media_assets` não usa `ON DELETE CASCADE` para `users`, `posts` ou `comments`. Ao apagar um post, comentário ou conta (LGPD), a transação no D1 desvincula o registro e marca `media_assets.status = 'pending_delete'`. Em seguida o serviço remove o objeto no R2 e exclui a linha; se o R2 falhar temporariamente, o **Cloudflare Cron Trigger** diário reexecuta a exclusão, evitando arquivos órfãos com dados pessoais.

### Tabelas previstas (`src/db/schema/`)

- **`auth.ts`:** tabelas do Better Auth para SQLite (`users` com `role: 'member' | 'admin'` e `invitedByInvitationId`, `sessions`, `accounts`, `verifications`).
- **`identity.ts`:**
  - `invitations`: `id`, `code` (unique), `createdByAdminId`, `note`, `maxUses`, `usesCount`, `expiresAt`, `revokedAt`, `createdAt`.
  - `profiles`: `userId` (PK/FK), `handle` (unique lowercase), `displayName`, `bio`, `niche`, `segments` (lista em JSON, [ADR-0013](./adr/0013-segments-are-a-filter.md)), `avatarMediaId`, `instagramUrl`, `tiktokUrl`, `youtubeUrl`, `linkedinUrl`, `websiteUrl`, `noticesSeenAt` (até onde os avisos já foram vistos), timestamps.
  - `suspensions`: `id`, `userId`, `suspendedByAdminId`, `reason`, `active`, `revokedAt`, `createdAt`.
- **`community.ts`:**
  - `topics`: `id`, `slug` (unique), `name`, `description`, `sortOrder`, `archivedAt`.
  - `posts`: `id`, `authorId`, `topicId`, `body`, `segment` (opcional), `pinnedAt`, `editedAt`, `deletedAt`, timestamps (indexado via tabela virtual `posts_fts` em FTS5 para busca textual).
  - `projects`: PK `postId` (FK para `posts`, apagada junto), `title`, `url`, `inProgress`, `createdAt`. Faz de um `Post` um `Project`. O voto é a linha de `likes` do próprio `Post`, e dois gatilhos guardam o nome no `posts_fts` ([ADR-0012](./adr/0012-projects-are-posts.md)).
  - `comments`: `id`, `postId`, `authorId`, `parentCommentId` (FK nullable para `comments.id`, formando a árvore estilo Reddit), `rootCommentId` (FK nullable para o comentário raiz da subárvore), `depth` (inteiro: `0` para raiz, `1`, `2`, `3`...), `body`, `editedAt`, `deletedAt`, timestamps. Índices em `(postId, parentCommentId, createdAt)` e `(postId, rootCommentId, createdAt)` para montar a árvore sem N+1.
  - `likes`: `id`, `userId`, `targetType` (`'post' | 'comment'`), `targetId`, `createdAt`. Unique `(userId, targetType, targetId)`.
  - `post_link_previews`: `id`, `postId` (unique FK), `url`, `title`, `description`, `imageUrl`, `siteName`, `fetchedAt`.
  - `media_assets`: `id`, `ownerUserId`, `purpose` (`'avatar' | 'post' | 'comment'`), `source` (`'r2' | 'giphy'`), `postId`, `commentId`, `storageKey` (unique nullable, usado quando `source = 'r2'`), `externalUrl` (nullable, usado quando `source = 'giphy'`), `mimeType`, `sizeBytes`, `width`, `height`, `sortOrder`, `status` (`'pending' | 'attached' | 'pending_delete'`), `createdAt`. O Cron Trigger de limpeza no R2 atua apenas sobre linhas com `source = 'r2'`.
  - `mentions`: `id` (`alvo:pessoa`), `userId` (quem foi mencionado), `postId`, `commentId` (nulo quando está no `Post`), `handle` (como foi escrito, para o link sobreviver à troca de `@`), `createdAt`.
  - `saved_posts`: PK `(userId, postId)`, `createdAt`.
- **`lives.ts`:**
  - `live_sessions`: `id`, `title`, `guestName`, `guestRole`, `guestPhotoMediaId`, `startsAt`, `status` (`'scheduled' | 'live' | 'ended'`, com índice único que permite uma `live` por vez), `youtubeId`, contadores de reações, timestamps.
  - `live_reminders`: PK `(liveSessionId, userId)`, apagado depois do envio do e-mail.
  - `live_chat_messages`: `id`, `liveSessionId`, `authorId`, `body`, `createdAt`.
- **`word-game.ts`:**
  - `word_rounds`: `id`, `word`, `explanation`, `startsAt` (único), `postId` (conversa opcional no clube), `createdAt`. As respostas ficam só aqui ([ADR-0014](./adr/0014-word-game-answers-live-in-the-database.md)).
  - `word_plays`: PK `(roundId, userId)`, `guesses` (lista em JSON), `finishedAt`, timestamps. Só de `Member`; as tentativas de `Visitor` ficam em cookie.
- **`messages.ts`** ([ADR-0015](./adr/0015-direct-messages-by-polling-on-d1.md)):
  - `conversations`: `id`, `firstUserId` e `secondUserId` (em ordem, únicos juntos), `firstSeenAt` e `secondSeenAt` (até onde cada um leu), `revision` (sobe a cada mudança), `createdAt`.
  - `direct_messages`: `id`, `conversationId`, `authorId`, `body`, `createdAt`.
  - `member_blocks`: PK `(blockerId, blockedId)`, `createdAt`.
  - `message_reports`: denúncia de mensagem ou de meta (`targetType`), com cópia do texto (`body`), `authorUserId`, `messageId` (id do que foi denunciado) e os mesmos campos de `reports`. A cópia some quando a denúncia é arquivada ou a conta de quem escreveu é excluída.
- **`goals.ts`** ([ADR-0016](./adr/0016-monthly-goals-in-pairs.md)):
  - `goals`: `id`, `userId` e `month` (`'2027-01'`, únicos juntos), `body`, `visibility` (`'pair' | 'club'`), `outcome` (`'done' | 'partial' | 'missed'`, nulo enquanto aberta), `closedAt`, timestamps.
  - `goal_check_ins`: PK `(goalId, week)` com semana de 1 a 4, `note`, timestamps.
  - `goal_pairs`: convite e dupla na mesma linha: `month`, `inviterId`, `inviteeId`, `acceptedAt`, `endedAt`, `endedById`, `createdAt`.
- **`moderation.ts`:**
  - `reports`: `id`, `reporterUserId`, `targetType` (`'post' | 'comment'`), `targetId`, `reasonCategory` (`'spam' | 'harassment' | 'inappropriate' | 'image_rights' | 'other'`), `details`, `status` (`'open' | 'resolved_removed' | 'resolved_dismissed'`), `resolvedByAdminId`, `resolvedAt`, `createdAt`.
- **`compliance.ts`:**
  - `access_logs`: `id`, `userId` (sem FK cascata para sobreviver à exclusão durante 6 meses), `actorHash`, `action`, `ipAddress`, `userAgent`, `metadata` (JSON text), `occurredAt` (indexado para expurgo de 6 meses).
  - `rate_limits`: `key` (PK), `count`, `resetAt` (indexado para expurgo diário). Suporta rate limiting distribuído entre isolates do Worker (ex.: `/api/gifs/search`, 30 req/min por usuário).

---

## 6. Contratos principais e mapa de rotas

### Plataforma (`src/lib/`, `wrangler.jsonc`, `scripts/`)
- `wrangler.jsonc`: configuração unificada de Workers (`preview_urls: false`, `keep_names: false`), binding D1 (`DB`), binding R2 (`MEDIA_BUCKET`), observabilidade e Cron Trigger diário (`0 3 * * *`).
- `src/lib/env.ts`: validação Zod de variáveis de ambiente (`ACCESS_MODE`, chaves Google OAuth, R2, `GIPHY_API_KEY` e Resend).
- `src/lib/auth.ts` e `src/lib/auth-client.ts`: Better Auth + `drizzleAdapter(db, { provider: "sqlite", schema })` + Google OAuth + e-mail/senha via Resend + `session.cookieCache` + `nextCookies()`.
- `src/lib/pending-sign-up.ts`: plugin do Better Auth que guarda a conta ainda não confirmada em um cookie assinado e deixa corrigir o e-mail.
- `src/proxy.ts`: CSP dinâmico com nonce CSPRNG por requisição (`script-src 'self' 'nonce-...' 'strict-dynamic'`), headers de segurança (incluindo nos redirects `307`) e checagem leve de presença de cookie para rotas protegidas.
- `scripts/bootstrap-admin.mjs`: CLI seguro para geração de `Invitation` inicial e promoção de `Admin` (`--local` padrão, `--remote` explícito).

### Mapa de rotas Next.js App Router (`src/app/`)

| Grupo | Rotas | Guard | Responsabilidade |
| --- | --- | --- | --- |
| `(landing)` | `/`, `/regras`, `/privacidade`, `/p/[id]`, `/lista/sair` | Público | Apresentação do clube, regras, privacidade, lista de espera e post liberado para fora |
| `(entry)` | `/convite/[code]`, `/cadastro`, `/entrar`, `/verificar-email`, `/esqueci-senha`, `/nova-senha`, `/onboarding` | Público (`requireUser()` em `/onboarding`) | Do convite à carteirinha carimbada, com resgate de `Invitation` (ou cadastro aberto quando `ACCESS_MODE=open`), correção do e-mail e senha nova ([ADR-0017](./adr/0017-entry-that-recovers.md)) |
| `palavrinha` | `/palavrinha` | Público | Jogo de palavras, com sequência para quem é `Member` |
| `(club)` | `/feed`, `/posts/[id]`, `/vitrine`, `/busca` (Explorar), `/membros` (redireciona para `/busca?ver=pessoas`), `/membros/[handle]`, `/avisos`, `/mensagens`, `/mensagens/[handle]`, `/metas`, `/lives`, `/lives/[id]`, `/conta/perfil`, `/conta/privacidade`, `/conta/suspensa` | `requireMember()` com `Profile` pronto (e `requireUser()` em `/conta/*`) | Experiência do clube (timeline, Vitrine, tópicos, diretório, busca FTS5, avisos, posts salvos, metas em dupla, lives e exportação/exclusão LGPD) |
| `(admin)` | `/admin`, `/admin/convites`, `/admin/membros`, `/admin/denuncias`, `/admin/lives`, `/admin/palavrinha`, `/admin/topicos` | `requireAdmin()` | Geração e revogação de `Invitation`s, fila de `Report`s, agenda e sala de `LiveSession`, lista de palavras do jogo, gestão de `Topic`s e `Suspension` |
| `api` | `api/health`, `api/auth/[...all]`, `api/invitations/claim`, `api/media/presign`, `api/gifs/search`, `api/feed/updates`, `api/previa/[id]` (foto da prévia de link), `api/avisos` (contagem de avisos e de conversas não lidas), `api/mensagens/[id]`, `api/membros` (sugestões ao digitar `@`), `api/lives/[id]`, `api/account/export` | Específico por rota | Health check, Better Auth, validação/cookie de convite, upload presigned R2, proxy GIPHY com rate limit D1, polling leve do feed, da contagem de avisos e da sala da live ([ADR-0011](./adr/0011-live-chat-polling-on-d1.md)) e download JSON LGPD |
| `scheduled` | Handler `scheduled` do Cloudflare Worker (Cron Trigger) | Privado (Cloudflare) | Expurgo de `AccessLog` > 6 meses e de sessões e links vencidos, limpeza de `media_assets` pendentes no R2 e expurgo de `rate_limits` vencidos |

---

## 7. Estratégia de testes e verificação

- **Checks estáticos:** `pnpm typecheck`, `pnpm lint` e `pnpm build` (incluindo build OpenNext para Cloudflare Workers) rodando localmente e no CI.
- **Testes unitários e de integração (Vitest):**
  - Fluxo de `Invitation` (`invite_only` vs. `open`, expiração, limite de usos, revogação e corrida de uso único).
  - Matriz de `hasActiveMembership` e guards (`requireUser`, `requireMember`, `requireAdmin`, revogação imediata em `Suspension`).
  - Busca FTS5 em `posts`, proteção anti-SSRF do extrator de preview de links e ciclo de mídia com `InMemoryMediaStorage`.
  - Exclusão LGPD com limpeza de `media_assets` e expurgo de `AccessLog` > 6 meses.
- **Testes E2E e revisão visual (Playwright):** fluxo completo `Admin` gera `Invitation` -> `Visitor` cria conta -> `Member` -> `Onboarding` -> `Post`/`Comment` com imagem/GIF -> `Report` -> `Admin` -> exportação e exclusão LGPD, conferindo desktop (`1440x900`) e mobile (`390x844`).
- **Validação em preview da Cloudflare:** login Google e e-mail/senha via Resend, persistência no D1, upload/leitura privada no R2 e execução do Cron Trigger.
