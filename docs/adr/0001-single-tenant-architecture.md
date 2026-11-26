---
status: accepted
---
# Single-tenant architecture (one club per instance)

O Clubinhu será construído como aplicação single-tenant, onde cada deploy atende um único clube, mantendo marca, textos e credenciais isolados em configuração. Rejeitamos o modelo multi-tenant SaaS no MVP para evitar complexidade de isolamento por tenant, papéis em dois níveis, subdomínios dinâmicos e split de pagamento antes de validar retenção e operação de um clube real.

## Consequences

- Schemas de banco, autenticação, cobrança e storage não carregam particionamento por clube (`tenant_id`).
- Operar outro clube ou atender um cliente separado significa subir uma nova instância configurada a partir do mesmo repositório MIT.
- Uma eventual migração futura para multi-tenant exigirá refatoração relevante de banco, permissões e integração de pagamentos.
