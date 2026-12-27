/** Onde fica o perfil de cada rede. Site proprio nao tem arroba. */
const PROFILE_BASE = {
  instagram: "https://www.instagram.com/",
  tiktok: "https://www.tiktok.com/@",
  youtube: "https://www.youtube.com/@",
  linkedin: "https://www.linkedin.com/in/",
  website: null,
} as const;

export type ProfileNetwork = keyof typeof PROFILE_BASE;

/**
 * Aceita o que a pessoa costuma escrever: "@bia", "instagram.com/bia" ou o
 * endereco inteiro. O que nao reconhece volta igual, para a validacao recusar.
 */
export function toProfileUrl(network: ProfileNetwork, raw: string): string {
  const value = raw.trim();
  // Outro esquema, como "javascript:", passa intacto e nao vira endereco.
  if (value === "" || /^[a-z][a-z0-9+.-]*:/i.test(value)) {
    return value;
  }
  const base = PROFILE_BASE[network];
  if (base && /^@?[\p{L}\p{N}._-]+$/u.test(value)) {
    return base + encodeURI(value.replace(/^@/, ""));
  }
  return /^[^\s/@]+\.[^\s/@]{2,}(?:[/?#]\S*)?$/.test(value)
    ? `https://${value}`
    : value;
}
