import {
  BriefcaseBusiness,
  Clapperboard,
  ClipboardList,
  Hash,
  type LucideIcon,
  type LucideProps,
  MessagesSquare,
  TrendingUp,
  Wrench,
} from "lucide-react";

/** Topicos criados pelo Admin sem icone proprio usam `Hash`. */
const TOPIC_ICONS: Record<string, LucideIcon> = {
  geral: MessagesSquare,
  estrategia: TrendingUp,
  conteudo: Clapperboard,
  ferramentas: Wrench,
  bastidores: ClipboardList,
  oportunidades: BriefcaseBusiness,
};

const TINTS = [
  "bg-brand-sky",
  "bg-brand-yellow",
  "bg-brand-coral",
  "bg-brand-mint",
  "bg-brand-lilac",
  "bg-brand-paper",
] as const;

export function TopicIcon({ slug, ...props }: { slug: string } & LucideProps) {
  const Icon = TOPIC_ICONS[slug] ?? Hash;
  return <Icon aria-hidden="true" {...props} />;
}

export function topicTint(index: number): string {
  return TINTS[index % TINTS.length] ?? TINTS[0];
}

export function topicHref(slug: string): string {
  return `/feed?topico=${encodeURIComponent(slug)}`;
}
