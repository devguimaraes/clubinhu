import type { VideoCodec } from "mediabunny";
import { CARD_HEIGHT, CARD_SECONDS, CARD_WIDTH, type ShareCard } from "./card";

const FPS = 30;

export interface RecordOptions {
  signal: AbortSignal;
  /** De 0 a 1. */
  onProgress: (progress: number) => void;
}

/** H.264 e o unico formato que Instagram, WhatsApp, LinkedIn e X aceitam. */
const CODEC: VideoCodec = "avc";

/**
 * Grava o card no proprio aparelho. Nada sobe para o servidor. Sem H.264 no
 * navegador, devolve uma imagem do momento em que tudo esta na tela.
 */
export async function recordCard(
  card: ShareCard,
  fileName: string,
  { signal, onProgress }: RecordOptions
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    throw new Error("Canvas 2D is not available");
  }

  const {
    BufferTarget,
    canEncodeVideo,
    CanvasSource,
    Mp4OutputFormat,
    Output,
    Quality,
  } = await import("mediabunny");
  const quality = new Quality("high");
  const canRecord = await canEncodeVideo(CODEC, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    frameRate: FPS,
    quality,
  });
  signal.throwIfAborted();

  if (!canRecord) {
    card.draw(context, card.stillAt);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!blob) {
      throw new Error("Failed to export card image");
    }
    return new File([blob], `${fileName}.png`, { type: "image/png" });
  }

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const source = new CanvasSource(canvas, { codec: CODEC, quality });
  output.addVideoTrack(source, { frameRate: FPS });

  try {
    await output.start();
    const total = CARD_SECONDS * FPS;
    for (let frame = 0; frame < total; frame += 1) {
      signal.throwIfAborted();
      card.draw(context, frame / FPS);
      await source.add(frame / FPS, 1 / FPS);
      if (frame % 6 === 0) {
        onProgress(frame / total);
        // Devolve a vez para a tela pintar o progresso e aceitar o cancelar.
        await new Promise((resolve) => window.setTimeout(resolve));
      }
    }
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  }

  if (!target.buffer) {
    throw new Error("Failed to build card video");
  }
  onProgress(1);
  return new File([target.buffer], `${fileName}.mp4`, { type: "video/mp4" });
}
