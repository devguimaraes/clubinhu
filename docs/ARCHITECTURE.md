# Arquitetura Técnica: Clubinhu (Fases 0 e 1)

Desenho técnico das **Fases 0 (Setup e fundação)** e **1 (MVP pagante sem live e sem WebSocket dedicado)**, com pontos de extensão preparados para a **Fase 2 (Live externa + chat)** e **Fase 3 (Extras)**.

Este documento operacionaliza o vocabulário em [GLOSSARY.md](../GLOSSARY.md), o escopo em [ROADMAP.md](./ROADMAP.md) e os ADRs em [docs/adr/](./adr/):
- [ADR-0001: Single-tenant architecture](./adr/0001-single-tenant-architecture.md)
- [ADR-0002: Build from scratch over Roost](./adr/0002-build-from-scratch-over-roost.md)
- [ADR-0003: Decoupled payment gateway (AbacatePay)](./adr/0003-decoupled-payment-gateway-abacatepay.md)
- [ADR-0004: Defer dedicated WebSocket to Phase 2](./adr/0004-defer-websocket-to-phase-2.md)
- [ADR-0005: AbacatePay Customer Portal for cancellation and withdrawal (superseded by ADR-0008)](./adr/0005-abacatepay-portal-for-cancellation-and-withdrawal.md)
- [ADR-0006: LGPD account deletion removes member content](./adr/0006-lgpd-account-deletion-removes-member-content.md)
- [ADR-0007: Managed serverless infrastructure with Brazil Postgres](./adr/0007-managed-infra-with-brazil-postgres.md)
- [ADR-0008: Monthly one-time Pix charges in MVP](./adr/0008-monthly-one-time-pix-in-mvp.md)

---

## 1. Restrições técnicas críticas

> [!IMPORTANT]
> **API v2 do AbacatePay com Pix avulso mensal ([ADR-0008](./adr/0008-monthly-one-time-pix-in-mvp.md)):**
> No MVP, cada ciclo mensal de uma `Subscription` gera uma cobrança Pix avulsa registrada em `billing_charges` com `providerChargeId` / `providerCheckoutId`, viabilizando confirmação idempotente via webhook (`checkout.completed` ou `transparent.completed`) e estorno direto via API (`POST /v2/checkouts/refund` ou `POST /v2/transparents/refund`) para `Withdrawal` de 7 dias. A coluna `providerSubscriptionId` permanece anulável em `subscriptions` para futuros adaptadores recorrentes (Pix Automático, cartão ou Asaas). A verificação de webhooks exige conferir o `webhookSecret` na URL (prova de origem) e a assinatura `X-Webhook-Signature` (integridade do corpo).

> [!WARNING]
> **Limite de 4,5 MB nas Vercel Functions e upload de imagens/GIFs:**
> Vercel Functions limitam o corpo de requisição e resposta a 4,5 MB. Como `Post` aceita até 4 imagens/GIFs e `Comment` aceita imagem/GIF, todos os uploads vão **direto do navegador para o Cloudflare R2 via URL assinada (`PUT`)**, sem trafegar binários pelas rotas Next.js. Para leitura no feed, o servidor gera **URLs assinadas (`GET`) de curta duração (10 minutos)** no carregamento autenticado.

> [!CAUTION]
> **Hard paywall com `cookieCache` do Better Auth:**
> O `src/proxy.ts` do Next.js 16 executa apenas checagem síncrona de presença de cookie (`getSessionCookie`), sem consultar o banco. Toda autorização real (`requireUser`, `requireMember`, `requireAdmin`) roda no servidor validando sessão, ausência de `Suspension` e `Subscription` vigente (ou `ComplimentaryAccess`) direto no PostgreSQL, garantindo revogação imediata em `Suspension` ou `Withdrawal` mesmo com `cookieCache` ativo.

---

## 2. Decisões operacionais em aberto para a Fase 0

