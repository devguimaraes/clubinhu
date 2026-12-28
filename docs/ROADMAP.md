# Roadmap Consolidado: Clubinhu

Documento mestre de planejamento do **Clubinhu**: comunidade fechada para profissionais de social media, creators e agências, com timeline entre membros, perfis profissionais e lives exclusivas.

- **Status:** revisado após pivô para MVP enxuto sem cobrança e stack consolidada na Cloudflare ([ADR-0009](./adr/0009-invite-only-mvp-on-cloudflare.md)).
- **Documentos de apoio:** vocabulário oficial em [GLOSSARY.md](../GLOSSARY.md), desenho técnico em [docs/ARCHITECTURE.md](./ARCHITECTURE.md) e decisões arquiteturais em [docs/adr/](./adr/).
- **Autor das estimativas de tempo:** estimativas técnicas internas do planejamento (não são benchmarks de mercado).

---

## 1. Visão do produto e decisões fechadas

Todas as decisões estruturais abaixo governam o desenho das fases:

| Eixo | Decisão fechada | Referência |
| --- | --- | --- |
| Produto e escopo | **Clube único** (sem abstração white-label multi-instância), construído **do zero** em licença **MIT** | [ADR-0001](./adr/0001-single-tenant-architecture.md), [ADR-0002](./adr/0002-build-from-scratch-over-roost.md), [ADR-0009](./adr/0009-invite-only-mvp-on-cloudflare.md) |
| Acesso inicial | **Beta fechado por `Invitation`** gerado pelo `Admin`, com modo de entrada isolado em configuração (`invite_only` pronto para virar `open` no futuro) | [ADR-0009](./adr/0009-invite-only-mvp-on-cloudflare.md) |
| Monetização e jurídico | **Fora do MVP**: sem gateway de pagamento, sem paywall pago, sem fluxo de NFS-e e sem bloqueio de pacote jurídico comercial nesta etapa | [ADR-0009](./adr/0009-invite-only-mvp-on-cloudflare.md) |
| Dinâmica da comunidade | **Muitos-para-muitos**: qualquer `Member` ou `Admin` publica `Post`s, comenta e curte. A mensagem direta ficou fora do MVP e entrou depois | [GLOSSARY.md](../GLOSSARY.md), [ADR-0015](./adr/0015-direct-messages-by-polling-on-d1.md) |
| Tempo real | **Sem WebSocket dedicado na Fase 1** (atualização otimista + polling leve); tempo real entra na Fase 2 com **Cloudflare Durable Objects** para o chat das lives | [ADR-0004](./adr/0004-defer-websocket-to-phase-2.md), [ADR-0009](./adr/0009-invite-only-mvp-on-cloudflare.md) |
| Infraestrutura | **Consolidada na Cloudflare**: Workers (Next.js via OpenNext), D1 (SQLite + Drizzle ORM + FTS5), R2 privado e Cron Triggers, com Resend para e-mail transacional | [ADR-0009](./adr/0009-invite-only-mvp-on-cloudflare.md) |
| Privacidade (LGPD) | Base técnica mantida desde o MVP: exportação JSON, exclusão definitiva de conta removendo `Post`s, `Comment`s e mídias no R2, e `AccessLog` com expurgo em 6 meses | [ADR-0006](./adr/0006-lgpd-account-deletion-removes-member-content.md) |

---

## 2. Fases do projeto

```mermaid
flowchart LR
    F0A["Fase 0A: Design e Telas<br/>Identidade visual, Design System,<br/>protótipos e fluxo de rotas"]
    F0B["Fase 0B: Setup Cloudflare<br/>Workers, D1 + Drizzle (schema validado),<br/>Better Auth, R2, GIPHY proxy e Resend"]
    F1["Fase 1: MVP Beta Fechado<br/>Invitation, Profile, Feed, Comment em árvore,<br/>GIPHY, FTS5, Report, Admin e LGPD"]
    F2["Fase 2: Lives e Chat<br/>LiveSession + YouTube/Stream Live +<br/>chat WebSocket via Durable Objects"]
    F3["Fase 3: Aberto e Extras<br/>ACCESS_MODE=open, Vitrine,<br/>Notificações, Eventos e Analytics"]

    F0A -->|"dita schema e índices"| F0B --> F1 --> F2 --> F3
```

