# Runbook de Operações e Deploy (Cloudflare)

Guia operacional do ambiente de produção do **Clubinhu** na Cloudflare, cobrindo recursos provisionados, secrets, CORS do R2, migrations do D1, bootstrap de `Admin` e CI/CD.

---

## 1. Recursos provisionados na Cloudflare

| Recurso | Nome / Identificador | Finalidade |
| --- | --- | --- |
| Worker | `clubinhu` (`https://clubinhu.devgmrs.workers.dev`) | Aplicação Next.js (OpenNext) + handler `scheduled` |
| D1 Database | `clubinhu-db` (`8b04a8c6-55f5-4e2c-9110-5433c5b1c5d2`) | Banco SQLite principal + tabela virtual FTS5 `posts_fts` |
| R2 Bucket | `clubinhu-media` (privado, `r2.dev` desativado) | Avatares, imagens e GIFs enviados pelos membros |
| Cron Trigger | `0 3 * * *` (diário às 03:00 UTC) | Expurgo de `access_logs` (> 6 meses) e de sessões e links vencidos, limpeza de `media_assets` órfãos/pendentes no R2 e expurgo de `rate_limits` vencidos |

Configuração declarativa centralizada em [wrangler.jsonc](../wrangler.jsonc), incluindo `preview_urls: false`, `keep_names: false` e observabilidade habilitada (logs 100%, traces 1%).

---

## 2. Variáveis e secrets do Worker

Variáveis públicas ficam em `wrangler.jsonc` (`vars`):
- `ACCESS_MODE`: `"invite_only"` (beta fechado) ou `"open"` (cadastro aberto futuro)
- `BETTER_AUTH_URL`: URL canônica da aplicação (atualmente `https://clubinhu.devgmrs.workers.dev`)
- `CONTACT_EMAIL` (opcional): e-mail público do Grupinho. Com ele, o link "Falar com a gente" aparece no rodapé, nos convites vencidos e na tela de conta suspensa. Qualquer visitante vê esse endereço, então não use um e-mail pessoal

Secrets cadastrados via `pnpm exec wrangler secret put <NOME>` (nunca versionados no Git):

| Secret | Serviço | Obrigatório | Observação |
| --- | --- | --- | --- |
| `BETTER_AUTH_SECRET` | Better Auth | Sim | Mínimo 32 bytes CSPRNG (`openssl rand -base64 32`) |
| `RESEND_API_KEY` | Resend | Sim (prod) | Chave com permissão *Sending access* |
| `EMAIL_FROM` | Resend | Sim (prod) | Ex.: `O Grupinho <oi@seudominio.com.br>`, de um domínio verificado no Resend. Veja abaixo o limite do remetente de teste |
| `ADMIN_ALERT_EMAIL` | Resend | Sim (prod) | Destinatário dos alertas de novas denúncias |
| `R2_ACCOUNT_ID` | Cloudflare R2 | Sim (uploads) | ID da conta Cloudflare |
| `R2_BUCKET_NAME` | Cloudflare R2 | Sim (uploads) | `clubinhu-media` |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 | Sim (uploads) | API Token S3 restrito ao bucket `clubinhu-media` |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 | Sim (uploads) | Chave secreta do API Token S3 |
| `GOOGLE_CLIENT_ID` | Google OAuth | Opcional | Ativa botão "Continuar com Google" automaticamente |
| `GOOGLE_CLIENT_SECRET` | Google OAuth | Opcional | Deve ser fornecido junto com `GOOGLE_CLIENT_ID` |
| `GIPHY_API_KEY` | GIPHY | Opcional | Usado apenas no proxy server-side `/api/gifs/search` |

### Remetente de teste do Resend
Com `EMAIL_FROM` em `@resend.dev`, o Resend só entrega no endereço do dono da conta. Para as outras pessoas, nada chega: confirmação de cadastro, senha nova, convite da lista de espera e lembrete de live.

