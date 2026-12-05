# Roadmap Consolidado: Clubinhu

Documento mestre de planejamento do **Clubinhu**: comunidade fechada por assinatura voltada a profissionais adultos (18+) de social media, creators e agências, com timeline entre membros, perfis profissionais e lives externas (embed), inspirado funcionalmente no [biip club](https://biip.club/).

- **Status:** consolidado após sessão de `/grill-with-docs` (26/11/2026).
- **Documentos de apoio:** vocabulário oficial em [GLOSSARY.md](../GLOSSARY.md) e decisões arquiteturais em [docs/adr/](./adr/).
- **Autor das estimativas de tempo:** estimativas técnicas internas do planejamento (não são benchmarks de mercado).
- **Datas de consulta de fontes técnicas e regulatórias:** 20/11/2026 (levantamento inicial), 26/11/2026 (regiões da Neon e revisão inicial do AbacatePay) e 05/12/2026 (revisão da documentação oficial da API v2 do AbacatePay: Pix avulso, Pix Automático, verificação de conta, chaves de API, Portal do Cliente e reembolsos).
- **Aviso legal:** este documento **não é parecer jurídico** nem consultoria fiscal ou de conformidade. As referências apontam textos oficiais para revisão com advogado e contador antes de cobrar em produção.
- **Regra editorial:** nenhum número de mercado ou preço não confirmado é inventado; o que depende de validação externa está sinalizado explicitamente.

---

## 1. Visão do produto e decisões fechadas

Todas as decisões estruturais abaixo foram fechadas antes do início da codificação e governam o desenho das fases:

| Eixo | Decisão fechada | Referência |
| --- | --- | --- |
| Tenancy e operação | **Single-tenant** (1 deploy = 1 clube), com branding, textos, links legais e tópicos iniciais centralizados em `club.config.ts` para reutilização por instância | [ADR-0001](./adr/0001-single-tenant-architecture.md) |
| Código e licença | **Repositório público em licença MIT**, construído **do zero** (Roost usado apenas como referência de produto) | [ADR-0002](./adr/0002-build-from-scratch-over-roost.md) |
| Público e acesso | **Clube fechado (hard paywall)** estritamente para **maiores de 18 anos**; `Visitor` acessa apenas landing, cadastro, login e documentos legais | [GLOSSARY.md](../GLOSSARY.md) |
| Dinâmica da comunidade | **Muitos-para-muitos**: qualquer `Member` ou `Admin` publica `Post`s, comenta e curte; sem DM no MVP | [GLOSSARY.md](../GLOSSARY.md) |
| Gateway e cobrança | Porta desacoplada de `PaymentGateway` iniciando no **AbacatePay com Pix avulso mensal**, pronta para adicionar Pix Automático, cartão recorrente, **Asaas** ou **Mercado Pago**; **1 `Plan` mensal sem trial** | [ADR-0003](./adr/0003-decoupled-payment-gateway-abacatepay.md), [ADR-0008](./adr/0008-monthly-one-time-pix-in-mvp.md) |
| Tempo real | **Sem WebSocket dedicado na Fase 1** (otimista + polling/SSE leve); tempo real persistente entra na Fase 2 para o chat das lives | [ADR-0004](./adr/0004-defer-websocket-to-phase-2.md) |
| Privacidade e infra | **Vercel + Neon (`aws-sa-east-1`) + Cloudflare R2 privado + Resend + Sentry**; exclusão LGPD remove posts, comentários e mídias no R2; `AccessLog` mantido por 6 meses | [ADR-0006](./adr/0006-lgpd-account-deletion-removes-member-content.md), [ADR-0007](./adr/0007-managed-infra-with-brazil-postgres.md) |

O [biip club](https://biip.club/) não é open source (é operado pela AbacatePay Tecnologia Ltda., conforme [termos](https://biip.club/termos)). Este projeto não copia código proprietário e usa o produto apenas como referência funcional.

---

## 2. Fases do projeto

| Fase | Nome | O que entra | Complexidade (estimativa) | Tempo estimado (1 dev solo + IA) |
| --- | --- | --- | --- | --- |
| 0 | Setup e fundação | Repo MIT, `club.config.ts`, Neon `aws-sa-east-1`, Drizzle, Better Auth, R2, Resend, Sentry, CI, staging e conta AbacatePay | Baixa a média | 3 a 7 dias |
| 1 | MVP pagante (sem live) | Hard paywall, billing desacoplado (AbacatePay), timeline com `Topic`s, `Post`s, `Comment`s (com imagem/GIF), diretório/busca, `Report`, painel `Admin`, LGPD e `AccessLog` | Alta | 4 a 7 semanas |
| 2 | Live externa e chat | `LiveSession` (1 por vez), embed YouTube Live desacoplado, `LiveChatMessage` em tempo real persistido com replay e moderação | Média | 1 a 2 semanas |
| 3 | Extras incrementais | Vitrine/Ranking (1º extra), Notificações, `Moderator`, Eventos, Analytics interno e expansões de billing (plano anual, Asaas/Mercado Pago) | Média a alta | 3 a 6 semanas |

**Tempo total estimado:** cerca de **8 a 15 semanas** para um v1 completo (Fases 0 + 1 + 2 + Vitrine); cerca de **4 a 6 meses** se toda a Fase 3 for concluída com polimento. Adiar o servidor WebSocket dedicado para a Fase 2 reduz o risco operacional da Fase 1; em contrapartida, `Report`, busca/diretório e mídia em comentários entram já no MVP para evitar lacunas de moderação e retenção.

### Fase 0: Setup e fundação

**Escopo**

- Inicializar repositório Git, arquivo `LICENSE` (MIT) e `README.md` de setup reprodutível.
- Criar aplicação Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui.
- Criar módulo tipado `club.config.ts` (com variáveis de ambiente) isolando marca, copy institucional, links legais, nichos e `Topic`s padrão.
- Provisionar PostgreSQL na **Neon fixado em `aws-sa-east-1` (São Paulo)**, configurar Drizzle ORM e rodar primeira migration.
- Configurar **Better Auth** com **Google OAuth + e-mail/senha**, verificação de e-mail obrigatória via **Resend** e registro de `ConsentRecord` versionado (declaração 18+, Termos e Política de Privacidade com versão, data/hora e IP).
- Configurar bucket privado no **Cloudflare R2** (URLs assinadas), monitoramento de erros no **Sentry** e CI básico (lint, typecheck e testes de fumaça).
- Subir deploy de staging na **Vercel** conectado ao banco de staging.
- Configurar a conta no **AbacatePay** em **Modo Teste** com chave de **API v2** (`abc_dev_...`) e preparar os requisitos de verificação de produção (CNPJ, site no ar com e-mail, WhatsApp, Termos, Privacidade e CNPJ no rodapé).
- Preparar rascunho de Termos de Uso, Política de Privacidade (listando transferência internacional de Vercel, R2, Resend e Sentry) e inventário inicial de dados pessoais (LGPD art. 37).

**Fora desta fase:** timeline, upload de mídia de posts, checkout real, lives e painel administrativo completo.

**Critério de pronto**

- Um `Visitor` cria conta (Google ou e-mail/senha), confirma o e-mail, registra `ConsentRecord` (18+) e faz login em staging como `User`.
- O app sobe localmente a partir do `README.md` sem passos manuais ocultos, com banco migrado na Neon (`aws-sa-east-1`).
- Nenhum segredo está versionado no Git e o arquivo `LICENSE` (MIT) está presente.
- Conta no AbacatePay configurada em Modo Teste com chave API v2 e checklist de verificação de produção mapeado para envio assim que o site estiver no ar.

### Fase 1: MVP pagante (sem live e sem WebSocket dedicado)

**Escopo**

- **Onboarding e hard paywall:** fluxo **conta antes do checkout**. `User` sem `Subscription` ativa nem `ComplimentaryAccess` vê apenas a tela de assinatura, área de cobrança/recibos e configurações de privacidade.
- **Coleta pré-checkout:** formulário validado com Zod capturando nome completo, CPF/CNPJ (`taxId`) e celular (`cellphone`) antes de criar o cliente e o checkout no gateway. *(Endereço fica fora do MVP até validação da exigência municipal de NFS-e com o contador.)*
- **Billing desacoplado (`PaymentGateway`):**
  - Adaptador inicial do **AbacatePay** para **1 `Plan` mensal sem trial gratuito**, iniciando com **cobranças avulsas em Pix renovadas a cada ciclo de 30 dias** ([ADR-0008](./adr/0008-monthly-one-time-pix-in-mvp.md)).
  - Máquina de estados interna para `Subscription` (`incomplete`, `active`, `past_due`, `canceled`, `withdrawn`, `expired`) guiada exclusivamente por webhooks verificados (`webhookSecret` na URL + `X-Webhook-Signature` HMAC-SHA256) e idempotentes, com reconciliação por consulta à API.
  - **Renovação e `GracePeriod` de 3 dias:** lembretes antes do término do ciclo para gerar/pagar o novo Pix e janela de 3 dias em `past_due` após `currentPeriodEnd`, mantendo o acesso enquanto o `Member` regulariza o pagamento (com aviso no app e por e-mail via Resend).
  - **`Cancellation` (`NEXT_CYCLE`) 100% interno:** o `Member` cancela direto no app marcando `cancelAtPeriodEnd = true`, interrompendo avisos e novas cobranças enquanto preserva acesso até `currentPeriodEnd`, sem redirecionar ao Portal do Cliente do AbacatePay ([ADR-0008](./adr/0008-monthly-one-time-pix-in-mvp.md)).
  - **`Withdrawal` (7 dias, CDC art. 49):** botão explícito no app disponível apenas nos 7 dias corridos da primeira contratação; cria `WithdrawalRequest`, envia e-mail de confirmação (Decreto 7.962/2013), revoga acesso imediatamente e aciona o reembolso integral pela API v2 do AbacatePay (`POST /v2/checkouts/refund` ou `POST /v2/transparents/refund`), gerando alerta prioritário ao `Admin` apenas em caso de erro ou saldo insuficiente.
  - **Reentrada e inativos:** se um `Member` apenas cancela ou vence (sem `Suspension` nem exclusão LGPD), seus posts e comentários permanecem visíveis e seu `Profile`/`@handle` fica preservado; reentrada após `Withdrawal` anterior é permitida com indicador visível para o `Admin`.
  - **`ComplimentaryAccess`:** concessão manual pelo `Admin` com motivo e expiração opcional, sem criar assinatura fictícia no gateway.
- **`Profile` profissional:** nome, `@handle`, bio, avatar (R2 privado), nicho (ex.: social media, creator, agência, estrategista) e links opcionais de redes sociais/portfólio (Instagram, TikTok, YouTube, LinkedIn, site).
- **Timeline fechada (muitos-para-muitos):**
  - Feed cronológico único filtrado por `Topic`s fixos criados pelo `Admin`, com suporte a posts fixados no topo.
  - `Post`: texto, até 4 imagens ou GIFs (bucket privado R2 com URLs assinadas) e preview automático de links.
  - `Comment`: lista plana em 1 nível (com menção `@handle`), aceitando texto, imagem ou GIF.
  - Curtidas em `Post` e em `Comment`.
  - Autor pode editar (com indicação visual "editado") e apagar próprios `Post`s e `Comment`s.
  - Atualizações otimistas nas ações do próprio membro + polling ou SSE leve para sinalizar novos posts sem servidor WebSocket dedicado ([ADR-0004](./adr/0004-defer-websocket-to-phase-2.md)).
- **Descoberta básica:** diretório pesquisável de membros por nome, `@handle` e nicho, mais busca simples de texto nos posts diretamente no PostgreSQL.
- **Moderação e `Admin` mínimo:**
  - Fluxo mínimo de `Report` em `Post` e `Comment`, enviando à fila do `Admin` com notificação por e-mail (cobrindo também a retirada diligente do Marco Civil art. 21).
  - Painel do `Admin` para listar `User`s, gerenciar `Topic`s, fixar/remover conteúdo, revisar `Report`s, acompanhar `WithdrawalRequest`s, conceder `ComplimentaryAccess` e aplicar `Suspension`.
  - `Suspension` revoga acesso imediatamente, encerra a `Subscription` internamente impedindo novas renovações e, em futuros adaptadores com recorrência automática, aciona o cancelamento imediato (`NOW`) no gateway.
- **Conformidade técnica (LGPD e Marco Civil):**
  - Autoatendimento de **exportação de dados em JSON** (LGPD arts. 18 e 19: perfil, posts, comentários e histórico de assinaturas).
  - Autoatendimento de **exclusão definitiva de conta** (LGPD art. 18): apaga perfil, `Post`s, `Comment`s e arquivos de imagem/GIF no R2, mantendo apenas registros fiscais/transacionais e `AccessLog`s sob retenção legal ([ADR-0006](./adr/0006-lgpd-account-deletion-removes-member-content.md)).
  - Tabela `AccessLog` append-only no PostgreSQL (`userId`, evento, IP, user-agent, timestamp) com rotina automatizada de expurgo após **6 meses** (Marco Civil art. 15).

**Fora desta fase:** live e chat de live, WebSocket dedicado, DM entre membros, upload nativo de vídeo, plano anual, trial gratuito, papel `Moderator` separado, Vitrine/Ranking, Eventos, Analytics avançado e app mobile nativo.

**Critério de pronto**

1. `User` A cria conta (com e-mail verificado e `ConsentRecord` 18+), informa CPF/CNPJ e celular, conclui checkout em ambiente de teste do AbacatePay e passa a acessar a comunidade como `Member` apenas após processamento do webhook.
2. `User` B, sem `Subscription` ativa nem `ComplimentaryAccess`, é retido no hard paywall e não acessa rotas, APIs ou mídias da comunidade.
3. A publica `Post` (texto + imagens/GIF + link) em um `Topic`; B (ativo) curte o post, envia `Comment` com imagem/GIF e curte comentários; ambos editam/apagam próprios itens e encontram perfis na busca/diretório.
4. Webhooks reais/simulados de pagamento inicial, renovação de ciclo, reembolso (`checkout.refunded` ou `transparent.refunded`) e disputa MED, além dos jobs internos de `GracePeriod` (3 dias) e `Cancellation` (`NEXT_CYCLE`), atualizam o estado da `Subscription` de forma idempotente.
5. `Withdrawal` dentro de 7 dias registra `WithdrawalRequest`, dispara e-mail de confirmação, revoga acesso imediatamente e solicita o estorno via API do AbacatePay; `Suspension` pelo `Admin` bloqueia a conta e encerra a `Subscription`.
6. `Report` chega à fila do `Admin` com alerta por e-mail; exportação JSON gera o arquivo do titular; exclusão LGPD apaga posts, comentários e objetos correspondentes no bucket privado do R2.
7. Nenhuma imagem ou GIF do R2 fica acessível publicamente sem URL assinada ou proxy autenticado.

### Fase 2: Live externa e chat em tempo real

**Escopo**

- **Agenda e sala de `LiveSession`:** apenas **1 live por vez**, gerenciada pelo `Admin` com título, descrição, data/hora e status (`scheduled`, `live`, `ended`), totalmente atrás do paywall.
- **Player desacoplado:** começar por **YouTube Live (Unlisted)** via iframe oficial, assumindo conscientemente que o paywall do YouTube Unlisted depende de boa-fé (o link pode ser copiado manualmente). Manter o componente de player isolado para evoluir para **Cloudflare Stream Live** ou **Mux Live** (signed URLs e restrição de domínio) quando o risco justificar o custo.
- **Replay:** após encerrar, a página da `LiveSession` exibe o link/embed da gravação quando disponível.
- **Chat da live (`LiveChatMessage`):** camada de tempo real persistente (escolher entre servidor dedicado Socket.IO ou serviço gerenciado no início da Fase 2 com base na audiência real), com mensagens persistidas vinculadas à `LiveSession` (consultáveis no replay) e moderação pelo `Admin` (remover mensagem e silenciar membro).
- **Documentação do apresentador:** guia simples de transmissão (OBS para YouTube Live e futuro fluxo RTMPS).

**Fora desta fase:** construir infraestrutura própria de streaming/WebRTC (SFU, LiveKit, Jitsi) e lives simultâneas.

**Critério de pronto**

- `Admin` agenda uma `LiveSession`, alterna seu status para `live` e informa a URL/ID do YouTube Live.
- `Member` abre a sala, assiste ao player e troca `LiveChatMessage` em tempo real; `Admin` consegue moderar mensagens.
- `Visitor` e `User` sem acesso ativo recebem paywall em vez do player e do canal de chat.
- Ao encerrar (`ended`), o histórico do chat permanece legível ao lado do replay.

### Fase 3: Extras incrementais (cada item pode ser um release)

Ordem priorizada após colocar Fases 1 e 2 em produção:

| Prioridade | Item | Escopo resumido | Critério de pronto |
| --- | --- | --- | --- |
| 1 | **Vitrine / Ranking** | Membros publicam projetos, serviços ou portfólios com status (ex.: construindo, no ar) e voto único por `Member` | Lista ranqueada, voto único por usuário e página dedicada do item |
| 2 | **Notificações** | Sino in-app com não lidas e e-mail transacional configurável (menções, respostas, live começando, avisos de cobrança) | Usuário acompanha não lidas no app e recebe alertas por e-mail sem duplicidade |
| 3 | **Moderação avançada** | Papel `Moderator` separado de `Admin` e trilha de auditoria das remoções e suspensões | `Moderator` trata fila de `Report`s sem acesso a configurações financeiras |
| 4 | **Eventos** | Agenda complementar às lives (AMAs, encontros presenciais ou online) com RSVP | Evento listado no calendário da comunidade com confirmação salva |
| 5 | **Analytics interno** | Painel interno gerado do próprio Postgres: membros ativos, churn, `Withdrawal`s, posts e participação em lives | Métricas reais calculadas direto do banco, sem dependência de ferramenta externa |
| 6 | **Expansão de billing** | Pix Automático e cartão recorrente na AbacatePay, plano anual, cupons e segundo adaptador de `PaymentGateway` (Asaas ou Mercado Pago) | Novo meio recorrente ou adaptador passa na mesma suíte de contrato do gateway sem alterar o paywall |

---

## 3. Arquitetura, stack e integrações

### 3.1 Stack consolidada (todas permissivas confirmadas)

Licenças conferidas na API do GitHub em 20/11/2026:

| Camada | Escolha | Observação arquitetural | Fonte / licença |
| --- | --- | --- | --- |
| Frontend e UI | **Next.js (App Router)** + TypeScript + Tailwind CSS + **shadcn/ui** | App full-stack único nas Fases 0 e 1; visual e copy configuráveis via `club.config.ts` | [vercel/next.js](https://github.com/vercel/next.js) (MIT) |
| Backend e validação | **Route Handlers / Server Actions** + **Zod** | Validação estrita em bordas (inputs, env vars e payloads de webhook) | Docs Next.js / Zod (MIT) |
| Banco e ORM | **PostgreSQL (Neon `aws-sa-east-1`)** + **Drizzle ORM** | Região São Paulo fixada na criação do projeto ([ADR-0007](./adr/0007-managed-infra-with-brazil-postgres.md)) | [drizzle-orm](https://github.com/drizzle-team/drizzle-orm) (Apache 2.0) |
| Autenticação | **Better Auth** + adapter Drizzle | Google OAuth + e-mail/senha, sessão no banco, verificação de e-mail obrigatória | [better-auth](https://github.com/better-auth/better-auth) (MIT) |
| Storage de mídia | **Cloudflare R2** (bucket privado) | Avatares, imagens e GIFs de `Post` e `Comment` via URLs assinadas ou proxy autenticado | [Cloudflare R2](https://developers.cloudflare.com/r2/) |
| Pagamentos | Interface `PaymentGateway` -> **AbacatePay** (v1) | Desacoplado para suportar **Asaas** ou **Mercado Pago** como futuros adaptadores ([ADR-0003](./adr/0003-decoupled-payment-gateway-abacatepay.md)) | Ver seção 3.2 |
| E-mail transacional | **Resend** | Verificação de e-mail, recibos, protocolo de `WithdrawalRequest`, alertas de `GracePeriod` e `Report` | [resend-node](https://github.com/resend/resend-node) (MIT) |
| Observabilidade | **Sentry** + logs estruturados | Monitoramento de erros de app e webhooks; licença do SDK não confirmada automaticamente (`NOASSERTION` em 20/11/2026) | [docs.sentry.io](https://docs.sentry.io/) |
| Tempo real (Fase 2) | **Socket.IO** em processo dedicado (Fly.io/Railway) ou serviço gerenciado | Decisão adiada para o início da Fase 2 ([ADR-0004](./adr/0004-defer-websocket-to-phase-2.md)) | [socket.io](https://github.com/socketio/socket.io) (MIT) |
| Live externa (Fase 2) | **YouTube Live (Unlisted)** -> evolução para **Cloudflare Stream Live** ou **Mux Live** | Player isolado em componente dedicado | Ver seção 3.3 |

### 3.2 Regras práticas do AbacatePay e panorama de gateways no Brasil

#### Pontos críticos verificados na API v2 do AbacatePay (05/12/2026)

- **Chaves de API e ambientes:** a base URL é única (`https://api.abacatepay.com/v2`) e o ambiente é definido pela chave (`abc_dev_...` para Modo Teste e `abc_prod_...` para produção). Chaves v1 não funcionam na v2 (`401 API key version mismatch`) e permissões não podem ser editadas após a criação da chave.
- **Pix avulso no MVP ([ADR-0008](./adr/0008-monthly-one-time-pix-in-mvp.md)):** `POST /v2/customers/create` cadastra ou atualiza o cliente (`email`, `name`, `taxId`, `cellphone`), `POST /v2/products/create` registra o catálogo e a cobrança mensal ocorre via `POST /v2/checkouts/create` (checkout hospedado com `methods: ["PIX"]`) ou `POST /v2/transparents/create` (`method: "PIX"`, retornando `brCode` e `brCodeBase64`). No Modo Teste, a confirmação pode ser simulada pelo botão **Simular Pagamento** (checkout) ou por `POST /v2/transparents/simulate-payment`.
- **Reembolso via API (`Withdrawal` de 7 dias):** disponível para cobranças avulsas em Pix via `POST /v2/checkouts/refund` ou `POST /v2/transparents/refund` (permissão `REFUND:CREATE`), sempre no valor total, debitado do saldo disponível e sem devolução da taxa da venda.
- **Por que não usar Portal do Cliente nem Assinaturas recorrentes no MVP:** o Pix Automático exige liberação conta a conta em `ajuda@abacatepay.com` (inclusive no Modo Teste), não possui `retryPolicy` automática e exige endereço no checkout; além disso, o Portal do Cliente executa reembolsos automaticamente sem aprovação do lojista para qualquer pagamento Pix ou cartão daquele checkout.
- **Verificação da conta para produção:** exige CNPJ válido (MEI e ME aceitos), site no ar (com e-mail, WhatsApp, Termos de Uso, Política de Privacidade e CNPJ no rodapé), dados do sócio administrador e endereço da empresa; prazo informado de até 3 dias úteis.
- **Webhooks:** validar obrigatoriamente o `webhookSecret` recebido na URL (prova de origem) e a assinatura `X-Webhook-Signature` (HMAC-SHA256 para integridade do corpo), garantindo idempotência pelo ID do evento. Webhooks do Modo Teste ficam isolados dos de produção.

#### Comparativo de gateways para futuros adaptadores (consulta 20/11/2026, sem taxas copiadas)

| Provedor | Assinatura recorrente | Cartão | Pix recorrente / Pix Automático | Observação para futuros adaptadores |
| --- | --- | --- | --- | --- |
| **AbacatePay (escolhido v1)** | Sim (`MONTHLY`, etc.) | Sim (sujeito à liberação da conta) | **Pix Automático** documentado (sujeito à liberação da conta) | Requer Portal do Cliente para `NEXT_CYCLE` e Dashboard/Portal para estorno de assinatura |
| **Asaas (principal candidato v2)** | Sim (`POST /v3/subscriptions`) | Sim | **Pix Automático** documentado (`SUBSCRIPTION`, produção 29/10/2026) + Pix simples | Forte candidato a segundo adaptador pela maturidade em assinaturas e ecossistema fiscal (NFS-e) |
| **Mercado Pago** | Sim (`preapproval`) | Sim | Pix listado; **Pix Automático via API de Assinaturas não confirmado** na doc consultada | Validar suporte real de Pix Automático via API antes de implementar adaptador |
| **Stripe Billing** | Sim | Sim | **Pix Automático** documentado (aviso pré-débito 3 dias) | Útil para forks internacionais do repo MIT; no Brasil checar requisitos de entidade, IOF e LGPD |
| **Pagar.me** | Sim | Sim | Não documentado para recorrência | Focado em cartão/boleto recorrente |

### 3.3 Provedores de live externa (Fase 2)

| Opção | Ingestão | Embed / player | Tradeoff principal |
| --- | --- | --- | --- |
| **YouTube Live (escolhido v1)** | OBS para YouTube | `https://www.youtube.com/embed/VIDEO_ID` (modo Unlisted) | Custo zero de vídeo; link pode vazar por compartilhamento manual (paywall "honesto") |
| **Cloudflare Stream Live** | RTMPS / SRT | Iframe Stream Player + HLS/DASH | Signed URLs, restrição de origens, gravação automática; doc de 20/11/2026 citava US$ 5 / 1.000 min gravados e US$ 1 / 1.000 min entregues (confirmar tabela vigente antes de contratar) |
| **Mux Live** | RTMP / RTMPS / SRT | `https://player.mux.com/{PLAYBACK_ID}` ou HLS | API madura de live e gravação; preço não coletado neste documento |

---

## 4. Conformidade legal e checklist pré-produção

**Isto não é parecer jurídico.** Antes de habilitar cobrança em produção, revisar os itens abaixo com advogado e contador.

### 4.1 Mapa regulatório aplicável ao Clubinhu

- **Licenças open source:** todas as dependências centrais escolhidas são permissivas (MIT / Apache 2.0). Evitar incorporar dependências GPL ou AGPL no núcleo do projeto MIT; ao adicionar bibliotecas novas, conferir `LICENSE`.
- **LGPD (Lei nº 13.709/2018) e ANPD:**
  - Bases legais por finalidade (art. 7º): execução de contrato para cadastro/assinatura; consentimento específico para comunicações opcionais.
  - Direitos do titular (arts. 18 e 19): atendidos no produto por exportação JSON e exclusão definitiva de conta ([ADR-0006](./adr/0006-lgpd-account-deletion-removes-member-content.md)).
  - Menores (art. 14): mitigado pela restrição estrita a **maiores de 18 anos** registrada em `ConsentRecord`.
  - Encarregado / DPO (art. 41): não presumir dispensa sem conferir regulamento vigente da ANPD; publicar canal de contato no site.
  - Registro das operações (art. 37) e privacy by design (arts. 46 e 49): manter inventário de dados atualizado desde a Fase 0.
  - Transferência internacional (art. 33): declarar Vercel, Cloudflare R2, Resend e Sentry na Política de Privacidade e revisar respectivos DPAs ([ADR-0007](./adr/0007-managed-infra-with-brazil-postgres.md)).
  - Incidentes de segurança (art. 48 e Resolução CD/ANPD nº 15/2024): prazo de **3 dias úteis** para comunicação à ANPD e aos titulares em incidentes de risco/dano relevante (com complementação em até 20 dias úteis, conforme orientação da ANPD); manter runbook interno.
- **CDC (Lei nº 8.078/1990) e Decreto nº 7.962/2013 (comércio eletrônico):**
  - Exibir em destaque nome empresarial, CPF/CNPJ, endereço físico e eletrônico, preço total, condições de renovação e canal de cancelamento.
  - Sumário do contrato antes de fechar, confirmação imediata por e-mail e resposta a demandas em até **5 dias** (Decreto 7.962, art. 4º).
  - Direito de arrependimento em **7 dias corridos** (CDC art. 49 e Decreto 7.962 art. 5º): exercido pelo fluxo de `WithdrawalRequest` com confirmação imediata e estorno integral.
- **Marco Civil da Internet (Lei nº 12.965/2014):**
  - Guarda de registros de acesso a aplicações (`AccessLog`) sob sigilo e ambiente seguro por **6 meses** (art. 15); entrega a terceiros somente com ordem judicial (art. 15, §3º). *(O prazo de 1 ano do art. 13 refere-se a provedores de conexão, não a aplicações.)*
  - Conteúdo de terceiros: regra geral de remoção mediante ordem judicial específica (art. 19), com **exceção obrigatória do art. 21** (nudez ou atos sexuais de caráter privado sem autorização exigem retirada diligente após simples notificação, motivo pelo qual `Report` entra já na Fase 1).
- **Direito de imagem (Código Civil, art. 20):** incluir nos Termos obrigação de o autor ter autorização de terceiros retratados em imagens/GIFs publicados na comunidade.
- **Emissão de NFS-e:** confirmar com contador o enquadramento fiscal (MEI, Simples etc.), obrigatoriedade de endereço do tomador no município, alíquota/código de serviço e fluxo de emissão no [Portal Nacional NFS-e](https://www.gov.br/nfse/pt-br) ou automação por ciclo cobrado.

### 4.2 Checklist bloqueante antes da primeira cobrança real

1. Conta de produção do AbacatePay verificada e aprovada (CNPJ, site no ar com e-mail, WhatsApp, Termos, Privacidade e CNPJ no rodapé), chave `abc_prod_...` da API v2 com permissões mínimas configurada e webhooks de produção cadastrados.
2. Termos de Uso, Política de Privacidade (com transferência internacional e DPO/contato) e fluxo de `Withdrawal` de 7 dias revisados por advogado.
3. Regra de emissão de NFS-e (e eventual exigência de campo de endereço no checkout) confirmada com contador.
4. Domínio de e-mail configurado no Resend com SPF, DKIM e DMARC válidos.
5. Testes ponta a ponta de webhooks, `GracePeriod`, `Cancellation`, `Withdrawal`, `Suspension` e exclusão LGPD executados em staging.

---

## 5. Fontes

**Consultas de 20/11/2026**

- Produto de referência e projetos open source: [biip.club](https://biip.club/), [Termos do biip club](https://biip.club/termos), [Roost (MIT)](https://github.com/msrbuilds/roost), [Ghost (MIT)](https://github.com/TryGhost/Ghost), [Flarum (MIT)](https://github.com/flarum/flarum), [Gatewaze (Apache 2.0)](https://github.com/gatewaze/gatewaze), [Discourse LICENSE (GPL-2.0)](https://github.com/discourse/discourse/blob/main/LICENSE.txt), [Forem LICENSE (AGPL-3.0)](https://github.com/forem/forem/blob/main/LICENSE.md), [HumHub LICENSE](https://github.com/humhub/humhub/blob/master/LICENSE).
- Stack: [Next.js](https://nextjs.org/docs), [Drizzle ORM](https://github.com/drizzle-team/drizzle-orm), [Better Auth](https://better-auth.com/docs/installation), [Better Auth Drizzle](https://better-auth.com/docs/adapters/drizzle), [Socket.IO](https://socket.io/docs/v4/), [Cloudflare R2](https://developers.cloudflare.com/r2/), [Resend](https://resend.com/docs), [Sentry](https://docs.sentry.io/), [Vercel](https://vercel.com/docs), [Fly.io](https://fly.io/docs/), [Railway](https://docs.railway.com), [Neon](https://neon.tech/docs).
- Pagamentos: [AbacatePay Assinaturas](https://docs.abacatepay.com/pages/cobrar/assinaturas), [AbacatePay Criar Checkout](https://docs.abacatepay.com/pages/subscriptions/create), [AbacatePay Pix Automático](https://docs.abacatepay.com/pages/cobrar/pix-automatico), [Asaas Assinaturas](https://docs.asaas.com/docs/assinaturas-recorrência), [Asaas Pix Automático](https://docs.asaas.com/docs/pix-automatico-implementacao), [Stripe Pix Automático](https://docs.stripe.com/payments/pix/pix-automatico), [Mercado Pago Assinaturas](https://www.mercadopago.com.br/developers/pt/docs/subscriptions/overview), [Pagar.me Assinaturas](https://docs.pagar.me/docs/checkout_pagarme_skill_subscription).
- Live externa: [YouTube Player Parameters](https://developers.google.com/youtube/player_parameters), [YouTube Embed Help](https://support.google.com/youtube/answer/171780), [Mux Live](https://www.mux.com/docs/guides/start-live-streaming), [Cloudflare Stream Live](https://developers.cloudflare.com/stream/stream-live/).
- Leis e reguladores: [LGPD (Lei nº 13.709/2018)](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), [ANPD](https://www.gov.br/anpd/pt-br), [ANPD CIS / Resolução nº 15/2024](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis), [ANPD Transferência Internacional](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados), [CDC (Lei nº 8.078/1990)](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm), [Decreto nº 7.962/2013](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm), [Marco Civil (Lei nº 12.965/2014)](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm), [Código Civil, art. 20](https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm), [Portal NFS-e](https://www.gov.br/nfse/pt-br).

**Consultas complementares de 05/12/2026**

- AbacatePay documentação oficial (`docs.abacatepay.com`): [Sobre](https://docs.abacatepay.com/pages/comecar/sobre), [Verificação da conta](https://docs.abacatepay.com/pages/comecar/conta-e-verificacao), [Modo Teste](https://docs.abacatepay.com/pages/comecar/modo-teste), [Ir para produção](https://docs.abacatepay.com/pages/comecar/producao), [Chaves de API e permissões](https://docs.abacatepay.com/pages/comecar/chaves-de-api), [Receber por Pix](https://docs.abacatepay.com/pages/pagamentos/pix), [Assinaturas](https://docs.abacatepay.com/pages/cobrar/assinaturas), [Pix Automático](https://docs.abacatepay.com/pages/cobrar/pix-automatico), [Portal do cliente](https://docs.abacatepay.com/pages/vender/portal-do-cliente) e [Reembolso e estorno](https://docs.abacatepay.com/pages/vender/reembolsos).
