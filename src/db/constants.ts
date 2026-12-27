export const USER_ROLES = ["member", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PROFILE_NICHES = [
  "social_media",
  "creator",
  "agencia",
  "estrategista",
  "audiovisual",
  "outro",
] as const;
export type ProfileNiche = (typeof PROFILE_NICHES)[number];

export const PROFILE_NICHE_LABELS: Record<ProfileNiche, string> = {
  social_media: "Social Media",
  creator: "Creator",
  agencia: "Agência",
  estrategista: "Estrategista de Conteúdo",
  audiovisual: "Audiovisual e Design",
  outro: "Outro",
};

/**
 * Mercado que o Member atende ou de que o Post trata. Comecamos com poucos:
 * acrescentar um aqui basta, sem migration.
 */
export const SEGMENTS = [
  "saude",
  "beleza",
  "gastronomia",
  "moda",
  "varejo",
  "educacao",
  "imoveis",
  "tecnologia",
] as const;
export type Segment = (typeof SEGMENTS)[number];

export const SEGMENT_LABELS: Record<Segment, string> = {
  saude: "Saúde",
  beleza: "Beleza",
  gastronomia: "Gastronomia",
  moda: "Moda",
  varejo: "Varejo",
  educacao: "Educação",
  imoveis: "Imóveis",
  tecnologia: "Tecnologia",
};

/** Le um segmento vindo do endereco; valor desconhecido vira `undefined`. */
export function parseSegment(value: string | undefined): Segment | undefined {
  return SEGMENTS.find((segment) => segment === value);
}

export interface InitialTopicDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export const INITIAL_TOPICS: readonly InitialTopicDefinition[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    slug: "geral",
    name: "Geral",
    description: "Conversas abertas, dúvidas e apresentações da comunidade.",
    sortOrder: 0,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    slug: "estrategia",
    name: "Estratégia e Crescimento",
    description:
      "Planejamento, posicionamento, métricas e distribuição de conteúdo.",
    sortOrder: 1,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    slug: "conteudo",
    name: "Criação de Conteúdo",
    description: "Roteiros, formatos, tendências e referências criativas.",
    sortOrder: 2,
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    slug: "ferramentas",
    name: "Ferramentas e IA",
    description:
      "Fluxos de trabalho, automações e ferramentas para ganhar tempo.",
    sortOrder: 3,
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    slug: "bastidores",
    name: "Bastidores e Cases",
    description: "Aprendizados reais de campanhas, clientes e projetos.",
    sortOrder: 4,
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    slug: "oportunidades",
    name: "Oportunidades e Parcerias",
    description: "Vagas, freelas, indicações e colaborações entre membros.",
    sortOrder: 5,
  },
] as const;

/** Topico dos projetos da Vitrine. Se for arquivado, vale o primeiro ativo. */
export const PROJECT_TOPIC_SLUG = "bastidores";
export const PROJECT_TITLE_MAX = 100;

export const LIKE_TARGET_TYPES = ["post", "comment"] as const;
export type LikeTargetType = (typeof LIKE_TARGET_TYPES)[number];

export const LIVE_STATUSES = ["scheduled", "live", "ended"] as const;
export type LiveStatus = (typeof LIVE_STATUSES)[number];

export const MEDIA_PURPOSES = ["avatar", "post", "comment"] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];

export const MEDIA_SOURCES = ["r2", "giphy"] as const;
export type MediaSource = (typeof MEDIA_SOURCES)[number];

export const MEDIA_STATUSES = [
  "pending",
  "attached",
  "pending_delete",
] as const;
export type MediaStatus = (typeof MEDIA_STATUSES)[number];

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MEDIA_MIME_EXTENSION_MAP: Record<AllowedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MB = 1024 * 1024;

export interface UploadLimit {
  maxFiles: number;
  maxImageBytes: number;
  maxGifBytes: number;
}

export const UPLOAD_LIMITS: Record<MediaPurpose, UploadLimit> = {
  avatar: {
    maxFiles: 1,
    maxImageBytes: 2 * MB,
    maxGifBytes: 2 * MB,
  },
  post: {
    maxFiles: 4,
    maxImageBytes: 5 * MB,
    maxGifBytes: 8 * MB,
  },
  comment: {
    maxFiles: 1,
    maxImageBytes: 5 * MB,
    maxGifBytes: 8 * MB,
  },
};

export const REPORT_TARGET_TYPES = ["post", "comment"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

/** O que a pessoa digita para excluir a propria conta. */
export const DELETE_ACCOUNT_WORD = "EXCLUIR";

export const MESSAGE_MAX = 2_000;

export const GOAL_MAX = 120;
export const CHECK_IN_MAX = 280;

/** Quem le a meta: so a dupla, ou qualquer Member. */
export const GOAL_VISIBILITIES = ["pair", "club"] as const;
export type GoalVisibility = (typeof GOAL_VISIBILITIES)[number];

export const GOAL_OUTCOMES = ["done", "partial", "missed"] as const;
export type GoalOutcome = (typeof GOAL_OUTCOMES)[number];

export const GOAL_OUTCOME_LABELS: Record<GoalOutcome, string> = {
  done: "Cumprida",
  partial: "Cumprida em parte",
  missed: "Não cumprida",
};

/** So quem recebeu ou acompanha ve: a denuncia leva uma copia do texto. */
export const PRIVATE_REPORT_TYPES = ["message", "goal", "profile"] as const;
export type PrivateReportType = (typeof PRIVATE_REPORT_TYPES)[number];

export const REPORTABLE_TYPES = [
  ...REPORT_TARGET_TYPES,
  ...PRIVATE_REPORT_TYPES,
] as const;
export type ReportableType = (typeof REPORTABLE_TYPES)[number];

export const REPORT_REASON_CATEGORIES = [
  "spam",
  "harassment",
  "inappropriate",
  "image_rights",
  "other",
] as const;
export type ReportReasonCategory = (typeof REPORT_REASON_CATEGORIES)[number];

export const REPORT_STATUSES = [
  "open",
  "resolved_removed",
  "resolved_dismissed",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const ACCESS_LOG_RETENTION_MONTHS = 6;
