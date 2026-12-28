"use client";

function toBlob(
  canvas: HTMLCanvasElement,
  type: string
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
}

/**
 * Diminui a foto no aparelho quando ela passa do tamanho ou do peso. GIF fica
 * como veio, para nao perder a animacao. Se o navegador nao conseguir ler,
 * devolve o original e quem chamou decide se cabe.
 */
export async function shrinkImage(
  file: File,
  { maxSide, maxBytes }: { maxSide: number; maxBytes: number }
): Promise<File> {
  if (file.type === "image/gif") {
    return file;
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= maxBytes) {
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) {
      return file;
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    // PNG e WebP podem ter fundo transparente, que o JPEG perderia.
    let blob = await toBlob(
      canvas,
      file.type === "image/jpeg" ? "image/jpeg" : "image/webp"
    );
    if (blob && blob.size > maxBytes && blob.type !== "image/jpeg") {
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      blob = await toBlob(canvas, "image/jpeg");
    }
    return blob ? new File([blob], file.name, { type: blob.type }) : file;
  } finally {
    bitmap.close();
  }
}