Itens de baixa reversibilidade ou impacto direto nos primeiros tickets de setup e execução:
1. **Gerenciador de pacotes e stack de testes:** `pnpm` + Vitest (unitário e integração com Postgres/fakes) + Playwright (E2E e verificação visual desktop/mobile).
2. **Origem dos GIFs na Fase 1:** upload direto de arquivo `.gif`/imagem no R2 (até 10 MB para GIF e 5 MB para imagem estática, sem fornecedor externo nem tracking adicional na LGPD) vs. buscador externo (GIPHY/Tenor).
3. **Preview automático de links em `Post`:** extração server-side de metadados Open Graph com proteção anti-SSRF (bloqueio de IPs privados/loopback, timeout de 3s e cache em `post_link_previews`) sem serviço externo pago.

---

## 3. Visão em módulos profundos

A base é organizada em **6 módulos profundos** sob `src/modules/`, cada um expondo uma interface pequena e testável na borda, encapsulando regras de negócio, invariantes e acesso ao Drizzle e adaptadores externos.

```mermaid
flowchart TD
    Browser["Browser (Next.js App Router + shadcn/ui)"]
    Proxy["src/proxy.ts (cookie check Next.js 16)"]
    Routes["App Router: (public), (account), (club), (admin), api/*"]
    Schedules["Vercel Schedules (handleSchedule privado)"]

    subgraph Core["Modulos Profundos (src/modules/)"]
        Identity["identity (auth guards, Profile, ConsentRecord, ComplimentaryAccess)"]
        Billing["billing (Subscription state machine, webhooks, WithdrawalRequest)"]
        Community["community (Topic, Post, Comment, Like, busca, feed cursor)"]
        Media["media (presigned PUT/GET, lifecycle, outbox de exclusao)"]
        Moderation["moderation (Report, fila Admin, Suspension)"]
        Compliance["compliance (AccessLog 6m, export JSON, exclusao LGPD)"]
    end

    subgraph Seams["Seams e Adaptadores"]
        PGSeam["PaymentGateway Seam"]
        Abacate["AbacatePayAdapter"]
        FakePG["FakePaymentGateway (testes)"]
        StorageSeam["MediaStorage Seam"]
        R2["R2StorageAdapter"]
        FakeR2["InMemoryMediaStorage (testes)"]
    end

    subgraph External["Infraestrutura Gerenciada"]
        Neon["PostgreSQL (Neon aws-sa-east-1)"]
        R2Bucket["Cloudflare R2 (bucket privado)"]
        AbacateAPI["AbacatePay API v2 (Pix)"]
        Resend["Resend (e-mail transacional)"]
        Sentry["Sentry (erros)"]
    end

    Browser --> Proxy --> Routes
    Routes --> Identity
    Routes --> Billing
    Routes --> Community
    Routes --> Media
    Routes --> Moderation
    Routes --> Compliance
    Schedules --> Compliance
    Schedules --> Billing
    Schedules --> Media

    Billing --> PGSeam
    PGSeam --> Abacate --> AbacateAPI
    PGSeam --> FakePG

    Media --> StorageSeam
    StorageSeam --> R2 --> R2Bucket
    StorageSeam --> FakeR2

    Moderation --> Billing
    Compliance --> Billing
    Compliance --> Media

    Core --> Neon
    Core --> Resend
    Core --> Sentry
```

---

## 4. Máquina de estados da `Subscription` e regra de acesso

```mermaid
stateDiagram-v2
    [*] --> incomplete: Primeira cobranca Pix criada (sem acesso)
    incomplete --> active: Webhook pagamento Pix confirmado
    incomplete --> expired: Cobranca inicial expirada ou abandonada (sweep)

    active --> active: Renovacao Pix paga (estende currentPeriodEnd)
    active --> active: Cancellation interno (cancelAtPeriodEnd = true)
    active --> past_due: Ciclo vence sem renovacao (GracePeriod 3d via schedule)
    active --> canceled: Fim do ciclo com cancelAtPeriodEnd = true
    active --> withdrawn: WithdrawalRequest <= 7d (reembolso API) ou webhook refunded
    active --> canceled: Suspension Admin ou disputa MED perdida

    past_due --> active: Renovacao Pix paga dentro da GracePeriod
    past_due --> canceled: Fim da GracePeriod (3d) sem pagamento
    past_due --> canceled: Suspension Admin

    canceled --> [*]
    withdrawn --> [*]
    expired --> [*]
```

