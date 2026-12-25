import { Resend } from "resend";

export interface EmailMessage {
  to: string | readonly string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface EmailSendResult {
  id: string;
}

export const EMAIL_BATCH_SIZE = 100;

export interface EmailSender {
  send(message: EmailMessage): Promise<EmailSendResult>;
  /** Uma chamada para ate `EMAIL_BATCH_SIZE` mensagens; ou vao todas, ou nenhuma. */
  sendBatch(messages: readonly EmailMessage[]): Promise<void>;
}

export interface ResendAdapterConfig {
  apiKey: string;
  from: string;
}

export class ResendAdapter implements EmailSender {
  private readonly client: Resend;
  private readonly from: string;

  constructor(config: ResendAdapterConfig) {
    if (!config.apiKey || !config.from) {
      throw new Error("Resend adapter requires apiKey and from address");
    }
    this.client = new Resend(config.apiKey);
    this.from = config.from;
  }

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const recipients: string | string[] =
      typeof message.to === "string" ? message.to : [...message.to];
    const { data, error } = await this.client.emails.send({
      from: this.from,
      to: recipients,
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
    });

    if (error || !data) {
      // Nao incluir apiKey, destinatarios sensiveis ou payloads completos no erro.
      const code = error?.name ?? "send_failed";
      throw new Error(`Failed to send email via Resend (${code})`);
    }

    return { id: data.id };
  }

  async sendBatch(messages: readonly EmailMessage[]): Promise<void> {
    const { error } = await this.client.batch.send(
      messages.map((message) => ({
        from: this.from,
        to: typeof message.to === "string" ? message.to : [...message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.replyTo ? { replyTo: message.replyTo } : {}),
      }))
    );
    if (error) {
      throw new Error(`Failed to send batch via Resend (${error.name})`);
    }
  }
}

export class InMemoryEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];
  shouldFail = false;

  async send(message: EmailMessage): Promise<EmailSendResult> {
    if (this.shouldFail) {
      throw new Error("Simulated email send failure");
    }
    this.sent.push(message);
    return { id: `mem_${this.sent.length}` };
  }

  async sendBatch(messages: readonly EmailMessage[]): Promise<void> {
    for (const message of messages) {
      await this.send(message);
    }
  }
}
