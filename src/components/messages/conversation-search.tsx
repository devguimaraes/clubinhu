"use client";

import { useRouter } from "next/navigation";
import { MemberPicker } from "@/components/club/member-picker";

/** Achar alguem ja abre a conversa. */
export function ConversationSearch() {
  const router = useRouter();
  return (
    <MemberPicker
      label="Procurar uma pessoa"
      onPick={(member) => router.push(`/mensagens/${member.handle}`)}
    />
  );
}