**Regra única de acesso (`hasActiveMembership`):**
Um `User` é considerado `Member` se e somente se **não** possuir `Suspension` ativa **e** atender pelo menos uma das condições:
1. Papel `Admin`;
2. `ComplimentaryAccess` não revogado e com `expiresAt === null || expiresAt > now`;
3. `Subscription` com `(status === 'active' && currentPeriodEnd > now)` (cobre `cancelAtPeriodEnd === true` até o fim do ciclo pago) **ou** `(status === 'past_due' && graceEndsAt !== null && graceEndsAt > now)`.

### Sequência: cadastro, hard paywall, checkout e ativação

```mermaid
sequenceDiagram
    actor Visitor
    participant App as Next.js App
    participant Auth as Better Auth + Resend
    participant Billing as billing module
    participant Abacate as AbacatePay v2
    participant DB as Neon Postgres (sa-east-1)

    Visitor->>App: Cadastro (Google ou e-mail/senha + ConsentRecord 18+)
    App->>Auth: Cria User + grava ConsentRecord + envia verificacao
    Auth-->>Visitor: Link de confirmacao de e-mail
    Visitor->>App: Confirma e-mail e acessa /assinar
    Visitor->>App: Envia nome completo, CPF/CNPJ e celular (Zod)
    App->>Billing: startMonthlyPixCheckout(userId, fiscalData)
    Billing->>Abacate: POST /v2/customers/create
    Billing->>Abacate: POST /v2/checkouts/create ou /v2/transparents/create (PIX)
    Billing->>DB: Salva Subscription (incomplete) + billing_charges (pending)
    App-->>Visitor: Exibe QR Code/Copia e Cola ou redireciona para checkout Pix
    Visitor->>Abacate: Conclui pagamento Pix
    Abacate-->>Visitor: Redirect ou polling para /assinar/retorno (aguarda confirmacao)
    Abacate->>App: POST /api/webhooks/billing/abacatepay?webhookSecret=... (X-Webhook-Signature)
    App->>Billing: handleWebhook (idempotencia por event.id)
    Billing->>DB: Marca billing_charges paid, ativa Subscription (+30d) e grava AccessLog
    App-->>Visitor: /assinar/retorno detecta Member ativo e leva ao /onboarding
```

---

## 5. Modelo de dados (Drizzle / PostgreSQL)

```mermaid
erDiagram
    users ||--o{ sessions : has
    users ||--o{ accounts : has
    users ||--o| profiles : has
    users ||--o{ consent_records : signs
    users ||--o| billing_customers : maps_to
    users ||--o{ subscriptions : holds
    users ||--o{ complimentary_accesses : receives
    users ||--o{ suspensions : receives
    users ||--o{ withdrawal_requests : opens
    users ||--o{ posts : authors
    users ||--o{ comments : authors
    users ||--o{ likes : creates
    users ||--o{ media_assets : uploads
    users ||--o{ reports : submits
    users ||--o{ access_logs : generates

    topics ||--o{ posts : categorizes
    posts ||--o{ comments : has
    posts ||--o{ media_assets : attaches
    posts ||--o| post_link_previews : previews
    comments ||--o{ media_assets : attaches
    subscriptions ||--o{ billing_charges : generates
    subscriptions ||--o{ withdrawal_requests : references
```

> [!NOTE]
> **Exclusão segura de mídia no R2 (Outbox Pattern):**
> `media_assets` não usa `ON DELETE CASCADE` para `users`, `posts` ou `comments`. Ao apagar um post, comentário ou conta (LGPD), a transação no Postgres desvincula o registro e marca `media_assets.status = 'pending_delete'`. Em seguida o serviço remove o objeto no R2 e exclui a linha; se o R2 falhar temporariamente, o job diário (`Vercel Schedules`) reexecuta a exclusão, evitando arquivos órfãos com dados pessoais.

