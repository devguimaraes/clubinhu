"use client";

import {
  type ChangeEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Download,
  ImagePlus,
  Link as LinkIcon,
  Search,
  Share,
} from "lucide-react";
import { setPostExternalShareAction } from "@/app/(club)/actions";
import { cardColorOf, Eyes, EyesLoader } from "@/components/brand";
import { GifPicker } from "@/components/club/gif-picker";
import type { SelectedGiphyGif } from "@/components/club/media-upload-helper";
import { useToast } from "@/components/club/toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { PROFILE_NICHE_LABELS } from "@/db/constants";
import { softScroll } from "@/lib/motion";
import type { ClientPostView } from "@/lib/presentation";
import { shareQuote } from "@/lib/share-quote";
import { cn } from "@/lib/utils";
import type { LetterMark } from "@/modules/word-game/marks";
import {
  CARD_COLORS,
  type CardContent,
  createCard,
  MEMBER_STYLES,
  POST_STYLES,
  WORD_STYLES,
} from "./card";
import { CardPreview } from "./card-preview";
import { type ShareKit, ShareKitSource } from "./kit";
import { type CardMedia, loadCardMedia, MAX_MEDIA_BYTES } from "./media";
import { NetworkIcon } from "./network-icon";
import { recordCard } from "./record";

const COPIED_MS = 2_200;

export type ShareSubject =
  | { kind: "post"; post: ClientPostView; isOwn: boolean }
  | {
      kind: "member";
      name: string;
      handle: string;
      niche?: string;
      since?: string;
    }
  | {
      kind: "word";
      number: number;
      won: boolean;
      marks: readonly (readonly LetterMark[])[];
    };

const TITLES: Record<ShareSubject["kind"], string> = {
  post: "Compartilhar",
  member: "Compartilhar carteirinha",
  word: "Compartilhar resultado",
};
const STYLES = {
  post: POST_STYLES,
  member: MEMBER_STYLES,
  word: WORD_STYLES,
} as const;

const MARK_EMOJI: Record<LetterMark, string> = {
  hit: "\u{1F441}\u{FE0F}",
  near: "\u{1F440}",
  miss: "\u{1F4A4}",
};

function wordResult(subject: Extract<ShareSubject, { kind: "word" }>): string {
  const total = subject.marks.length;
  if (!subject.won) {
    return `A Palavrinha nº\u00a0${subject.number} me venceu.`;
  }
  return total === 1
    ? `Acertei a Palavrinha nº\u00a0${subject.number} de primeira.`
    : `Acertei a Palavrinha nº\u00a0${subject.number} em ${total} tentativas.`;
}

/** Endereco que vai junto. */
function sharePath(subject: ShareSubject): string {
  switch (subject.kind) {
    case "post":
      return `/p/${subject.post.id}`;
    case "word":
      return "/palavrinha";
    case "member":
      return "/";
  }
}

type VideoState =
  | { step: "idle" }
  | { step: "recording"; progress: number }
  | { step: "ready"; file: File };

export interface ShareSheetProps {
  subject: ShareSubject;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}

function describe(subject: ShareSubject, allowText: boolean): CardContent {
  if (subject.kind === "member") {
    return {
      quote: "Agora é oficial.",
      name: subject.name,
      detail: `@${subject.handle}`,
      avatarSeed: subject.handle,
      member: subject,
    };
  }
  if (subject.kind === "word") {
    return {
      quote: wordResult(subject),
      name: "Palavrinha",
      detail: subject.won ? "Consegue em menos?" : "Você acerta?",
      avatarSeed: null,
      marks: subject.marks,
    };
  }
  const { post } = subject;
  if (!allowText || post.body.length === 0) {
    return {
      quote: post.project
        ? "Tem projeto novo na Vitrine."
        : `Tem conversa boa em ${post.topic.name}.`,
      name: "Só para membros",
      detail: "O que rola aqui fica aqui",
      avatarSeed: null,
    };
  }
  return {
    quote: post.project?.title ?? shareQuote(post.body),
    name: post.author.displayName ?? "Membro",
    detail: post.author.niche
      ? PROFILE_NICHE_LABELS[post.author.niche]
      : post.topic.name,
    avatarSeed: post.author.handle ?? post.authorId,
  };
}