| Fase | Nome | O que entra | Complexidade | Tempo estimado (1 dev solo + IA) |
| --- | --- | --- | --- | --- |
| 0A | Design System e modelagem de telas | Identidade visual, Design System (tokens, tipografia, componentes base), hierarquia de páginas, fluxos de navegação e validação do impacto no banco antes das migrations | Média | 3 a 5 dias |
| 0B | Setup na Cloudflare | Next.js + OpenNext em Cloudflare Workers, D1 + Drizzle (com schema validado pelas telas), Better Auth (Google + e-mail/senha), R2 privado, GIPHY proxy, Resend, CI e deploy de preview | Baixa a média | 2 a 4 dias |
| 1 | MVP do Clubinhu (beta fechado) | Entrada por `Invitation` (preparada para cadastro aberto), `Profile`, timeline com `Topic`s, `Post`s, `Comment`s em árvore (multi-nível), busca de GIFs via GIPHY, diretório/busca FTS5, `Report`, painel `Admin` e base técnica de LGPD | Média a alta | 2 a 4 semanas |
| 2 | Live externa e chat | `LiveSession` (1 por vez), embed YouTube Live ou Cloudflare Stream Live, `LiveChatMessage` em tempo real via Cloudflare Durable Objects com replay e moderação | Média | 1 a 2 semanas |
| 3 | Cadastro aberto e extras | Virada para cadastro aberto (`open`), Vitrine, Notificações, papel `Moderator`, Eventos, Analytics interno e eventual monetização futura | Média | 2 a 5 semanas |

**Tempo total estimado:** cerca de **4 a 6 semanas** para colocar o MVP do clubinho rodando no beta fechado (Fases 0A, 0B e 1), incluindo identidade visual, Design System e modelagem das telas antes de travar o banco.

### Fase 0A: Identidade visual, Design System e modelagem de telas (antes do banco)

**Escopo**

- Definir **identidade visual** do Clubinhu: direção estética, paleta de cores (claro/escuro se aplicável), tipografia, tom de voz e identidade da marca.
- Montar o **Design System** base sobre Tailwind CSS e shadcn/ui: tokens de cor, espaçamento, raio de borda, estados de interação e componentes reutilizáveis (cards de post, árvore de comentários, composer com seletor de GIFs, avatares, badges de nicho e navegação mobile/desktop).
- Mapear a **hierarquia completa de páginas, rotas e estados** (`(public)`, `(club)` e `(admin)`), desenhando protótipos navegáveis do fluxo de entrada e da experiência interna.
- Revisar o modelo de dados do D1 a partir das telas validadas, garantindo que relações, colunas e índices (como comentários em árvore, contadores e filtros) suportem o front-end sem refatorações depois.

**Critério de pronto**

- Identidade visual e tokens do Design System aprovados.
- Protótipos das telas principais (entrada por convite, feed, post com comentários em árvore, composer com busca GIPHY, perfil e painel admin) validados em desktop e mobile.
- Schema Drizzle e índices do D1 revisados contra os dados que cada tela realmente consome.

### Fase 0B: Setup e fundação na Cloudflare

**Escopo**

- Criar aplicação Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui configurada para **Cloudflare Workers** via `@opennextjs/cloudflare` (`wrangler.jsonc`), já aplicando os tokens do Design System.
- Provisionar banco **Cloudflare D1**, configurar **Drizzle ORM** (`sqlite-core`) com o schema validado na Fase 0A e rodar a primeira migration (local via Wrangler e remoto em staging/produção).
- Configurar **Better Auth** com adapter Drizzle (SQLite/D1), **Google OAuth + e-mail/senha** e verificação de e-mail via **Resend**.
- Configurar bucket privado no **Cloudflare R2** (URLs assinadas PUT/GET), proxy server-side para a **API do GIPHY** e **Cloudflare Cron Triggers** para manutenção diária.
- Configurar observabilidade nativa no Workers Logs e CI básico (typecheck, lint e testes com Vitest).

**Fora desta fase:** timeline completa, moderação e lives.

**Critério de pronto**

- Um `Visitor` com `Invitation` válido cria conta (Google ou e-mail/senha), confirma o e-mail e faz login em ambiente Cloudflare como `Member`.
- O app sobe localmente com `wrangler` / D1 local e faz deploy funcional em Cloudflare Workers sem passos manuais ocultos.
- Nenhum segredo fica versionado no Git.

### Fase 1: MVP do Clubinhu (beta fechado por convite)

**Escopo**

