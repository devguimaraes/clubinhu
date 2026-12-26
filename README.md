# Clubinhu

Comunidade fechada para profissionais de social media, creators e agências, construída com Next.js (App Router), TypeScript, Tailwind CSS v4, shadcn/ui e infraestrutura consolidada na Cloudflare (Workers, D1, R2 e Cron Triggers).

- **Produção (beta fechado):** https://clubinhu.devgmrs.workers.dev
- **Licença:** [MIT](./LICENSE)

---

## Visão geral

O Clubinhu opera como uma instância única (`Club`) acessível no beta fechado por `Invitation` gerado pelo `Admin` (`ACCESS_MODE=invite_only`), com arquitetura preparada para cadastro aberto futuro (`ACCESS_MODE=open`).

### Funcionalidades entregues no MVP
- **Entrada e identidade:** convites com expiração e limite de usos, cadastro por e-mail/senha (com confirmação via Resend) ou Google OAuth (Better Auth), onboarding e `Profile` profissional (`@handle`, bio, nicho, avatar no R2 privado e links sociais).
- **Timeline fechada:** feed cronológico paginado por cursor, filtro por `Topic`s fixos, posts fixados pelo `Admin`, anexos de até 4 imagens/GIFs (upload direto ao R2 via URL assinada ou busca em tempo real no GIPHY) e preview Open Graph com proteção anti-SSRF.
- **Vitrine:** projetos dos membros com nome, link, imagens e um voto por `Member`, em ordem de novos ou de votados, e aba de projetos no `Profile`.
- **Segmentos:** mercados atendidos no `Profile` e um por `Post`, com filtro na timeline, na Vitrine e no Explorar.
- **Palavrinha:** jogo de palavras aberto a todos em `/palavrinha`, com card de resultado e sequência de rodadas para `Member`.
- **Mensagem direta:** conversa particular em texto entre dois `Member`s, com contagem de não lidas, bloqueio e denúncia.
- **Metas em dupla:** uma meta por mês para cada `Member`, com dupla por convite, registro por semana e encerramento.
- **Discussões e descoberta:** árvore de `Comment`s multi-nível (estilo Reddit), curtidas em posts e comentários, diretório pesquisável de membros e busca full-text (FTS5 no D1).
- **Moderação e administração:** fila de `Report`s com alerta por e-mail ao `Admin`, gestão de `Invitation`s, `Topic`s e `Member`s, além de `Suspension` com revogação imediata de sessão e ocultação automática de posts enquanto ativa.
- **Privacidade e segurança (LGPD):** exportação de dados em JSON, exclusão definitiva de conta (com outbox para limpeza no R2 e anonimização de comentários com respostas), `AccessLog` append-only com expurgo em 180 dias, CSP com nonce dinâmico por request e rate limiting distribuído em D1.

---

## Stack técnica

| Camada | Tecnologia |
| --- | --- |
| Framework e UI | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, shadcn/ui |
| Runtime e Edge | Cloudflare Workers via `@opennextjs/cloudflare` + Cron Triggers |
| Banco de dados | Cloudflare D1 (SQLite + FTS5) + Drizzle ORM (`sqlite-core`) |
| Autenticação | Better Auth (`drizzleAdapter` SQLite, Google OAuth, e-mail/senha) |
| Storage de mídia | Cloudflare R2 privado (`aws4fetch` SigV4, verificação de magic bytes) |
| Serviços externos | Resend (e-mail transacional) e GIPHY API (proxy autenticado no servidor) |
| Qualidade e testes | ESLint, TypeScript (`tsc --noEmit`), Vitest (`node:sqlite` + FTS5), Playwright E2E |
| CI/CD | GitHub Actions ([.github/workflows/deploy.yml](./.github/workflows/deploy.yml)) |

---

## Estrutura do repositório

```text
.
├── .github/                  # Workflows de CI/CD (GitFlow) e template de PR
├── docs/
│   ├── ARCHITECTURE.md       # Desenho técnico, módulos, modelo de dados e rotas
│   ├── OPERATIONS.md         # Runbook de Cloudflare, secrets, D1, R2 e bootstrap Admin
│   ├── ROADMAP.md            # Fases do produto (0A, 0B, 1, 2 e 3)
│   ├── adr/                  # Architecture Decision Records (ADRs)
│   └── agents/               # Regras de issue tracker e domínio
├── drizzle/                  # Migrations SQL do D1 e seed idempotente (drizzle/seeds/)
├── e2e/                      # Testes E2E Playwright (público e autenticado)
├── public/                   # Assets estáticos e headers base (_headers)
├── scripts/                  # CLI operacional (bootstrap de convite e promoção de Admin)
├── src/
│   ├── app/                  # Rotas App Router: (public), (club), (admin) e api/*
│   ├── components/           # Componentes UI (shadcn/ui, auth, club, admin)
│   ├── db/                   # Schema Drizzle, constantes e factory createDb(d1)
│   ├── lib/                  # Auth, env Zod, rate limit D1, seams externos e helpers
│   ├── modules/              # 5 módulos profundos: identity, community, media, moderation, compliance
│   ├── proxy.ts              # CSP dinâmico com nonce e redirect UX de rotas protegidas
│   └── test/                 # Adaptador D1 real sobre node:sqlite para testes
├── custom-worker.ts          # Entrypoint do Worker (OpenNext fetch + Cron scheduled)
├── GLOSSARY.md               # Vocabulário canônico do domínio
├── CONTRIBUTING.md           # Fluxo GitFlow, commits, PRs e padrões de código
└── wrangler.jsonc            # Configuração de Worker, D1, R2, Cron e observabilidade
```

