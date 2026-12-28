/** O que aconteceu logo antes de chegar no login. */
export const LOGIN_NOTICES = {
  confirmado: "E-mail confirmado. Entre para fazer a sua carteirinha.",
  senha: "Senha trocada. Entre com a nova.",
} as const;

export type LoginNotice = keyof typeof LOGIN_NOTICES;

export function isLoginNotice(value: unknown): value is LoginNotice {
  return typeof value === "string" && Object.hasOwn(LOGIN_NOTICES, value);
}