### Tabelas previstas (`src/db/schema/`)

- **`auth.ts`:** tabelas do Better Auth (`users` com `role: 'member' | 'admin'`, `sessions`, `accounts`, `verifications`).
- **`identity.ts`:**
  - `profiles`: `userId` (PK/FK), `handle` (unique lowercase), `displayName`, `bio`, `niche`, `avatarMediaId`, `instagramUrl`, `tiktokUrl`, `youtubeUrl`, `linkedinUrl`, `websiteUrl`, timestamps.
  - `consent_records`: `id`, `userId`, `termsVersion`, `privacyVersion`, `declaredAdult` (`boolean`), `ipAddress`, `userAgent`, `acceptedAt`.
  - `complimentary_accesses`: `id`, `userId`, `grantedByAdminId`, `reason`, `expiresAt`, `revokedAt`, `createdAt`.
  - `suspensions`: `id`, `userId`, `suspendedByAdminId`, `reason`, `active`, `revokedAt`, `createdAt`.
- **`billing.ts`:**
  - `billing_customers`: `id`, `userId`, `provider` (`'abacatepay' | 'asaas' | 'mercadopago'`), `providerCustomerId`, `fullName`, `taxId`, `cellphone`, timestamps. Unique `(userId, provider)`.
  - `subscriptions`: `id`, `userId`, `provider`, `providerCustomerId`, `providerSubscriptionId` (nullable, reservado para futuros adaptadores recorrentes), `planCode` (`'monthly'`), `status` (`'incomplete' | 'active' | 'past_due' | 'canceled' | 'withdrawn' | 'expired'`), `firstPaidAt`, `currentPeriodStart`, `currentPeriodEnd`, `graceEndsAt`, `cancelAtPeriodEnd`, `canceledAt`, `endedAt`, `cancellationReason`, timestamps.
  - `billing_charges`: `id`, `subscriptionId`, `userId`, `provider`, `providerCheckoutId` (nullable), `providerChargeId`, `paymentMethod` (`'pix' | 'card'`), `amountCents`, `status` (`'pending' | 'paid' | 'expired' | 'refunded' | 'disputed'`), `cycleNumber`, `periodStart`, `periodEnd`, `expiresAt`, `paidAt`, `refundedAt`, `providerRefundId` (nullable), timestamps. Unique `(provider, providerChargeId)`.
  - `billing_webhook_events`: `id`, `provider`, `providerEventId`, `eventType`, `payload` (`jsonb`), `processedAt`, `errorMessage`. Unique `(provider, providerEventId)`.
  - `withdrawal_requests`: `id`, `protocolCode` (unique), `userId`, `subscriptionId`, `chargeId`, `reason`, `status` (`'requested' | 'refund_confirmed' | 'refund_failed' | 'rejected'`), `requestedAt`, `resolvedAt`, `resolvedByAdminId`, `notes`.
- **`community.ts`:**
  - `topics`: `id`, `slug` (unique), `name`, `description`, `sortOrder`, `archivedAt`.
  - `posts`: `id`, `authorId`, `topicId`, `body`, `pinnedAt`, `editedAt`, `deletedAt`, `searchVector` (`tsvector` português), timestamps.
  - `comments`: `id`, `postId`, `authorId`, `body`, `editedAt`, `deletedAt`, timestamps.
  - `likes`: `id`, `userId`, `targetType` (`'post' | 'comment'`), `targetId`, `createdAt`. Unique `(userId, targetType, targetId)`.
  - `post_link_previews`: `id`, `postId` (unique FK), `url`, `title`, `description`, `imageUrl`, `siteName`, `fetchedAt`.
  - `media_assets`: `id`, `ownerUserId`, `purpose` (`'avatar' | 'post' | 'comment'`), `postId`, `commentId`, `storageKey` (unique), `mimeType`, `sizeBytes`, `width`, `height`, `sortOrder`, `status` (`'pending' | 'attached' | 'pending_delete'`), `createdAt`.
