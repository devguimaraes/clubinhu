---
status: accepted
---
# Build from scratch instead of forking Roost

O Clubinhu será desenvolvido do zero em Next.js, PostgreSQL, Drizzle e Better Auth, usando o Roost (MIT) apenas como referência funcional. Embora o Roost cubra parte do escopo, é um repositório recente (03/2026) acoplado a Stripe e Supabase, o que forçaria reescrever a camada mais crítica do MVP (assinaturas recorrentes no Brasil com Pix Automático e paywall) enquanto se carrega dívida de um codebase externo.

## Considered Options

- **Fork do Roost (MIT)**: reduziria trabalho inicial de CRUD, mas acopla o projeto a Stripe, Supabase e a um projeto ainda imaturo.
- **Construção do zero com stack permissiva**: exige implementar feed e perfis desde o início, mas garante controle total do modelo de domínio, billing brasileiro e conformidade legal (LGPD, CDC e Marco Civil).
