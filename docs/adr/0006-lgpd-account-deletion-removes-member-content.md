---
status: accepted
---
# Remove member posts and media on LGPD account deletion

Quando um `User` solicita a exclusão definitiva da conta (LGPD art. 18), o Clubinhu remove seus dados pessoais de perfil, apaga seus `Post`s, seus `Comment`s e todos os arquivos de imagem ou GIF associados no bucket privado do R2, preservando apenas registros fiscais, transacionais e `AccessLog`s sob obrigação legal de retenção.

## Considered Options

- **Anonimizar apenas o autor mantendo posts e imagens**: comum em fóruns técnicos, mas arriscado no nicho de social media e influencers, onde publicações frequentemente contêm rostos, marcas pessoais e prints de contas próprias.
- **Remoção de posts, mídia no R2 e dados pessoais com retenção legal mínima**: aceita eventuais lacunas em conversas antigas em troca de menor exposição jurídica com dados pessoais residuais em mídia.

## Consequences

- O serviço de exclusão de conta deve orquestrar limpeza assíncrona ou transacional de objetos no Cloudflare R2, com tratamento de falha para evitar arquivos órfãos.
- `AccessLog`s (6 meses, Marco Civil) e comprovantes de pagamento/NFS-e são mantidos desacoplados do perfil excluído até o fim do respectivo prazo legal.
