---
status: superseded
superseded_by: 0009-invite-only-mvp-on-cloudflare.md
---
# Managed serverless infrastructure with Postgres pinned to Brazil

A Fase 0 e a Fase 1 rodarão em infraestrutura gerenciada composta por Next.js na Vercel, PostgreSQL na Neon fixado na região AWS São Paulo (`aws-sa-east-1`), Cloudflare R2 (bucket privado com URLs assinadas), Resend e Sentry. Optamos por serviços gerenciados para reduzir carga operacional de um dev solo, fixando o banco primário no Brasil para latência baixa e localização de dados, pois a região de um projeto Neon não pode ser alterada após a criação.

## Considered Options

- **VPS única no Brasil com tudo auto-hospedado (Next.js, Postgres, MinIO, SMTP)**: simplifica residência de dados em território nacional, mas transfere backups, alta disponibilidade, entregabilidade de e-mail e segurança de servidor para um único desenvolvedor.
- **Stack gerenciada com Postgres em `aws-sa-east-1`**: reduz drasticamente tempo de manutenção e escala bem para o MVP, exigindo apenas documentar transferência internacional de dados (LGPD art. 33) para os demais provedores na Política de Privacidade.

## Consequences

- A criação do projeto Neon na Fase 0 deve selecionar explicitamente `aws-sa-east-1`; corrigir depois exigiria migração via dump/restore.
- A Política de Privacidade e o inventário LGPD (art. 37) devem listar Vercel, Cloudflare R2, Resend e Sentry como operadores com transferência internacional e respectivos DPAs.
