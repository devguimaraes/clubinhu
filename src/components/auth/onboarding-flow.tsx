"use client";

import Link from "@/components/link";
import { Check, Share2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { checkHandleAction, upsertProfileAction } from "@/app/(club)/actions";
import {
  EntryHeading,
  EntryIntro,
  EntryScreen,
  PAPER_BUTTON,
} from "@/components/auth/entry-screen";
import { FormError } from "@/components/auth/form-error";
import { ShareButton } from "@/components/share/share-button";
import { chipClasses, SegmentPicker } from "@/components/club/segment-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PROFILE_NICHE_LABELS,
  PROFILE_NICHES,
  type ProfileNiche,
  type Segment,
} from "@/db/constants";
import { suggestHandle } from "@/lib/handle";
import { cn } from "@/lib/utils";

const CHECK_DELAY_MS = 350;
const HANDLE_MIN = 3;

type HandleStatus = "unknown" | "free" | "taken";

export interface OnboardingFlowProps {
  /** Existe assim que a carteirinha e carimbada. */
  profile: {
    displayName: string;
    handle: string;
    avatarUrl: string | null;
    niche: ProfileNiche;
    /** Mes e ano da entrada. */
    since: string;
  } | null;
  defaultName: string;
  hasPinnedPost: boolean;
}

