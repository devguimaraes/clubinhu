## Resumo

<!-- Descreva em poucas linhas o objetivo desta mudança e o contexto (issue relacionada, se houver). -->

Closes #

## Tipo de mudança

- [ ] Nova funcionalidade (`feat`)
- [ ] Correção de bug (`fix`)
- [ ] Refatoração / melhoria interna (`refactor`)
- [ ] Infraestrutura / CI / tooling (`chore` / `ci`)
- [ ] Documentação (`docs`)

## Impacto em banco e segurança

- [ ] Inclui nova migration em `drizzle/` (o deploy da `main` aplica sozinho; ela só acrescenta, não apaga nem renomeia)
- [ ] Altera variáveis de ambiente ou secrets (documentar em `.env.example`, `.dev.vars.example` e `docs/OPERATIONS.md`)
- [ ] Altera auth, permissões, dados de usuário ou contrato de API

## Verificação

- [ ] `pnpm typecheck`
- [ ] `pnpm lint`
- [ ] `pnpm test`
- [ ] `pnpm build:cf`
- [ ] `pnpm test:e2e` (obrigatório para mudanças visuais ou de fluxo de usuário)
- [ ] Revisado em desktop (`1440x900`) e mobile (`390x844`) quando houver mudança de UI
