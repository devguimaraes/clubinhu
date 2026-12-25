"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/lib/auth-client";

export interface LoginFormProps {
  nextPath: string;
  googleEnabled: boolean;
  isInviteOnly: boolean;
}

function mapLoginErrorMessage(code: string | undefined, status: number | undefined): string {
  if (code === "EMAIL_NOT_VERIFIED" || status === 403) {
    return "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada e spam.";
  }
  if (code === "INVALID_EMAIL_OR_PASSWORD" || status === 401) {
    return "E-mail ou senha incorretos.";
  }
  return "Não foi possível entrar agora. Tente novamente em instantes.";
}

export function LoginForm({
  nextPath,
  googleEnabled,
  isInviteOnly,
}: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGooglePending, setIsGooglePending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
        callbackURL: nextPath,
      });

      if (result.error) {
        setErrorMessage(
          mapLoginErrorMessage(result.error.code, result.error.status)
        );
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setErrorMessage("Falha de conexão. Tente novamente em instantes.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setErrorMessage(null);
    setIsGooglePending(true);

    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: nextPath,
      });

      if (result?.error) {
        setErrorMessage(
          "Não foi possível iniciar o acesso com Google. Tente novamente."
        );
        setIsGooglePending(false);
      }
    } catch {
      setErrorMessage(
        "Não foi possível conectar ao Google agora. Tente novamente."
      );
      setIsGooglePending(false);
    }
  }

  return (
    <div className="space-y-5">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {googleEnabled ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={isSubmitting || isGooglePending}
            onClick={handleGoogleLogin}
          >
            {isGooglePending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Image src="/logos/google.svg" alt="" width={16} height={16} />
            )}
            Continuar com Google
          </Button>
          <div className="relative flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" />
            <span>ou com e-mail</span>
            <Separator className="flex-1" />
          </div>
        </>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="login-email">E-mail</Label>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="login-password">Senha</Label>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Sua senha"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting || isGooglePending}
        >
          {isSubmitting ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          Entrar
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {isInviteOnly ? (
          <>Ainda não tem conta? O acesso ao beta fechado depende de um convite.</>
        ) : (
          <>
            Ainda não tem conta?{" "}
            <Link
              href="/cadastro"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Criar conta
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
