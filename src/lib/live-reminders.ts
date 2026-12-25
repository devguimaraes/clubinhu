import type { Database } from "@/db";
import { composeEmail } from "@/lib/compose-email";
import {
  EMAIL_BATCH_SIZE,
  type EmailSender,
} from "@/lib/seams/email-sender";
import {
  clearLiveReminders,
  listReminderRecipients,
  type LiveView,
} from "@/modules/lives";

/**
 * Avisa por e-mail quem pediu para ser lembrado. O lembrete so sai da lista
 * depois do envio, entao abrir a sala de novo tenta de novo quem faltou.
 */
export async function sendLiveReminders(
  db: Database,
  emailSender: EmailSender,
  live: Pick<LiveView, "id" | "title" | "guestName">,
  origin: string
): Promise<{ sent: number; failed: number }> {
  const recipients = await listReminderRecipients(db, live.id);
  let sent = 0;

  for (let i = 0; i < recipients.length; i += EMAIL_BATCH_SIZE) {
    const chunk = recipients.slice(i, i + EMAIL_BATCH_SIZE);
    try {
      await emailSender.sendBatch(
        chunk.map((recipient) =>
          composeEmail(
            recipient,
            `Começou: ${live.title}`,
            [
              `A sala abriu. Quem fala é ${live.guestName}.`,
              "Você recebeu este e-mail porque pediu para ser lembrado desta live. É um aviso só.",
            ],
            { label: "Entrar na sala", url: `${origin}/lives/${live.id}` }
          )
        )
      );
    } catch {
      continue;
    }
    await clearLiveReminders(
      db,
      live.id,
      chunk.map((recipient) => recipient.userId)
    );
    sent += chunk.length;
  }

  return { sent, failed: recipients.length - sent };
}
