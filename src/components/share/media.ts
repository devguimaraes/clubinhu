/** Foto ou GIF da pessoa, pronto para desenhar em qualquer instante do video. */
export interface CardMedia {
  width: number;
  height: number;
  frameAt: (seconds: number) => CanvasImageSource;
  close: () => void;
}

export const MAX_MEDIA_BYTES = 15 * 1024 * 1024;
/** Limites do GIF: acima disso o celular fica sem memoria. */
const MAX_FRAMES = 90;
const MAX_GIF_WIDTH = 720;

async function decodeGif(blob: Blob): Promise<CardMedia | null> {
  if (typeof ImageDecoder === "undefined") {
    return null;
  }
  const decoder = new ImageDecoder({
    data: await blob.arrayBuffer(),
    type: blob.type,
  });
  const frames: ImageBitmap[] = [];
  try {
    await decoder.tracks.ready;
    const total = decoder.tracks.selectedTrack?.frameCount ?? 1;
    if (total < 2) {
      return null;
    }
    const ends: number[] = [];
    let duration = 0;
    for (let index = 0; index < Math.min(total, MAX_FRAMES); index += 1) {
      const { image } = await decoder.decode({ frameIndex: index });
      const width = Math.min(MAX_GIF_WIDTH, image.displayWidth);
      frames.push(
        await createImageBitmap(image, {
          resizeWidth: width,
          resizeHeight: Math.max(
            1,
            Math.round((image.displayHeight * width) / image.displayWidth)
          ),
        })
      );
      duration += (image.duration ?? 100_000) / 1_000_000;
      ends.push(duration);
      image.close();
    }
    const first = frames[0]!;
    return {
      width: first.width,
      height: first.height,
      frameAt: (seconds) => {
        const position = duration > 0 ? seconds % duration : 0;
        const index = ends.findIndex((end) => position < end);
        return frames[Math.max(0, index)] ?? first;
      },
      close: () => frames.forEach((frame) => frame.close()),
    };
  } catch (error) {
    frames.forEach((frame) => frame.close());
    throw error;
  } finally {
    decoder.close();
  }
}

export async function loadCardMedia(blob: Blob): Promise<CardMedia> {
  if (blob.type === "image/gif") {
    // GIF que o navegador nao decodifica quadro a quadro entra parado.
    const animated = await decodeGif(blob).catch(() => null);
    if (animated) {
      return animated;
    }
  }
  const bitmap = await createImageBitmap(blob);
  return {
    width: bitmap.width,
    height: bitmap.height,
    frameAt: () => bitmap,
    close: () => bitmap.close(),
  };
}
