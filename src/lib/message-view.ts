import type {
  ConversationRoom,
  DirectMessageView,
} from "@/modules/messages";

/** O que a tela da conversa recebe, do servidor ou da API. */
export interface ClientMessage {
  id: string;
  isOwn: boolean;
  body: string;
  at: string;
}

export interface ClientRoom
  extends Omit<ConversationRoom, "messages"> {
  messages: ClientMessage[];
}

export function toClientMessages(
  messages: readonly DirectMessageView[],
  viewerId: string
): ClientMessage[] {
  return messages.map(({ id, authorId, body, createdAt }) => ({
    id,
    isOwn: authorId === viewerId,
    body,
    at: createdAt.toISOString(),
  }));
}

const isBefore = (a: ClientMessage, b: ClientMessage) =>
  a.at === b.at ? a.id < b.id : a.at < b.at;

/** Troca o fim da conversa pelo que acabou de ser lido e guarda o que e mais antigo. */
export function mergeWindow(
  current: readonly ClientMessage[],
  latest: Pick<ClientRoom, "messages" | "hasOlder">
): ClientMessage[] {
  const [first] = latest.messages;
  if (!first || !latest.hasOlder) {
    return latest.messages;
  }
  return [
    ...current.filter((message) => isBefore(message, first)),
    ...latest.messages,
  ];
}