Enquanto for assim:
- Com o login do Google configurado, o cadastro por e-mail e "Esqueci a senha" ficam escondidos e a entrada é só pelo Google.
- Em `/lives`, no lugar do botão de lembrete aparece "Quando a sala abrir, ela aparece aqui e nos avisos.".
- Em `/admin/lista`, convide a pessoa e use **Copiar link** para mandar o convite você mesmo.

Quando houver um domínio próprio, verifique-o no Resend e troque `EMAIL_FROM`. O cadastro por e-mail e o lembrete de live voltam sozinhos, sem mudar código.

### Callback do Google OAuth
No Google Cloud Console (**Clients** -> **Web application**):
- **Authorized JavaScript origins:** `https://clubinhu.devgmrs.workers.dev`
- **Authorized redirect URIs:** `https://clubinhu.devgmrs.workers.dev/api/auth/callback/google`

*(Ao migrar para domínio próprio, atualize `BETTER_AUTH_URL`, os URIs no Google Cloud Console, a política de CORS do R2 e o domínio verificado no Resend.)*

---

## 3. Política de CORS do bucket R2 (`clubinhu-media`)

Para permitir upload direto do navegador via URL assinada (`PUT`), o bucket privado deve manter a política CORS em **Settings -> CORS Policy**:

```json
[
  {
    "AllowedOrigins": [
      "https://clubinhu.devgmrs.workers.dev",
      "http://127.0.0.1:8787"
    ],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["content-type", "content-length"],
    "MaxAgeSeconds": 3600
  }
]
```

---

## 4. Banco de dados (D1): migrations e seed

### Gerar nova migration após editar `src/db/schema/`
```bash
pnpm db:generate --name=descricao_curta
```

### Aplicar migrations
```bash
# Local (Wrangler / Miniflare)
pnpm db:migrate:local
```

Em produção **não precisa rodar nada**: o deploy da `main` aplica as migrations pendentes antes de publicar a versão nova. Se uma falhar, o deploy para e a versão que está no ar continua.

Por alguns segundos, a versão antiga roda com o banco novo. Por isso, migration só **acrescenta** (tabela, coluna, índice). Para apagar ou renomear algo:

1. Publique uma versão que não usa mais a tabela ou coluna.
2. Em outra release, crie a migration que apaga. É o padrão *expand and contract*.

### Voltar o banco no tempo
O resumo de cada deploy no GitHub Actions traz o ponto de retorno de antes das migrations. O D1 guarda 7 dias no plano gratuito e 30 no pago. Restaurar **apaga o que os membros fizeram depois daquele ponto**, então prefira corrigir com uma migration nova:

```bash
pnpm exec wrangler d1 time-travel restore clubinhu-db --bookmark=PONTO_DE_RETORNO
```

### Seed inicial idempotente (6 `Topic`s)
O arquivo [drizzle/seeds/seed.sql](../drizzle/seeds/seed.sql) fica propositalmente fora da raiz `drizzle/` para não ser confundido com migration pelo Wrangler:
```bash
pnpm db:seed:local
pnpm db:seed:remote
```

---

## 5. Bootstrap de convite e promoção de `Admin`

O utilitário [scripts/bootstrap-admin.mjs](../scripts/bootstrap-admin.mjs) opera sobre o D1 local por padrão e exige `--remote` explícito para produção:

```bash
# Gerar convite inicial de uso único (7 dias) em produção
pnpm admin:invite -- --remote --note "Admin inicial"

# Promover usuário já cadastrado para Admin em produção
pnpm admin:promote -- --email seu@email.com --remote
```

*(A flag `--verify-email` é bloqueada em `--remote` por segurança e existe apenas para testes em `--local` sem provedor de e-mail.)*

---

## 6. CI/CD (GitHub Actions)