- **Acesso por `Invitation` (pronto para cadastro aberto):**
  - Modo de entrada configurável (`ACCESS_MODE=invite_only | open`).
  - No beta fechado (`invite_only`), o `Admin` gera links/códigos de `Invitation` com expiração e limite de usos (único ou múltiplo) e pode revogá-los a qualquer momento.
  - `Visitor` sem sessão vê apenas a página inicial do clube, login e tela de resgate de convite.
- **`Profile` profissional:** nome, `@handle` único, bio, avatar (R2 privado), nicho (ex.: social media, creator, agência, estrategista) e links opcionais de redes sociais e portfólio.
- **Timeline fechada (muitos-para-muitos):**
  - Feed cronológico único filtrado por `Topic`s fixos criados pelo `Admin`, com suporte a posts fixados no topo.
  - `Post`: texto, até 4 imagens ou GIFs (upload no bucket privado R2 com URLs assinadas ou busca integrada via **API do GIPHY**) e preview automático de links (Open Graph server-side com proteção anti-SSRF).
  - `Comment`: comentários em árvore com múltiplos níveis de aninhamento (estilo Reddit, com `parentCommentId`, `rootCommentId`, `depth` e opção de recolher subárvores), aceitando texto, imagem (R2) ou GIF (upload ou busca GIPHY).
  - Curtidas em `Post` e em `Comment`.
  - Autor pode editar (com indicação visual "editado") e apagar próprios `Post`s e `Comment`s.
  - Atualizações otimistas nas ações do próprio membro + polling leve para sinalizar novos posts sem WebSocket na Fase 1.
- **Descoberta básica:** diretório pesquisável de membros por nome, `@handle` e nicho, mais busca de texto nos posts usando **FTS5 no Cloudflare D1**.
- **Moderação e painel `Admin`:**
  - Fluxo de `Report` em `Post` e `Comment`, enviando à fila do `Admin` com alerta por e-mail via Resend.
  - Painel do `Admin` para gerenciar `Invitation`s, listar `Member`s, gerenciar `Topic`s, fixar ou remover conteúdo, revisar `Report`s e aplicar ou revogar `Suspension`.
  - `Suspension` revoga acesso imediatamente em toda rota autenticada.
- **Base técnica de LGPD:**
  - Autoatendimento de **exportação de dados em JSON** (perfil, posts e comentários).
  - Autoatendimento de **exclusão definitiva de conta**: apaga perfil, `Post`s, `Comment`s e arquivos de imagem/GIF no R2 via outbox ([ADR-0006](./adr/0006-lgpd-account-deletion-removes-member-content.md)).
  - Tabela `access_logs` append-only no D1 com expurgo automatizado após **6 meses** via Cron Trigger.

**Fora desta fase:** cobrança e pagamentos, live e chat de live, DM entre membros, upload nativo de vídeo, papel `Moderator` separado, Vitrine/Ranking, Eventos e app mobile nativo.

**Critério de pronto**

1. `Admin` gera um `Invitation`, envia o link para um `Visitor`, que cria conta (Google ou e-mail/senha), conclui o `/onboarding` do `Profile` e acessa a comunidade como `Member`.
2. `Visitor` sem convite válido não consegue criar conta enquanto `ACCESS_MODE=invite_only` e não acessa rotas, APIs ou mídias da comunidade.
3. `Member` A publica `Post` (texto + imagens/GIF + link) em um `Topic`; `Member` B curte o post, envia `Comment` com imagem/GIF e curte comentários; ambos editam/apagam próprios itens e encontram perfis na busca/diretório.
4. `Report` chega à fila do `Admin` com alerta por e-mail; `Suspension` bloqueia o acesso imediatamente; exportação JSON gera o arquivo do titular; exclusão LGPD apaga posts, comentários e objetos correspondentes no bucket privado do R2.
5. Nenhuma imagem ou GIF do R2 fica acessível publicamente sem URL assinada.

### Fase 2: Live externa e chat em tempo real

**Escopo**

- **Agenda e sala de `LiveSession`:** 1 live por vez, gerenciada pelo `Admin` com título, descrição, data/hora e status (`scheduled`, `live`, `ended`), acessível apenas para `Member`s.
- **Player desacoplado:** começar com **YouTube Live (Unlisted)** via iframe ou **Cloudflare Stream Live** (signed URLs e gravação automática no mesmo ecossistema Cloudflare).
- **Replay:** após encerrar, a página da `LiveSession` exibe a gravação quando disponível.
- **Chat da live (`LiveChatMessage`):** mensagens persistidas no D1 para consulta no replay e moderação pelo `Admin`. A primeira versão lê o D1 a cada 8 segundos ([ADR-0011](./adr/0011-live-chat-polling-on-d1.md)). WebSocket com **Cloudflare Durable Objects** entra quando o uso pedir.

