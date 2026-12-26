"use client";

import { type FormEvent, useState } from "react";
import { AlertCircle, CheckCircle2, Flag, Loader2, X } from "lucide-react";
import { createReportAction } from "@/app/(club)/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ReportableType, ReportReasonCategory } from "@/db/constants";

const REASON_LABELS: readonly { value: ReportReasonCategory; label: string }[] = [
  { value: "spam", label: "Spam ou autopromoção excessiva" },
  { value: "harassment", label: "Assédio ou ataque pessoal" },
  { value: "inappropriate", label: "Conteúdo inadequado" },
  { value: "image_rights", label: "Uso indevido de imagem" },
  { value: "other", label: "Outro motivo" },
];

const TARGET_LABELS: Record<ReportableType, string> = {
  post: "publicação",
  comment: "comentário",
  message: "mensagem",
  goal: "meta",
};

/** O que a moderacao passa a ler, quando o texto nao e aberto ao clube. */
const PRIVACY_NOTES: Partial<Record<ReportableType, string>> = {
  message: "A moderação lê só esta mensagem.",
  goal: "A moderação lê a meta e os registros que você vê.",
};

export interface ReportInlineProps {
  targetType: ReportableType;
  targetId: string;
  onClose: () => void;
}

export function ReportInline({
  targetType,
  targetId,
  onClose,
}: ReportInlineProps) {
  const [reasonCategory, setReasonCategory] =
    useState<ReportReasonCategory>("spam");
  const [details, setDetails] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsPending(true);

    try {
      const result = await createReportAction({
        targetType,
        targetId,
        reasonCategory,
        details: details.trim() || null,
      });

      if (!result.ok) {
        setErrorMessage(
          result.error ?? "Não foi possível enviar a denúncia."
        );
        return;
      }

      setSubmitted(true);
    } finally {
      setIsPending(false);
    }
  }

  if (submitted) {
    return (
      <Alert variant="muted" className="mt-3">
        <CheckCircle2 aria-hidden="true" />
        <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="min-w-40 flex-1">
            Denúncia enviada para análise da moderação.
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Fechar
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 space-y-3 rounded-lg border bg-muted/30 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <Flag className="size-3.5 text-muted-foreground" aria-hidden="true" />
          <span>Denunciar {TARGET_LABELS[targetType]}</span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-6"
          onClick={onClose}
          aria-label="Fechar denúncia"
        >
          <X className="size-3.5" aria-hidden="true" />
        </Button>
      </div>

      {PRIVACY_NOTES[targetType] ? (
        <p className="text-sm">{PRIVACY_NOTES[targetType]}</p>
      ) : null}

      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor={`report-reason-${targetId}`} className="text-xs">
          Motivo
        </Label>
        <select
          id={`report-reason-${targetId}`}
          value={reasonCategory}
          onChange={(event) =>
            setReasonCategory(event.target.value as ReportReasonCategory)
          }
          className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          {REASON_LABELS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`report-details-${targetId}`} className="text-xs">
          Detalhes (opcional)
        </Label>
        <Textarea
          id={`report-details-${targetId}`}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          placeholder="Descreva brevemente o contexto para a moderação."
          maxLength={1000}
          rows={2}
        />
      </div>

      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          Enviar denúncia
        </Button>
      </div>
    </form>
  );
}
