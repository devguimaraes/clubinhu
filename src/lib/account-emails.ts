import { composeEmail } from "@/lib/compose-email";
import type { EmailMessage } from "@/lib/seams/email-sender";

export interface AccountEmailUser {
  name: string;
  email: string;
}

/** No cadastro o nome ainda e so o comeco do endereco; ai nao se chama por ele. */
export function isPlaceholderName(user: AccountEmailUser): boolean {
  return user.name === user.email.split("@")[0];
}

function recipient(user: AccountEmailUser) {
  return {
    email: user.email,
    ...(isPlaceholderName(user) ? {} : { name: user.name }),
  };
}

export function confirmEmailMessage(
  user: AccountEmailUser,
  url: string
): EmailMessage {
  return composeEmail(
    recipient(user),
    "Confirme o seu e-mail no Grupinho",
    [
      "Falta um passo para entrar no Grupinho: confirmar que este e-mail é seu.",
      "O link vale por 24 horas. Se você não criou uma conta, ignore esta mensagem.",
    ],
    { label: "Confirmar e-mail", url }
  );
}

export function resetPasswordMessage(
  user: AccountEmailUser,
  url: string
): EmailMessage {
  return composeEmail(
    recipient(user),
    "Crie uma senha nova para o Grupinho",
    [
      "Recebemos um pedido para trocar a senha da sua conta.",
      "O link vale por 1 hora. Se não foi você, ignore esta mensagem: a senha continua a mesma.",
    ],
    { label: "Criar senha nova", url }
  );
}

/** Quem se cadastra de novo ve a mesma tela de uma conta nova; a resposta vem por aqui. */
export function existingAccountMessage(
  user: AccountEmailUser,
  origin: string
): EmailMessage {
  return composeEmail(
    recipient(user),
    "Você já tem conta no Grupinho",
    [
      "Alguém tentou criar uma conta com este e-mail, e ele já está cadastrado.",
      "Se foi você, é só entrar. Se não foi, ignore esta mensagem: nada mudou.",
    ],
    { label: "Entrar no Grupinho", url: `${origin}/entrar` },
    { label: "Esqueci a senha", url: `${origin}/esqueci-senha` }
  );
}
