"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { resolveReportAction } from "@/app/(admin)/actions";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { useToast } from "@/components/club/toast";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import type { ReportableType, ReportReasonCategory } from "@/db/constants";

export interface SerializedReportItem {
  id: string;
  targetType: ReportableType;
  reasonCategory: ReportReasonCategory;
  details: string | null;
  targetPreview: string | null;
  targetExists: boolean;
  targetAuthorHandle: string | null;
  targetPostId: string | null;
  /** Ja formatada no fuso de Sao Paulo. */
  createdAt: string;
}

interface TargetCopy {
  /** "Post", no comeco da linha. */
  label: string;
  /** "o post", no meio da frase. */
  article: string;
  /** O que muda para as pessoas. Nulo quando nao se remove por aqui. */
  removal: string | null;
  removed: string;
}

const TARGETS: Record<ReportableType, TargetCopy> = {
  post: {
    label: "Post",
    article: "o post",
    removal: "Ele some para todo mundo, com os comentários.",
    removed: "Post removido.",
  },
  comment: {
    label: "Comentário",
    article: "o comentário",
    removal: "Ele some para todo mundo. As respostas continuam.",
    removed: "Comentário removido.",
  },
  message: {
    label: "Mensagem",
    article: "a mensagem",
    removal: "Ela some para os dois.",
    removed: "Mensagem removida.",
  },
  goal: {
    label: "Meta",
    article: "a meta",
    removal:
      "Ela some com tudo o que foi registrado, e a dupla do mês termina.",
    removed: "Meta removida.",
  },
  profile: { label: "Perfil", article: "o perfil", removal: null, removed: "" },
};

const REASON_LABEL: Record<ReportReasonCategory, string> = {
  spam: "Spam",
  harassment: "Assédio",
  inappropriate: "Conteúdo inadequado",
  image_rights: "Direitos de imagem",
  other: "Outro motivo",
};

export function ReportsQueue({
  reports,
}: {
  reports: readonly SerializedReportItem[];
}) {
  const router = useRouter();
  const showToast = useToast();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SerializedReportItem | null>(null);

  async function resolve(
    report: SerializedReportItem,
    resolution: "resolved_removed" | "resolved_dismissed"
  ) {
    setPendingId(report.id);
    try {
      const result = await resolveReportAction({
        reportId: report.id,
        resolution,
      });
      if (!result.ok) {
        showToast(result.error ?? "Não foi possível resolver.", "tired");
        return;
      }
      showToast(
        resolution === "resolved_removed"
          ? TARGETS[report.targetType].removed
          : "Denúncia arquivada.",
        "idle"
      );
      router.refresh();
    } catch {
      showToast("Sem conexão. Tente de novo.", "tired");
    } finally {
      setPendingId(null);
    }
  }

  if (reports.length === 0) {
    return (
      <p className="py-10 text-center text-muted-foreground">
        Nenhuma denúncia aberta.
      </p>
    );
  }

  const removingTarget = removing ? TARGETS[removing.targetType] : null;

  return (
    <>
      <ul className="divide-y border-y">
        {reports.map((report) => {
          const target = TARGETS[report.targetType];
          const canRemove = report.targetExists && target.removal !== null;
          return (
            <li key={report.id} className="space-y-3 py-5">
              <div>
                <h2 className="font-bold">
                  {target.label}
                  {report.targetAuthorHandle ? (
                    <>
                      {" de "}
                      <Link
                        href={`/membros/${report.targetAuthorHandle}`}
                        className="underline underline-offset-4"
                      >
                        @{report.targetAuthorHandle}
                      </Link>
                    </>
                  ) : null}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {REASON_LABEL[report.reasonCategory]}, {report.createdAt}
                </p>
              </div>

              {report.targetPreview ? (
                <blockquote className="rounded-xl bg-muted px-4 py-3 wrap-anywhere whitespace-pre-wrap">
                  {report.targetPreview}
                </blockquote>
              ) : null}
              {report.details ? (
                <p className="wrap-anywhere">
                  <strong>Quem denunciou disse:</strong> {report.details}
                </p>
              ) : null}
              {report.targetExists ? null : (
                <p className="text-muted-foreground">Já foi apagado.</p>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11"
                  loading={pendingId === report.id}
                  onClick={() => void resolve(report, "resolved_dismissed")}
                >
                  Arquivar denúncia
                </Button>
                {report.targetPostId ? (
                  <Button variant="ghost" className="h-11" asChild>
                    <Link href={`/posts/${report.targetPostId}`}>
                      Ver a conversa
                    </Link>
                  </Button>
                ) : null}
                {report.targetType === "profile" &&
                report.targetAuthorHandle ? (
                  <Button variant="ghost" className="h-11" asChild>
                    <Link
                      href={`/admin/membros?busca=${encodeURIComponent(report.targetAuthorHandle)}`}
                    >
                      Abrir em Membros
                    </Link>
                  </Button>
                ) : null}
                {canRemove ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 text-destructive"
                    disabled={pendingId === report.id}
                    onClick={() => setRemoving(report)}
                  >
                    Remover {target.label.toLowerCase()}
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remover ${removingTarget?.article ?? "o conteúdo"}${
          removing?.targetAuthorHandle
            ? ` de @${removing.targetAuthorHandle}`
            : ""
        }?`}
        description={`${removingTarget?.removal ?? ""} Não dá para desfazer.`}
        confirmLabel={`Remover ${removingTarget?.label.toLowerCase() ?? "conteúdo"}`}
        onConfirm={() => removing && void resolve(removing, "resolved_removed")}
      />
    </>
  );
}
