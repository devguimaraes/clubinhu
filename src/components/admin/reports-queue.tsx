"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Check, Loader2, Trash2 } from "lucide-react";
import { resolveReportAction } from "@/app/(admin)/actions";
import Link from "@/components/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ReportableType, ReportReasonCategory } from "@/db/constants";

export interface SerializedReportItem {
  id: string;
  targetType: ReportableType;
  targetId: string;
  reasonCategory: ReportReasonCategory;
  details: string | null;
  targetPreview: string | null;
  targetExists: boolean;
  targetAuthorHandle: string | null;
  createdAt: string;
}

const TARGET_LABEL: Record<ReportableType, string> = {
  post: "Post",
  comment: "Comentário",
  message: "Mensagem direta",
  goal: "Meta em dupla",
  profile: "Perfil",
};

const REASON_LABEL: Record<ReportReasonCategory, string> = {
  spam: "Spam",
  harassment: "Assédio",
  inappropriate: "Conteúdo inadequado",
  image_rights: "Direitos de imagem",
  other: "Outro",
};

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export interface ReportsQueueProps {
  reports: readonly SerializedReportItem[];
}

export function ReportsQueue({ reports }: ReportsQueueProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleResolve(
    reportId: string,
    resolution: "resolved_removed" | "resolved_dismissed"
  ) {
    setErrorMessage(null);
    setPendingId(reportId);

    try {
      const result = await resolveReportAction({ reportId, resolution });
      if (!result.ok) {
        setErrorMessage(
          result.error ?? "Não foi possível resolver a denúncia."
        );
        return;
      }
      router.refresh();
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {reports.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-10 text-center">
          <p className="text-sm font-medium">Nenhuma denúncia aberta</p>
          <p className="mt-1 text-xs text-muted-foreground">
            A fila de moderação está limpa no momento.
          </p>
        </div>
      ) : (
        reports.map((report) => {
          const isPending = pendingId === report.id;
          return (
            <Card key={report.id} className="shadow-none">
              <CardContent className="space-y-3 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {TARGET_LABEL[report.targetType]}
                    </Badge>
                    <Badge variant="secondary">
                      {REASON_LABEL[report.reasonCategory]}
                    </Badge>
                    {!report.targetExists ? (
                      <Badge variant="outline">Conteúdo já removido</Badge>
                    ) : null}
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatDate(report.createdAt)}
                  </span>
                </div>

                {report.targetPreview ? (
                  <blockquote className="rounded-lg bg-muted px-3 py-2 text-sm wrap-anywhere whitespace-pre-wrap text-foreground">
                    {report.targetPreview}
                  </blockquote>
                ) : null}

                {report.targetAuthorHandle ? (
                  <p className="text-sm">
                    Escrita por{" "}
                    <Link
                      href={`/membros/${report.targetAuthorHandle}`}
                      className="font-semibold underline underline-offset-4"
                    >
                      @{report.targetAuthorHandle}
                    </Link>
                  </p>
                ) : null}

                {report.details ? (
                  <p className="text-xs text-muted-foreground">
                    Detalhes enviados: {report.details}
                  </p>
                ) : null}

                <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() =>
                      handleResolve(report.id, "resolved_dismissed")
                    }
                  >
                    {isPending ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Check aria-hidden="true" />
                    )}
                    Arquivar denúncia
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={isPending}
                    onClick={() =>
                      handleResolve(report.id, "resolved_removed")
                    }
                  >
                    {isPending ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 aria-hidden="true" />
                    )}
                    Remover conteúdo
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}
