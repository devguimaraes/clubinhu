"use client";

import Image from "next/image";
import Link from "@/components/link";
import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  useRef,
  useState,
} from "react";
import { AlertCircle, CheckCircle2, ImagePlus, Plus } from "lucide-react";
import {
  deleteLiveAction,
  endLiveAction,
  openLiveAction,
  saveLiveAction,
} from "@/app/(admin)/actions";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { uploadImageToR2 } from "@/components/club/media-upload-helper";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { LiveStatus } from "@/db/constants";

export interface AdminLive {
  id: string;
  title: string;
  guestName: string;
  guestRole: string | null;
  startsAt: string;
  when: string;
  status: LiveStatus;
  /** Passou do horario e a sala nunca abriu. */
  isLate: boolean;
  youtubeId: string | null;
  guestPhotoMediaId: string | null;
  photoUrl: string | null;
}

/** Na pagina de lives a foto ocupa a largura toda. */
const GUEST_PHOTO_SIDE = 1280;

const STATUS_LABELS: Record<LiveStatus, string> = {
  scheduled: "Marcada",
  live: "No ar",
  ended: "Encerrada",
};

/** Valor de `datetime-local` no fuso do aparelho. */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function LiveForm({
  live,
  onSaved,
}: {
  live: AdminLive | null;
  onSaved: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [photo, setPhoto] = useState({
    mediaId: live?.guestPhotoMediaId ?? null,
    url: live?.photoUrl ?? null,
  });
  const [pending, setPending] = useState<"photo" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setError(null);
    setPending("photo");
    try {
      // Mesmo limite e mesma guarda da foto de perfil.
      const uploaded = await uploadImageToR2(file, "avatar", GUEST_PHOTO_SIDE);
      setPhoto({ mediaId: uploaded.mediaAssetId, url: uploaded.previewUrl });
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Não foi possível enviar a foto."
      );
    } finally {
      setPending(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    setError(null);
    setPending("save");
    try {
      const result = await saveLiveAction(live?.id ?? null, {
        title: text("title"),
        guestName: text("guestName"),
        guestRole: text("guestRole"),
        startsAt: new Date(text("startsAt")).toISOString(),
        youtubeUrl: text("youtubeUrl"),
        guestPhotoMediaId: photo.mediaId,
      });
      if (!result.ok) {
        setError(result.error ?? "Não foi possível salvar a live.");
        return;
      }
      onSaved();
    } catch {
      setError("Sem conexão. Nada foi salvo.");
    } finally {
      setPending(null);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="live-title">Título</Label>
        <Input
          id="live-title"
          name="title"
          defaultValue={live?.title}
          placeholder="Como defender uma ideia sem perder o cliente"
          minLength={3}
          maxLength={120}
          required
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="live-guest">Quem fala</Label>
          <Input
            id="live-guest"
            name="guestName"
            defaultValue={live?.guestName}
            minLength={2}
            maxLength={80}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="live-role">Cargo e empresa (opcional)</Label>
          <Input
            id="live-role"
            name="guestRole"
            defaultValue={live?.guestRole ?? ""}
            maxLength={120}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="live-start">Dia e hora, no fuso deste aparelho</Label>
        <Input
          id="live-start"
          name="startsAt"
          type="datetime-local"
          defaultValue={live ? toLocalInput(live.startsAt) : undefined}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="live-video">Link do YouTube</Label>
        <Input
          id="live-video"
          name="youtubeUrl"
          type="url"
          defaultValue={
            live?.youtubeId ? `https://youtu.be/${live.youtubeId}` : ""
          }
          placeholder="https://youtube.com/live/..."
          aria-describedby="live-video-hint"
        />
        <p id="live-video-hint" className="text-sm text-muted-foreground">
          Use um vídeo não listado, com incorporação liberada. Pode deixar para
          depois, mas a sala só abre com ele.
        </p>
      </div>
      <div className="flex items-center gap-3">
        {photo.url ? (
          <Image
            src={photo.url}
            alt="Foto de quem fala"
            width={80}
            height={56}
            unoptimized
            className="h-14 w-20 rounded-lg object-cover"
          />
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          aria-label="Foto de quem fala"
          onChange={handlePhoto}
        />
        <Button
          type="button"
          variant="outline"
          className="h-11"
          loading={pending === "photo"}
          disabled={pending !== null}
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus aria-hidden="true" />
          {photo.mediaId ? "Trocar foto" : "Foto de quem fala"}
        </Button>
        {photo.mediaId ? (
          <Button
            type="button"
            variant="ghost"
            className="h-11"
            onClick={() => setPhoto({ mediaId: null, url: null })}
          >
            Tirar
          </Button>
        ) : null}
      </div>
      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={pending === "save"}
        disabled={pending !== null}
      >
        {live ? "Salvar" : "Marcar live"}
      </Button>
    </form>
  );
}

export function LivesManager({ lives }: { lives: readonly AdminLive[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminLive | "new" | null>(null);
  const [toDelete, setToDelete] = useState<AdminLive | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  async function run<T>(
    live: AdminLive,
    action: () => Promise<{ ok: boolean; error?: string; data?: T }>,
    describe: (data: T | undefined) => { ok: boolean; text: string }
  ) {
    setNotice(null);
    setPendingId(live.id);
    try {
      const result = await action();
      setNotice(
        result.ok
          ? describe(result.data)
          : { ok: false, text: result.error ?? "Não deu certo. Tente de novo." }
      );
      router.refresh();
    } catch {
      setNotice({ ok: false, text: "Sem conexão. Tente de novo." });
    } finally {
      setPendingId(null);
    }
  }

  const open = (live: AdminLive) =>
    run(
      live,
      () => openLiveAction({ liveId: live.id }),
      (data) => {
        const { sent = 0, failed = 0 } = data ?? {};
        const count = (total: number) =>
          total === 1 ? "1 lembrete" : `${total} lembretes`;
        return failed > 0
          ? {
              ok: false,
              text: `A sala está aberta, mas ${count(failed)} não saíram por e-mail. Use "Mandar lembretes" para tentar de novo.`,
            }
          : {
              ok: true,
              text:
                sent > 0
                  ? `A sala está aberta. ${count(sent)} por e-mail.`
                  : "A sala está aberta. Ninguém tinha pedido lembrete.",
            };
      }
    );

  return (
    <div className="space-y-4">
      <Button className="h-11" onClick={() => setEditing("new")}>
        <Plus aria-hidden="true" />
        Marcar live
      </Button>

      <div role="status">
        {notice ? (
          <Alert variant={notice.ok ? "muted" : "destructive"}>
            {notice.ok ? (
              <CheckCircle2 aria-hidden="true" />
            ) : (
              <AlertCircle aria-hidden="true" />
            )}
            <AlertDescription>{notice.text}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      {lives.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">
          Nenhuma live marcada.
        </p>
      ) : (
        <ul className="divide-y rounded-2xl border">
          {lives.map((live) => {
            const busy = pendingId === live.id;
            return (
              <li
                key={live.id}
                className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-bold">
                    {live.title}
                    <Badge
                      variant={live.status === "live" ? "default" : "secondary"}
                    >
                      {live.isLate ? "Atrasada" : STATUS_LABELS[live.status]}
                    </Badge>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {live.when}, com {live.guestName}.
                    {live.isLate ? " Abra a sala ou mude a data." : null}
                    {live.youtubeId ? null : " Falta o link do vídeo."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {live.status === "live" ? (
                    <>
                      <Button className="h-11" asChild>
                        <Link href={`/lives/${live.id}`}>Entrar na sala</Link>
                      </Button>
                      <Button
                        variant="outline"
                        className="h-11"
                        disabled={busy}
                        onClick={() => open(live)}
                      >
                        Mandar lembretes
                      </Button>
                      <Button
                        variant="outline"
                        className="h-11"
                        disabled={busy}
                        onClick={() =>
                          run(
                            live,
                            () => endLiveAction({ liveId: live.id }),
                            () => ({
                              ok: true,
                              text: "Live encerrada. A gravação já aparece para os membros.",
                            })
                          )
                        }
                      >
                        Encerrar
                      </Button>
                    </>
                  ) : (
                    <Button
                      className="h-11"
                      variant={
                        live.status === "scheduled" ? "default" : "outline"
                      }
                      disabled={busy || !live.youtubeId}
                      loading={busy}
                      onClick={() => open(live)}
                    >
                      {live.status === "scheduled" ? "Abrir sala" : "Reabrir"}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    className="h-11"
                    disabled={busy}
                    onClick={() => setEditing(live)}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-11 text-destructive"
                    disabled={busy}
                    onClick={() => setToDelete(live)}
                  >
                    Apagar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet
        open={editing !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setEditing(null);
          }
        }}
      >
        {editing ? (
          <SheetContent
            title={editing === "new" ? "Marcar live" : "Editar live"}
            className="sm:max-w-xl"
          >
            <LiveForm
              live={editing === "new" ? null : editing}
              onSaved={() => {
                setEditing(null);
                router.refresh();
              }}
            />
          </SheetContent>
        ) : null}
      </Sheet>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setToDelete(null);
          }
        }}
        description="Some com a live, a conversa e os lembretes. O vídeo continua no YouTube."
        confirmLabel="Apagar live"
        onConfirm={() => {
          if (toDelete) {
            void run(
              toDelete,
              () => deleteLiveAction({ liveId: toDelete.id }),
              () => ({ ok: true, text: "Live apagada." })
            );
          }
        }}
      />
    </div>
  );
}