O workflow [.github/workflows/deploy.yml](../.github/workflows/deploy.yml) segue o modelo GitFlow:
- **PRs para `develop` ou `main` e push na `develop`:** executa `typecheck`, `lint`, `test`, migrations em um banco descartável e `build:cf`.
- **Push na `main` (ou `workflow_dispatch` na `main`):** executa todos os checks e, se todos passarem, registra o ponto de retorno do banco, aplica as migrations pendentes e publica com `pnpm exec wrangler deploy`. Rodar o workflow à mão em outra branch só executa os checks.

Secrets necessários no repositório GitHub (**Settings -> Secrets and variables -> Actions**):
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN` (template *Edit Cloudflare Workers* restrito à conta, mais a permissão **Account > D1 > Edit**, usada nas migrations)

---

## 7. Controles de segurança em produção

- **CSP dinâmico com nonce:** gerado por request em [src/proxy.ts](../src/proxy.ts) (`script-src 'self' 'nonce-...' 'strict-dynamic'`), propagado ao `ThemeProvider` e aplicado também em redirects `307`.
- **Headers de segurança:** `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
- **Rate limiting distribuído:** tabela `rate_limits` no D1 com upsert atômico e limpa diariamente pelo Cron Trigger. Login, cadastro e reenvio de confirmação contam por IP (só o hash fica guardado); os valores estão em `rateLimit`, em [src/lib/auth.ts](../src/lib/auth.ts). Upload, post, edição, comentário, denúncia e convite estão em `USAGE_LIMITS`, em [src/lib/rate-limit.ts](../src/lib/rate-limit.ts).
- **Tokens do Google:** cifrados no D1 (`encryptOAuthTokens`). Quem entrou antes disso passa a ter o token cifrado no próximo login.
- **Autorização direta no D1:** guards `requireUser`, `requireMember` e `requireAdmin` consultam papel e `Suspension` direto no D1 (imunes ao `cookieCache`).
- **Auditoria e LGPD:** `access_logs` append-only mantidos por 6 meses (184 dias) antes do expurgo automático; exclusão de conta remove conteúdo e agenda exclusão dos objetos no R2 via outbox.

## 8. Lives

1. No YouTube, crie a transmissão como **não listada** e com incorporação permitida.
2. Em `/admin/lives`, marque a live com título, convidado, data e link do vídeo.
3. Na hora, use **Abrir sala**. Quem pediu lembrete recebe um e-mail pelo Resend. Se algum envio falhar, o painel mostra quantos, e **Mandar lembretes** tenta de novo só para quem faltou.
4. Use **Encerrar** ao terminar. A gravação e a conversa ficam em `/lives`.

O vídeo não listado abre para qualquer pessoa que tenha o link do YouTube. A restrição a membros vale para a sala e para o chat.

## 9. Consumo no plano gratuito da Cloudflare

| Recurso | Limite gratuito | O que acontece ao passar |
|---|---|---|
| Chamadas ao Worker | 100 mil por dia | O site inteiro para até 00:00 UTC (21h em Brasília) |
| CPU por chamada | 10 ms, com alguma tolerância | Erro 1102 naquela página |
| Leituras no D1 | 5 milhões de linhas por dia | As consultas falham até 00:00 UTC |
| Armazenamento no R2 | 10 GB por mês | **Cobra** o excedente |

Regras que seguram o consumo:

- Use `@/components/link`, nunca `next/link`: o prefetch transformava uma visita ao feed em mais de 30 chamadas. O lint barra.
- Leituras periódicas só com a aba visível: avisos e posts novos a cada 60 s, sala da live a cada 8 s.
- Consulta nova no feed, nos avisos ou no layout: confira o plano com `EXPLAIN QUERY PLAN`. `SCAN` em `posts`, `likes` ou `comments` cresce com o clube.

Acompanhe em **Workers & Pages > clubinhu > Metrics** (chamadas, tempo de CPU e erros) e em **D1 > clubinhu-db > Metrics** (linhas lidas).
