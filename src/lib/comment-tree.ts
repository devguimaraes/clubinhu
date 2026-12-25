import type { ClientCommentNode } from "./presentation";

/** Total de respostas abaixo de um comentario, em todos os niveis. */
export function countReplies(node: ClientCommentNode): number {
  return node.replies.reduce(
    (total, reply) => total + 1 + countReplies(reply),
    0
  );
}

export function findComment(
  nodes: readonly ClientCommentNode[],
  id: string
): ClientCommentNode | null {
  for (const node of nodes) {
    const found = node.id === id ? node : findComment(node.replies, id);
    if (found) {
      return found;
    }
  }
  return null;
}
