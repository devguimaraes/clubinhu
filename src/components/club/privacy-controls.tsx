"use client";

import { type FormEvent, useState } from "react";
import { AlertCircle, Download, Loader2, Trash2 } from "lucide-react";
import { deleteAccountLgpdAction } from "@/app/(club)/actions";
import { clearDrafts } from "@/lib/draft";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CONFIRMATION_PHRASE = "EXCLUIR MINHA CONTA";

export function PrivacyControls() {
  const [confirmation, setConfirmation] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsDeleting(true);

    try {
      clearDrafts();
      const result = await deleteAccountLgpdAction({ confirmation });
      if (result && !result.ok) {
        setErrorMessage(
          result.error ?? "Não foi possível excluir sua conta agora."
        );
      }
    } catch {
      // redirect() do Next.js pode ser interrompido como fluxo de navegacao normal.
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Exportar seus dados</CardTitle>
          <CardDescription>
            Baixe uma cópia em formato JSON com seu perfil, publicações,
            comentários, curtidas, mensagens que você escreveu, metas e
            metadados de mídia vinculados à sua conta (sem chaves internas ou
            URLs assinadas).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" asChild>
            <a href="/api/account/export" download="grupinho-dados.json">
              <Download aria-hidden="true" />
              Baixar dados em JSON
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/40 shadow-none">
        <CardHeader>
          <CardTitle className="text-base text-destructive">
            Excluir conta definitivamente (LGPD)
          </CardTitle>
          <CardDescription>
            Esta ação é permanente e remove seu perfil, publicações, conversas
            por mensagem, metas, sessões e arquivos de mídia vinculados no
            armazenamento. As conversas somem também para a outra pessoa.
            Comentários com
            respostas de outros membros são anonimizados para preservar o
            contexto da conversa. Registros de acesso obrigatórios permanecem
            isolados pelo prazo legal de 6 meses antes do expurgo automático.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDelete} className="space-y-4">
            {errorMessage ? (
              <Alert variant="destructive">
                <AlertCircle aria-hidden="true" />
                <AlertTitle>Não foi possível concluir</AlertTitle>
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="delete-confirmation">
                Digite <span className="font-mono">{CONFIRMATION_PHRASE}</span>{" "}
                para confirmar
              </Label>
              <Input
                id="delete-confirmation"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder={CONFIRMATION_PHRASE}
                autoComplete="off"
                required
              />
            </div>

            <Button
              type="submit"
              variant="destructive"
              disabled={
                isDeleting || confirmation.trim() !== CONFIRMATION_PHRASE
              }
            >
              {isDeleting ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              Excluir minha conta para sempre
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
