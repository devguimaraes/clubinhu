import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock, Users } from "lucide-react";
import { SignupForm } from "@/components/auth/signup-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getRuntimeContext } from "@/lib/runtime";
import {
  type PublicInvitationValidation,
  validatePublicInvitation,
} from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Convite",
};

function formatExpirationDate(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function getInvalidStateCopy(status: PublicInvitationValidation["status"]) {
  switch (status) {
    case "expired":
      return {
        icon: Clock,
        title: "Convite expirado",
        description:
          "O prazo de validade deste convite terminou. Solicite um novo link a um administrador.",
      };
    case "exhausted":
      return {
        icon: Users,
        title: "Convite esgotado",
        description:
          "Todas as vagas deste convite já foram utilizadas. Solicite um novo link a um administrador.",
      };
    case "revoked":
      return {
        icon: AlertCircle,
        title: "Convite revogado",
        description:
          "Este link não está mais ativo. Caso ache que houve engano, fale com quem enviou o convite.",
      };
    default:
      return {
        icon: AlertCircle,
        title: "Convite inválido",
        description:
          "Não encontramos um convite ativo para este link. Confira se o endereço foi copiado por completo.",
      };
  }
}

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalizedCode = code.trim().toUpperCase();

  let validation: PublicInvitationValidation = {
    valid: false,
    status: "not_found",
  };
  let googleEnabled = false;

  try {
    const runtime = await getRuntimeContext();
    googleEnabled = runtime.hasGoogleAuth;
    validation = await validatePublicInvitation(runtime.db, normalizedCode);
  } catch {
    validation = { valid: false, status: "not_found" };
  }

  if (!validation.valid) {
    const copy = getInvalidStateCopy(validation.status);
    const Icon = copy.icon;
    return (
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
        <Card className="shadow-none">
          <CardHeader className="space-y-1.5">
            <CardTitle className="text-xl tracking-tight">
              {copy.title}
            </CardTitle>
            <CardDescription>{copy.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="destructive">
              <Icon aria-hidden="true" />
              <AlertTitle>{copy.title}</AlertTitle>
              <AlertDescription>{copy.description}</AlertDescription>
            </Alert>
            <Button variant="outline" className="w-full" asChild>
              <Link href="/entrar">Ir para o login</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
      <Card className="shadow-none">
        <CardHeader className="space-y-2">
          <Badge variant="secondary" className="gap-1.5">
            <CheckCircle2 className="size-3" aria-hidden="true" />
            Convite válido
          </Badge>
          <CardTitle className="text-xl tracking-tight">
            Você recebeu um convite
          </CardTitle>
          <CardDescription>
            Crie sua conta para entrar no Clubinhu.
            {validation.expiresAt
              ? ` Válido até ${formatExpirationDate(validation.expiresAt)}.`
              : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignupForm
            googleEnabled={googleEnabled}
            invitationCode={normalizedCode}
          />
        </CardContent>
      </Card>
    </div>
  );
}
