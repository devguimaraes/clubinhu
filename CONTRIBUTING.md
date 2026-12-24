# Guia de Contribuição e GitFlow

Este documento define o fluxo de branches, o padrão de commits, a rotina de revisão e os critérios de qualidade do **Clubinhu**.

---

## 1. Fluxo de branches (GitFlow)

| Branch | Finalidade | Origem | Destino (merge) | CI / Deploy |
| --- | --- | --- | --- | --- |
| `main` | Produção estável | `develop` ou `hotfix/*` | Nenhum | Roda checks completos e publica automaticamente no Cloudflare Workers |
| `develop` | Integração contínua do desenvolvimento | `main` | `main` (via PR de release) | Roda checks completos (`typecheck`, `lint`, `test`, `build:cf`), sem deploy em produção |
| `feat/<escopo>-<nome>` | Nova funcionalidade | `develop` | `develop` | PR valida todos os checks |
| `fix/<escopo>-<nome>` | Correção de bug em desenvolvimento | `develop` | `develop` | PR valida todos os checks |
| `chore/<nome>` / `docs/<nome>` | Manutenção, CI, tooling ou documentação | `develop` | `develop` | PR valida todos os checks |
| `hotfix/<nome>` | Correção urgente em produção | `main` | `main` e `develop` | PR para `main` (publica) e back-merge para `develop` |

### Fluxo padrão do dia a dia

1. Atualize `develop` e crie sua branch de trabalho:
   ```bash
   git checkout develop
   git pull origin develop
   git checkout -b feat/feed-filtros
   ```
2. Implemente, escreva testes e valide localmente:
   ```bash
   pnpm typecheck && pnpm lint && pnpm test && pnpm build:cf
   ```
   Se houver mudança visual ou de fluxo de interface, rode também `pnpm test:e2e` e confira desktop (`1440x900`) e mobile (`390x844`).
3. Abra um Pull Request para `develop` usando o template do repositório.
4. Para publicar em produção, abra um Pull Request de `develop` para `main`. Ao fazer merge na `main`, o GitHub Actions valida e publica no Cloudflare Workers automaticamente.

### Migrations do D1 em produção
O pipeline de CI não aplica migrations remotas automaticamente para evitar alterações acidentais no banco de produção. Sempre que uma release incluir novos arquivos em `drizzle/`:
1. Revise o SQL gerado em `drizzle/*.sql`.
2. Aplique no D1 remoto com `pnpm db:migrate:remote` antes ou imediatamente junto ao merge na `main`.

---

## 2. Padrão de commits

Seguimos **Conventional Commits** em inglês, com escopo quando aplicável:

```text
<type>(<scope>): <imperative summary>
```

Tipos aceitos: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `perf`, `style`.

Exemplos:
- `feat(community): add pinned posts filter to feed`
- `fix(club): remove nested form in GifPicker and add debounced search`
- `chore(db): add index for active suspensions lookup`
- `docs: add project README, operations runbook and GitFlow guide`

---

## 3. Padrões de código e domínio

- **Idioma:** código (nomes de arquivos, símbolos, tipos e testes) em inglês; interface do usuário, mensagens de erro exibidas na tela e documentação em português (pt-BR).
- **Vocabulário do domínio:** siga rigorosamente [GLOSSARY.md](./GLOSSARY.md) (`Club`, `Visitor`, `User`, `Member`, `Invitation`, `Profile`, `Admin`, `Suspension`, `Topic`, `Post`, `Comment`, `Report`, `AccessLog`). Evite os sinônimos proibidos no glossário.
- **Compatibilidade com Cloudflare Workers:** zero estado mutável ou conexão em escopo de módulo; sempre use factories por requisição (`createDb(env.DB)`, `createAuth(...)`, `getRuntimeContext()`).
- **Tipagem e validação:** `strict: true` e `noUncheckedIndexedAccess: true`. Nunca use `any`, `@ts-ignore` ou `eslint-disable`. Valide com Zod toda entrada externa (formulários, query strings, payloads de API, variáveis de ambiente e respostas de terceiros).
- **Segurança:**
  - Nunca exponha `storageKey`, secrets, tokens ou stack traces em respostas HTTP, props RSC ou logs.
  - Toda rota autenticada valida sessão e ausência de `Suspension` direto no D1 (`requireUser`, `requireMember`, `requireAdmin`).
  - Nunca versione `.env`, `.dev.vars` ou credenciais.

---

## 4. Checklist antes de abrir PR

- [ ] `pnpm typecheck` sem erros
- [ ] `pnpm lint` sem erros nem warnings
- [ ] `pnpm test` passando (com testes novos para comportamento crítico ou regressão para bugs corrigidos)
- [ ] `pnpm build:cf` passando
- [ ] `pnpm test:e2e` passando (quando houver mudança visual, de rota ou de fluxo de usuário)
- [ ] Nenhuma credencial ou arquivo sensível no diff
- [ ] Migrations D1 revisadas e sinalizadas no PR (se houver)
