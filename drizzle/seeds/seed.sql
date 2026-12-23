-- Seed idempotente dos 6 Topics iniciais do Clubinhu.
-- Alinhado a INITIAL_TOPICS em src/db/constants.ts.
-- Sem credenciais, usuarios ou dados pessoais fixos em codigo.

INSERT OR IGNORE INTO `topics` (`id`, `slug`, `name`, `description`, `sort_order`, `archived_at`, `created_at`, `updated_at`)
VALUES
  (
    '00000000-0000-4000-8000-000000000001',
    'geral',
    'Geral',
    'Conversas abertas, dúvidas e apresentações da comunidade.',
    0,
    NULL,
    CAST(unixepoch('subsec') * 1000 AS INTEGER),
    CAST(unixepoch('subsec') * 1000 AS INTEGER)
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'estrategia',
    'Estratégia e Crescimento',
    'Planejamento, posicionamento, métricas e distribuição de conteúdo.',
    1,
    NULL,
    CAST(unixepoch('subsec') * 1000 AS INTEGER),
    CAST(unixepoch('subsec') * 1000 AS INTEGER)
  ),
  (
    '00000000-0000-4000-8000-000000000003',
    'conteudo',
    'Criação de Conteúdo',
    'Roteiros, formatos, tendências e referências criativas.',
    2,
    NULL,
    CAST(unixepoch('subsec') * 1000 AS INTEGER),
    CAST(unixepoch('subsec') * 1000 AS INTEGER)
  ),
  (
    '00000000-0000-4000-8000-000000000004',
    'ferramentas',
    'Ferramentas e IA',
    'Fluxos de trabalho, automações e ferramentas para ganhar tempo.',
    3,
    NULL,
    CAST(unixepoch('subsec') * 1000 AS INTEGER),
    CAST(unixepoch('subsec') * 1000 AS INTEGER)
  ),
  (
    '00000000-0000-4000-8000-000000000005',
    'bastidores',
    'Bastidores e Cases',
    'Aprendizados reais de campanhas, clientes e projetos.',
    4,
    NULL,
    CAST(unixepoch('subsec') * 1000 AS INTEGER),
    CAST(unixepoch('subsec') * 1000 AS INTEGER)
  ),
  (
    '00000000-0000-4000-8000-000000000006',
    'oportunidades',
    'Oportunidades e Parcerias',
    'Vagas, freelas, indicações e colaborações entre membros.',
    5,
    NULL,
    CAST(unixepoch('subsec') * 1000 AS INTEGER),
    CAST(unixepoch('subsec') * 1000 AS INTEGER)
  );
