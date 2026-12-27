"use client";

import { type FormEvent, useState } from "react";
import { AlertCircle, Download } from "lucide-react";
import { deleteAccountLgpdAction } from "@/app/(club)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DELETE_ACCOUNT_WORD } from "@/db/constants";
import { clearDrafts } from "@/lib/draft";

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
          result.error ?? "Não deu para excluir a conta agora. Tente de novo."
        );
      }
    } catch {
      // redirect() do Next.js pode ser interrompido como fluxo de navegacao normal.
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="export-data" className="space-y-3">
        <h2 id="export-data" className="text-lg font-extrabold">
          Baixar seus dados
        </h2>
        <p className="text-muted-foreground">
          Um arquivo com o seu perfil, posts, comentários, mensagens e metas.
        </p>
        <Button variant="secondary" size="lg" asChild>
          <a href="/api/account/export" download="grupinho-dados.json">
            <Download aria-hidden="true" />
            Baixar arquivo
          </a>
        </Button>
      </section>

      <section aria-labelledby="delete-account" className="space-y-3">
        <h2 id="delete-account" className="text-lg font-extrabold">
          Excluir a conta
        </h2>
        <p className="text-muted-foreground">
          Seu perfil, posts, mensagens e metas são apagados, e não dá para
          desfazer. As conversas somem também para a outra pessoa. Comentários
          que receberam resposta ficam sem o seu nome. Por lei, guardamos o
          registro de acesso por 6 meses.
        </p>
        <form onSubmit={handleDelete} className="space-y-4 pt-1">
          {errorMessage ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="delete-confirmation">
              Digite {DELETE_ACCOUNT_WORD} para confirmar
            </Label>
            <Input
              id="delete-confirmation"
              className="max-w-sm"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
            />
          </div>
          <Button
            type="submit"
            variant="destructive"
            size="lg"
            loading={isDeleting}
            disabled={
              isDeleting ||
              confirmation.trim().toUpperCase() !== DELETE_ACCOUNT_WORD
            }
          >
            Excluir minha conta
          </Button>
        </form>
      </section>
    </div>
  );
}