export function OnboardingFlow({
  profile,
  defaultName,
  hasPinnedPost,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<"name" | "area">("name");
  const [name, setName] = useState(defaultName);
  const [handle, setHandle] = useState(() => suggestHandle(defaultName));
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("unknown");
  const [niche, setNiche] = useState<ProfileNiche | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [bio, setBio] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [stamping, setStamping] = useState(false);
  const [isPending, startTransition] = useTransition();
  const handleEdited = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(handle);

  if (profile) {
    return (
      <EntryScreen
        tone="full"
        mood="happy"
        name={profile.displayName}
        handle={profile.handle}
        photoUrl={profile.avatarUrl ?? undefined}
        niche={PROFILE_NICHE_LABELS[profile.niche]}
        since={profile.since}
        stamped
        stamping={stamping}
      >
        <EntryIntro
          title="Carimbado. Pode entrar."
          text={
            hasPinnedPost ? (
              <p>Tem um post fixado esperando você se apresentar.</p>
            ) : null
          }
        />
        <div className="space-y-2.5">
          <Button size="lg" className={PAPER_BUTTON} asChild>
            <Link href="/feed">Entrar no Grupinho</Link>
          </Button>
          <ShareButton
            subject={{
              kind: "member",
              name: profile.displayName,
              handle: profile.handle,
              niche: PROFILE_NICHE_LABELS[profile.niche],
              since: profile.since,
            }}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-white font-semibold outline-none hover:bg-white/15 focus-visible:ring-[3px] focus-visible:ring-white"
          >
            <Share2 className="size-5" aria-hidden="true" />
            Compartilhar carteirinha
          </ShareButton>
        </div>
      </EntryScreen>
    );
  }

  async function verifyHandle(value: string): Promise<HandleStatus> {
    const result = await checkHandleAction(value);
    const status: HandleStatus = !result.ok
      ? "unknown"
      : result.data?.available
        ? "free"
        : "taken";
    // Ignora a resposta de um arroba que a pessoa ja trocou.
    if (latest.current === value) {
      setHandleStatus(status);
    }
    return status;
  }

  function changeHandle(value: string) {
    latest.current = value;
    setHandle(value);
    setHandleStatus("unknown");
    window.clearTimeout(timer.current);
    if (value.length >= HANDLE_MIN) {
      timer.current = window.setTimeout(
        () => void verifyHandle(value),
        CHECK_DELAY_MS
      );
    }
  }

  function submitName() {
    setError(null);
    window.clearTimeout(timer.current);
    startTransition(async () => {
      const status =
        handleStatus === "unknown" ? await verifyHandle(handle) : handleStatus;
      if (status === "unknown") {
        setError("Não deu para conferir o arroba agora. Tente de novo.");
      } else if (status === "free") {
        setStep("area");
      }
    });
  }

  function submitProfile() {
    setError(null);
    startTransition(async () => {
      const result = await upsertProfileAction({
        displayName: name.trim(),
        handle,
        niche,
        segments,
        bio: bio.trim() || null,
        avatarMediaId: null,
        instagramUrl: null,
        tiktokUrl: null,
        youtubeUrl: null,
        linkedinUrl: null,
        websiteUrl: null,
      });
      if (!result.ok) {
        setError(result.error ?? "A carteirinha não saiu. Tente de novo.");
        return;
      }
      setStamping(true);
    });
  }

  const handleError = handleStatus === "taken";

  return (
    <EntryScreen
      mood={isPending ? "searching" : "idle"}
      name={name.trim() || undefined}
      handle={handle || undefined}
      niche={niche ? PROFILE_NICHE_LABELS[niche] : undefined}
      // A cor dela so aparece na hora do selo.
      color="blue"
    >
      {step === "name" ? (
        <form
          action={submitName}
          className="flex flex-col gap-4"
        >
          <EntryHeading
            title="Quem é você?"
            text="Preencha e veja a carteirinha ficar pronta."
            step={2}
          />
          <FormError message={error} />
          <div className="space-y-2">
            <Label htmlFor="onboarding-name">Nome</Label>
            <Input
              id="onboarding-name"
              autoComplete="name"
              placeholder="Como te chamam"
              className="h-12"
              minLength={2}
              maxLength={60}
              required
              value={name}
              onChange={(event) => {
                const value = event.target.value;
                setName(value);
                if (!handleEdited.current) {
                  changeHandle(suggestHandle(value));
                }
              }}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="onboarding-handle">Arroba</Label>
              <span role="status" className="text-sm font-semibold">
                {handleStatus === "free" ? (
                  <span className="flex items-center gap-1 text-success-text">
                    <Check
                      className="size-4"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                    Livre
                  </span>
                ) : null}
              </span>
            </div>
            <div className="relative">
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-3.5 flex items-center text-muted-foreground"
              >
                @
              </span>
              <Input
                id="onboarding-handle"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="h-12 pl-8"
                minLength={HANDLE_MIN}
                maxLength={30}
                required
                value={handle}
                aria-invalid={handleError || undefined}
                aria-describedby="onboarding-handle-hint"
                onChange={(event) => {
                  handleEdited.current = true;
                  changeHandle(
                    event.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "")
                  );
                }}
              />
            </div>
            <p
              id="onboarding-handle-hint"
              role={handleError ? "alert" : undefined}
              className={cn(
                "text-sm",
                handleError ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {handleError
                ? "Esse já tem dono, ou não dá para usar. Tente outro."
                : "Pelo menos 3 caracteres: letras, números, hífen ou underline."}
            </p>
          </div>
          <Button
            type="submit"
            size="lg"
            loading={isPending}
            disabled={
              name.trim().length < 2 ||
              handle.length < HANDLE_MIN ||
              handleError
            }
          >
            Continuar
          </Button>
        </form>
      ) : (
        <form action={submitProfile} className="flex flex-col gap-4">
          <EntryHeading
            title="O que você faz?"
            text="É assim que os outros membros encontram você."
            step={3}
            back={{ onClick: () => setStep("name") }}
          />
          <FormError message={error} />
          <div role="group" aria-label="Área" className="flex flex-wrap gap-2">
            {PROFILE_NICHES.map((slug) => (
              <button
                key={slug}
                type="button"
                aria-pressed={niche === slug}
                onClick={() => setNiche(slug)}
                className={chipClasses}
              >
                {PROFILE_NICHE_LABELS[slug]}
              </button>
            ))}
          </div>
          <SegmentPicker value={segments} onValueChange={setSegments} />
          <div className="space-y-2">
            <Label htmlFor="onboarding-bio">
              Uma linha sobre você (opcional)
            </Label>
            <Input
              id="onboarding-bio"
              autoComplete="off"
              placeholder="Social media de marca pequena"
              className="h-12"
              maxLength={160}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
            />
          </div>
          <Button
            type="submit"
            size="lg"
            loading={isPending}
            disabled={niche === null}
          >
            Carimbar carteirinha
          </Button>
        </form>
      )}
    </EntryScreen>
  );
}