- **`moderation.ts`:**
  - `reports`: `id`, `reporterUserId`, `targetType` (`'post' | 'comment'`), `targetId`, `reasonCategory` (`'spam' | 'harassment' | 'intimate_content_art21' | 'image_rights' | 'other'`), `details`, `status` (`'open' | 'resolved_removed' | 'resolved_dismissed'`), `resolvedByAdminId`, `resolvedAt`, `createdAt`.
- **`compliance.ts`:**
  - `access_logs`: `id`, `userId` (sem FK cascata para sobreviver à exclusão durante 6 meses), `actorHash`, `action`, `ipAddress`, `userAgent`, `metadata` (`jsonb`), `occurredAt` (indexado para expurgo de 6 meses).

---

## 6. Contratos principais e organização de pastas

### Configuração e plataforma (`src/config/`, `src/lib/`)
- `src/config/club.config.ts`: configuração tipada (Zod) de branding, copy, versões legais, nichos, `Topic`s padrão e limites de mídia para personalização white-label no repo MIT.
- `src/lib/env.ts`: validação Zod de variáveis de ambiente no boot (server-only).
- `src/lib/auth.ts` e `src/lib/auth-client.ts`: Better Auth v1.7 + `drizzleAdapter(db, { provider: "pg", schema })` + Google OAuth + e-mail/senha com verificação obrigatória via Resend + `session.cookieCache` + `nextCookies()` como último plugin.
- `src/proxy.ts`: interceptação Next.js 16 usando apenas `getSessionCookie(request)` para rotas autenticadas.

### Contrato do seam `PaymentGateway` (`src/modules/billing/gateway.ts`)

```ts
export type BillingProviderId = "abacatepay" | "asaas" | "mercadopago";

export type NormalizedBillingEvent =
  | {
      type: "charge.paid";
      providerEventId: string;
      providerChargeId: string;
      providerCheckoutId?: string;
      externalId?: string;
      amountCents: number;
      paidAt: Date;
    }
  | {
      type: "charge.refunded";
      providerEventId: string;
      providerChargeId: string;
      providerCheckoutId?: string;
      refundedAt: Date;
    }
  | {
      type: "charge.disputed";
      providerEventId: string;
      providerChargeId: string;
      providerCheckoutId?: string;
      disputedAt: Date;
    }
  | {
      type: "subscription.activated";
      providerEventId: string;
      providerSubscriptionId: string;
      providerCheckoutId: string;
      periodStart: Date;
      periodEnd: Date;
    }
  | {
      type: "subscription.renewed";
      providerEventId: string;
      providerSubscriptionId: string;
      periodStart: Date;
      periodEnd: Date;
    }
  | {
      type: "subscription.payment_failed";
      providerEventId: string;
      providerSubscriptionId: string;
      failedAt: Date;
    }
  | {
      type: "subscription.canceled";
      providerEventId: string;
      providerSubscriptionId: string;
      effective: "immediate" | "period_end";
      reason: string;
      periodEnd?: Date;
    }
  | {
      type: "ignored";
      providerEventId: string;
      rawType: string;
    };

export interface PaymentGateway {
  readonly provider: BillingProviderId;
  readonly capabilities: {
    recurringBilling: boolean;
    apiChargeRefund: boolean;
    hostedCustomerPortal: boolean;
    apiCancelAtPeriodEnd: boolean;
  };
  ensureCustomer(input: {
    email: string;
    fullName: string;
    taxId: string;
    cellphone: string;
  }): Promise<{ providerCustomerId: string }>;
  createMonthlyPixCharge(input: {
    providerCustomerId: string;
    externalId: string;
    amountCents: number;
    description: string;
    returnUrl: string;
    completionUrl: string;
  }): Promise<{
    providerChargeId: string;
    providerCheckoutId?: string;
    checkoutUrl?: string;
    brCode?: string;
    brCodeBase64?: string;
    expiresAt?: Date;
  }>;
  refundCharge(input: {
    providerChargeId: string;
    reason?: string;
  }): Promise<{ providerRefundId: string }>;
  cancelSubscriptionImmediately?(input: {
    providerSubscriptionId: string;
  }): Promise<void>;
  verifyAndParseWebhook(input: {
    rawBody: string;
    headers: Headers;
    searchParams: URLSearchParams;
  }): Promise<NormalizedBillingEvent>;
}
```