function canShareFile(file: File): boolean {
  return (
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  );
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Shortcut({ label, icon }: { label: string; icon: ReactNode }) {
  return (
    <>
      <span className="flex size-12 items-center justify-center rounded-full bg-muted transition-colors group-hover:bg-accent">
        {icon}
      </span>
      {label}
    </>
  );
}
const shortcutClasses =
  "group flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl py-1 text-xs font-semibold outline-none transition-transform active:scale-95 focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transition-none";

/**
 * Card animado para levar para fora. O video nasce no aparelho de quem
 * compartilha; o servidor so sabe se o autor liberou o texto.
 */
export function ShareSheet({
  subject,
  onClose,
  returnFocusRef,
}: ShareSheetProps) {
  const router = useRouter();
  const showToast = useToast();
  const railRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const copiedTimerRef = useRef<number | undefined>(undefined);
  const [kit, setKit] = useState<ShareKit | null>(null);
  const [failed, setFailed] = useState(false);

  const styles = STYLES[subject.kind];
  const [styleIndex, setStyleIndex] = useState(0);
  // A carteirinha ja abre na cor de quem e dona dela.
  const [colorIndex, setColorIndex] = useState(() =>
    subject.kind === "member"
      ? CARD_COLORS.findIndex(
          (item) => item.background === cardColorOf(subject.handle)
        )
      : 0
  );
  const [media, setMedia] = useState<CardMedia | null>(null);
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  const [showGifs, setShowGifs] = useState(false);
  const [video, setVideo] = useState<VideoState>({ step: "idle" });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [allowed, setAllowed] = useState(
    subject.kind === "post" && subject.post.allowExternalShare
  );
  const [isSavingAllowed, setIsSavingAllowed] = useState(false);
  const [canShare] = useState(() =>
    canShareFile(new File([""], "card.mp4", { type: "video/mp4" }))
  );

  const isOwn = subject.kind === "post" && subject.isOwn;
  const allowText = allowed || isOwn;
  const color = CARD_COLORS[colorIndex] ?? CARD_COLORS[0];
  const style = styles[styleIndex] ?? styles[0];
  const needsMedia = style.id === "gif" && !media;
  const shareUrl = new URL(
    sharePath(subject),
    window.location.origin
  ).toString();
  const shareText =
    subject.kind === "word"
      ? [
          wordResult(subject),
          "",
          ...subject.marks.map((row) =>
            row.map((mark) => MARK_EMOJI[mark]).join("")
          ),
          "",
        ].join("\n")
      : "";

  const cards = useMemo(() => {
    if (!kit) {
      return null;
    }
    const content = describe(subject, allowText);
    return styles.map((item) => createCard(kit, item.id, color, content, media));
  }, [kit, subject, allowText, styles, color, media]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      window.clearTimeout(copiedTimerRef.current);
    },
    []
  );
  useEffect(() => () => media?.close(), [media]);

  /** Qualquer mudanca no card joga fora o video ja gravado. */
  function resetVideo() {
    abortRef.current?.abort();
    setVideo({ step: "idle" });
    setErrorMessage(null);
  }

  function selectStyle(index: number) {
    if (index !== styleIndex) {
      setStyleIndex(index);
      setShowGifs(false);
      resetVideo();
    }
  }

  function handleScroll() {
    const rail = railRef.current;
    if (!rail) {
      return;
    }
    const middle = rail.scrollLeft + rail.clientWidth / 2;
    let nearest = 0;
    let best = Infinity;
    Array.from(rail.children).forEach((child, index) => {
      const element = child as HTMLElement;
      const distance = Math.abs(
        element.offsetLeft + element.offsetWidth / 2 - middle
      );
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    selectStyle(nearest);
  }

  function scrollToStyle(index: number) {
    const rail = railRef.current;
    const child = rail?.children[index] as HTMLElement | undefined;
    if (rail && child) {
      rail.scrollTo({
        left: child.offsetLeft + child.offsetWidth / 2 - rail.clientWidth / 2,
        behavior: softScroll(),
      });
    }
  }

  async function applyMedia(load: () => Promise<Blob>) {
    resetVideo();
    setIsLoadingMedia(true);
    try {
      const blob = await load();
      if (blob.size > MAX_MEDIA_BYTES) {
        setErrorMessage("Esse arquivo passa de 15 MB. Tente um menor.");
        return;
      }
      setMedia(await loadCardMedia(blob));
      setShowGifs(false);
    } catch {
      setErrorMessage("Esse arquivo não abriu. Tente outra foto ou GIF.");
    } finally {
      setIsLoadingMedia(false);
    }
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      void applyMedia(async () => file);
    }
  }

  function handleGif(gif: SelectedGiphyGif) {
    void applyMedia(async () => {
      const response = await fetch(gif.url);
      if (!response.ok) {
        throw new Error("GIF download failed");
      }
      return response.blob();
    });
  }

  async function handleAllowedChange(next: boolean) {
    if (subject.kind !== "post") {
      return;
    }
    setAllowed(next);
    setIsSavingAllowed(true);
    setErrorMessage(null);
    try {
      const result = await setPostExternalShareAction({
        postId: subject.post.id,
        allow: next,
      });
      if (!result.ok) {
        setAllowed(!next);
        setErrorMessage(result.error ?? "Não foi possível mudar a permissão.");
        return;
      }
      router.refresh();
    } catch {
      setAllowed(!next);
      setErrorMessage("Sem conexão. A permissão não mudou.");
    } finally {
      setIsSavingAllowed(false);
    }
  }

  async function shareFile(file: File) {
    try {
      await navigator.share({ files: [file] });
      onClose();
    } catch (error) {
      // Fechar a folha do sistema nao e erro: o video continua pronto.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setErrorMessage(
          "O aparelho não abriu a lista de apps. Baixa o arquivo e posta por lá."
        );
      }
    }
  }

  async function makeVideo(then: "share" | "download") {
    if (video.step === "ready") {
      if (then === "share") {
        await shareFile(video.file);
      } else {
        download(video.file);
      }
      return;
    }
    const card = cards?.[styleIndex];
    if (!card) {
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setErrorMessage(null);
    setVideo({ step: "recording", progress: 0 });
    try {
      const file = await recordCard(card, `grupinho-${style.id}`, {
        signal: controller.signal,
        onProgress: (progress) => {
          if (!controller.signal.aborted) {
            setVideo({ step: "recording", progress });
          }
        },
      });
      if (controller.signal.aborted) {
        return;
      }
      setVideo({ step: "ready", file });
      if (file.type.startsWith("image/")) {
        showToast("Este navegador não grava vídeo. Saiu uma imagem.", "idle");
      }
      // Sem toque recente o navegador recusa abrir o app; ai o botao espera.
      if (then === "download") {
        download(file);
      } else if (navigator.userActivation?.isActive && canShareFile(file)) {
        await shareFile(file);
      }
    } catch {
      if (!controller.signal.aborted) {
        setVideo({ step: "idle" });
        setErrorMessage("O vídeo não saiu. Tente de novo.");
      }
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareText + shareUrl);
      setCopied(true);
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(
        () => setCopied(false),
        COPIED_MS
      );
    } catch {
      setErrorMessage("O navegador não deixou copiar.");
    }
  }

  const isRecording = video.step === "recording";
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedMessage = encodeURIComponent(shareText + shareUrl);
  const networks = [
    { name: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodedMessage}` },
    {
      name: "linkedin",
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    { name: "x", label: "X", href: `https://x.com/intent/post?text=${encodedMessage}` },
  ] as const;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        title={TITLES[subject.kind]}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
      >
        <ShareKitSource onReady={setKit} onError={() => setFailed(true)} />
        <div className="space-y-3">
          {cards ? (
            <div
              ref={railRef}
              onScroll={handleScroll}
              role="group"
              aria-label="Estilo do card"
              className="relative -mx-4 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-[calc(50%-5rem)] py-1"
            >
              {cards.map((card, index) => (
                <button
                  key={styles[index]?.id}
                  type="button"
                  aria-label={styles[index]?.label}
                  aria-pressed={index === styleIndex}
                  onClick={() => scrollToStyle(index)}
                  className={cn(
                    "w-48 shrink-0 snap-center overflow-hidden rounded-2xl outline-none transition-[transform,opacity] focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transition-none",
                    index !== styleIndex && "scale-90 opacity-60"
                  )}
                >
                  <CardPreview
                    card={card}
                    playing={index === styleIndex && !isRecording}
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex h-[21.75rem] items-center justify-center">
              {failed ? (
                <p className="px-6 text-center">
                  O card não abriu neste navegador. O link funciona.
                </p>
              ) : (
                <EyesLoader label="Montando o card" className="w-24 text-brand-blue" />
              )}
            </div>
          )}

          <p aria-live="polite" className="text-center text-[0.9375rem] font-bold">
            {style.label}
          </p>

          <div
            role="group"
            aria-label={
              subject.kind === "member" ? "Cor da carteirinha" : "Cor do card"
            }
            className="flex justify-center gap-1"
          >
            {CARD_COLORS.map((item, index) => (
              <button
                key={item.name}
                type="button"
                aria-label={item.name}
                aria-pressed={index === colorIndex}
                onClick={() => {
                  setColorIndex(index);
                  resetVideo();
                }}
                className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                <span
                  className={cn(
                    "size-7 rounded-full border border-input",
                    index === colorIndex &&
                      "ring-2 ring-foreground ring-offset-3 ring-offset-popover"
                  )}
                  style={{ background: `var(--brand-${item.background})` }}
                />
              </button>
            ))}
          </div>

          {style.id === "gif" ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  loading={isLoadingMedia}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus aria-hidden="true" />
                  Do aparelho
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={isLoadingMedia}
                  aria-expanded={showGifs}
                  onClick={() => setShowGifs((current) => !current)}
                >
                  <Search aria-hidden="true" />
                  Buscar GIF
                </Button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                aria-label="Foto ou GIF do card"
                className="hidden"
                onChange={handleFile}
              />
              {showGifs ? (
                <GifPicker
                  onSelect={handleGif}
                  onClose={() => setShowGifs(false)}
                />
              ) : null}
            </div>
          ) : null}

          {isOwn ? (
            <div className="flex items-center gap-4 rounded-xl bg-muted px-4 py-3">
              <div className="flex-1 text-sm">
                <label htmlFor="share-allowed" className="font-bold">
                  Deixar compartilhar fora
                </label>
                <p id="share-allowed-hint" className="text-muted-foreground">
                  {allowed
                    ? "Quem é membro leva o texto com o seu nome, e o link mostra o post. Se desligar, o que já saiu não volta."
                    : "Só você leva este texto. O link não mostra o que você escreveu."}
                </p>
              </div>
              <Switch
                id="share-allowed"
                aria-describedby="share-allowed-hint"
                checked={allowed}
                disabled={isSavingAllowed}
                onCheckedChange={(next) => void handleAllowedChange(next)}
              />
            </div>
          ) : subject.kind === "post" && !allowed ? (
            <p className="rounded-xl bg-muted px-4 py-3 text-sm">
              {subject.post.author.displayName ?? "Quem escreveu"} não liberou o
              texto para fora. O card e o link saem só com o tópico.
            </p>
          ) : null}

          {errorMessage ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {isRecording ? (
            <div className="relative flex h-12 items-center justify-center gap-3 overflow-hidden rounded-xl bg-muted font-bold">
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-full origin-left bg-accent transition-transform"
                style={{ transform: `scaleX(${video.progress})` }}
              />
              <Eyes
                mood="searching"
                animated
                className="relative w-9 text-brand-blue"
              />
              <span className="relative tabular-nums" aria-hidden="true">
                Gravando {Math.round(video.progress * 100)}%
              </span>
              <span role="status" className="sr-only">
                Gravando o vídeo
              </span>
            </div>
          ) : (
            <Button
              type="button"
              className="h-12 w-full text-base"
              disabled={!cards || needsMedia || isLoadingMedia}
              onClick={() => void makeVideo(canShare ? "share" : "download")}
            >
              {canShare ? (
                <Share aria-hidden="true" />
              ) : (
                <Download aria-hidden="true" />
              )}
              {!canShare
                ? "Baixar para postar"
                : video.step === "ready"
                  ? "Pronto. Escolher o app"
                  : "Postar no Instagram e afins"}
            </Button>
          )}

          <div className="flex gap-1">
            {networks.map((network) => (
              <a
                key={network.name}
                href={network.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Mandar o link no ${network.label}`}
                className={shortcutClasses}
              >
                <Shortcut
                  label={network.label}
                  icon={<NetworkIcon name={network.name} className="size-5" />}
                />
              </a>
            ))}
            {canShare ? (
              <button
                type="button"
                disabled={!cards || needsMedia || isRecording}
                onClick={() => void makeVideo("download")}
                className={cn(shortcutClasses, "disabled:opacity-50")}
              >
                <Shortcut
                  label="Baixar"
                  icon={<Download className="size-5" aria-hidden="true" />}
                />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void handleCopy()}
              className={shortcutClasses}
            >
              <Shortcut
                label={
                  copied ? "Copiado" : shareText ? "Copiar" : "Copiar link"
                }
                icon={
                  copied ? (
                    <Check className="check-draw size-5" aria-hidden="true" />
                  ) : (
                    <LinkIcon className="size-5" aria-hidden="true" />
                  )
                }
              />
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
