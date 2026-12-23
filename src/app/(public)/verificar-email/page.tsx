import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Verificar e-mail",
};

export default function VerifyEmailPage() {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
      <Card className="shadow-none">
        <CardHeader className="space-y-1.5">
          <CardTitle className="text-xl tracking-tight">
            Confirme seu e-mail
          </CardTitle>
          <CardDescription>
            Enviamos um link de confirmação para o endereço informado no
            cadastro.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="muted">
            <MailCheck aria-hidden="true" />
            <AlertTitle>Falta pouco para entrar</AlertTitle>
            <AlertDescription>
              Abra sua caixa de entrada e clique no link enviado. Se não
              encontrar em alguns minutos, confira a pasta de spam ou lixo
              eletrônico.
            </AlertDescription>
          </Alert>
          <Button className="w-full" asChild>
            <Link href="/entrar">Ir para o login</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