### Mapa de rotas Next.js App Router (`src/app/`)

| Grupo | Rotas | Guard | Responsabilidade |
| --- | --- | --- | --- |
| `(public)` | `/`, `/termos`, `/privacidade`, `/entrar`, `/cadastro`, `/verificar-email` | Público | Landing white-label (`club.config.ts`), documentos legais, auth e `ConsentRecord` 18+ |
| `(account)` | `/assinar`, `/assinar/retorno`, `/conta/assinatura`, `/conta/privacidade`, `/conta/suspensa` | `requireUser()` | Hard paywall, coleta fiscal pré-checkout, renovação Pix, `Cancellation` interno, `Withdrawal` 7d, export JSON e exclusão LGPD |
| `(club)` | `/onboarding`, `/feed`, `/posts/[id]`, `/membros`, `/membros/[handle]`, `/busca`, `/lives` | `requireMember()` | Experiência fechada do clube (timeline, tópicos, diretório, busca e placeholder de lives para Fase 2) |
| `(admin)` | `/admin`, `/admin/membros`, `/admin/denuncias`, `/admin/arrependimentos`, `/admin/topicos` | `requireAdmin()` | Operação, fila de `Report`s, `WithdrawalRequest`s, `ComplimentaryAccess` e `Suspension` |
| `api` | `api/auth/[...all]`, `api/webhooks/billing/[provider]`, `api/media/presign`, `api/feed/updates`, `api/account/export` | Específico por rota | Better Auth, webhooks HMAC, upload presigned R2, polling leve do feed e download JSON LGPD |
| `api/schedules` | `api/schedules/daily-maintenance` | Privado (`handleSchedule`) | Expurgo `AccessLog` > 6 meses, sweep de `GracePeriod`/`ComplimentaryAccess` e limpeza R2 |

---

## 7. Estratégia de testes e verificação

- **Checks estáticos:** `pnpm typecheck`, `pnpm lint` e `pnpm build` rodando localmente e no CI.
- **Testes unitários e de contrato (Vitest):**
  - Máquina de estados de `Subscription` e `billing_charges` (renovação mensal Pix, `GracePeriod` de 3 dias via sweep, `Cancellation` interno `NEXT_CYCLE`, `Withdrawal` ≤ 7 dias com estorno via API, `Suspension` e disputa MED).
  - `AbacatePayAdapter` (validação de `webhookSecret` + `X-Webhook-Signature` HMAC-SHA256, idempotência por `event.id`, normalização v2 de cobranças Pix e reembolsos).
  - Matriz de `hasActiveMembership` e guards (`requireUser`, `requireMember`, `requireAdmin`).
  - Proteção anti-SSRF do extrator de preview de links.
  - Exclusão LGPD com limpeza de `media_assets` via `InMemoryMediaStorage` e expurgo de `AccessLog` > 6 meses.
- **Testes E2E e revisão visual (Playwright):** fluxo completo `Visitor` -> `User` -> checkout/webhook simulado -> `Member` -> `Post`/`Comment` com imagem/GIF -> `Report` -> `Admin` -> exportação e exclusão LGPD, conferindo desktop (`1440x900`) e mobile (`390x844`).
- **Validação manual em staging:** login Google e e-mail/senha via Resend, persistência na Neon `aws-sa-east-1`, webhooks reais em modo dev/sandbox do AbacatePay, acesso privado ao bucket R2 e captura de erro no Sentry.