---

## Como rodar localmente

### Pré-requisitos
- Node.js `>= 22.19.0` (suporte nativo a `node:sqlite`)
- `pnpm` `12.x` (`corepack enable`)
- Conta Cloudflare autenticada no Wrangler (`pnpm exec wrangler login`) apenas para operações remotas

### 1. Instalar dependências e configurar ambiente local
```bash
pnpm install
cp .dev.vars.example .dev.vars
```
Preencha `BETTER_AUTH_SECRET` no `.dev.vars` (gere com `openssl rand -base64 32`). As demais chaves externas (Resend, R2, Google OAuth, GIPHY) são opcionais no ambiente local.

### 2. Aplicar migrations e seed no D1 local
```bash
pnpm db:migrate:local
pnpm db:seed:local
```

### 3. Iniciar o servidor
- Desenvolvimento rápido Next.js:
  ```bash
  pnpm dev
  ```
- Preview fiel ao runtime Cloudflare Workers (`workerd` + D1/R2 locais):
  ```bash
  pnpm preview
  ```

### 4. Criar primeiro convite e promover `Admin` local
```bash
pnpm admin:invite -- --local
# Cadastre a conta em http://127.0.0.1:8787/convite/<CODIGO>
pnpm admin:promote -- --email seu@email.com --local --verify-email
```

---

## Scripts disponíveis

| Comando | O que faz |
| --- | --- |
| `pnpm dev` | Inicia o servidor Next.js em modo desenvolvimento |
| `pnpm build` | Compila a aplicação Next.js |
| `pnpm build:cf` | Gera o bundle OpenNext para Cloudflare Workers (`.open-next/worker.js`) |
| `pnpm preview` | Compila e executa o app localmente via `wrangler` |
| `pnpm typecheck` | Gera tipos de rota (`next typegen`) e roda `tsc --noEmit` |
| `pnpm lint` | Executa ESLint em todo o projeto |
| `pnpm test` | Executa toda a suíte Vitest com SQLite + FTS5 reais |
| `pnpm test:e2e` | Executa testes E2E Playwright (desktop e mobile) contra `wrangler dev --local` |
| `pnpm db:generate` | Gera nova migration SQL a partir de `src/db/schema/` |
| `pnpm db:migrate:local` | Aplica migrations pendentes no D1 local |
| `pnpm db:migrate:remote` | Aplica migrations pendentes no D1 remoto (o deploy da `main` já faz isso) |
| `pnpm db:seed:local` | Executa seed idempotente dos 6 `Topic`s iniciais no D1 local |
| `pnpm db:seed:remote` | Executa seed idempotente no D1 remoto |
| `pnpm admin:invite` | Gera `Invitation` via CLI (`--local` padrão ou `--remote`) |
| `pnpm admin:promote` | Promove um usuário cadastrado para `Admin` (`--local` ou `--remote`) |
| `pnpm cf-typegen` | Atualiza `cloudflare-env.d.ts` a partir de `wrangler.jsonc` |

---

## Fluxo de trabalho (GitFlow)

O repositório segue **GitFlow** simplificado:
- `main`: branch de produção. Todo push/merge em `main` executa CI completo, aplica as migrations e faz deploy automático no Cloudflare Workers.
- `develop`: branch de integração do desenvolvimento contínuo. Todo push/PR em `develop` executa os gates de qualidade sem publicar em produção.
- `feat/*`, `fix/*`, `chore/*`, `docs/*`: branches de trabalho criadas a partir de `develop` e integradas via Pull Request.

Detalhes completos de commits, PRs, testes e padrões de código estão em [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## Documentação complementar

- [GLOSSARY.md](./GLOSSARY.md): vocabulário oficial do domínio (termos obrigatórios e termos a evitar).
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md): arquitetura em módulos profundos, modelo de dados e contratos.
- [docs/OPERATIONS.md](./docs/OPERATIONS.md): runbook de Cloudflare, secrets, CORS do R2, migrations e deploy.
- [docs/ROADMAP.md](./docs/ROADMAP.md): planejamento por fases do produto.
- [docs/adr/](./docs/adr/): histórico de decisões arquiteturais (ADRs).
- [CONTRIBUTING.md](./CONTRIBUTING.md): guia de GitFlow, Conventional Commits e critérios de qualidade.