**Estado:** agenda, sala, chat por polling, reações, lembrete por e-mail e replay estão no código, com YouTube como player.

### Fase 3: Cadastro aberto e extras incrementais

| Prioridade | Item | Escopo resumido |
| --- | --- | --- |
| 1 | **Cadastro aberto (`open`)** | Ativar `ACCESS_MODE=open` permitindo cadastro direto sem `Invitation`, mantendo verificação de e-mail e moderação |
| 2 | **Vitrine** | Já existe: `Project` com nome, link, imagens e voto único por `Member`, em ordem de novos ou de votados, e aba de projetos no `Profile` ([ADR-0012](./adr/0012-projects-are-posts.md)). Serviços continuam no `Topic` Oportunidades e Parcerias |
| 2 | **Segmentos** | Já existe: mercados atendidos no `Profile` e um por `Post`, com filtro na timeline, na Vitrine e no Explorar ([ADR-0013](./adr/0013-segments-are-a-filter.md)) |
| 2 | **Palavrinha** | Já existe: jogo de palavras aberto a todos em `/palavrinha`, com lista marcada pelo `Admin`, sequência para `Member` e card de resultado ([ADR-0014](./adr/0014-word-game-answers-live-in-the-database.md)). Falta passar de quinzenal para diário |
| 2 | **Mensagem direta** | Já existe: conversa em texto entre dois `Member`s, com não lidas, bloqueio e denúncia ([ADR-0015](./adr/0015-direct-messages-by-polling-on-d1.md)). Falta imagem |
| 2 | **Metas em dupla** | Já existe: uma meta por mês, dupla por convite, registro por semana, encerramento, lembretes nos avisos e denúncia ([ADR-0016](./adr/0016-monthly-goals-in-pairs.md)) |
| 3 | **Notificações** | Avisos no app, menções com `@` e e-mail de live começando já existem. Falta e-mail configurável |
| 4 | **Moderação avançada** | Papel `Moderator` separado de `Admin` e trilha de auditoria das remoções e suspensões |
| 5 | **Eventos e Analytics** | Agenda de encontros com RSVP e painel interno de métricas direto do D1 |
| 6 | **Monetização (opcional)** | Caso o clube passe a cobrar no futuro, reativar o desenho de billing desacoplado ([ADR-0003](./adr/0003-decoupled-payment-gateway-abacatepay.md)) |

---

## 3. Stack consolidada na Cloudflare

Todas as bibliotecas centrais usam licenças permissivas (MIT / Apache 2.0):

| Camada | Escolha | Observação arquitetural |
| --- | --- | --- |
| Frontend e UI | **Next.js (App Router)** + TypeScript + Tailwind CSS + **shadcn/ui** | App full-stack único focado no Clubinhu |
| Runtime e Deploy | **Cloudflare Workers** (`@opennextjs/cloudflare`) + **Cron Triggers** | Hospedagem, edge routing e jobs diários no mesmo painel |
| Backend e validação | **Route Handlers / Server Actions** + **Zod** | Validação estrita nas bordas (inputs, env vars e uploads) |
| Banco e ORM | **Cloudflare D1 (SQLite)** + **Drizzle ORM** (`sqlite-core`) | Schema relacional tipado e busca textual via **FTS5** |
| Autenticação | **Better Auth** + adapter Drizzle (SQLite) | Google OAuth + e-mail/senha, sessão no D1 e verificação de e-mail |
| Storage de mídia | **Cloudflare R2** (bucket privado) | Avatares, imagens e GIFs enviados via URLs assinadas (PUT no upload, GET de 10 min na leitura) |
| Busca de GIFs | **GIPHY API** (via proxy no Worker) | Campo de busca de GIFs em `Post` e `Comment` sem expor a chave de API no navegador |
| E-mail transacional | **Resend** | Verificação de e-mail, links de `Invitation` e alertas de `Report` |
| Observabilidade | **Cloudflare Workers Logs** + logs estruturados | Monitoramento nativo no painel da Cloudflare |
| Tempo real e Live (Fase 2) | **Cloudflare Durable Objects** + **YouTube Live** ou **Cloudflare Stream Live** | Chat em WebSocket nativo e player isolado no mesmo ecossistema |
