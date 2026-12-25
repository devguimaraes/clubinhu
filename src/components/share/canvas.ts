/** Ferramentas de desenho comuns aos cards de compartilhar. */

export type Context = CanvasRenderingContext2D;

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const easeOut = (value: number) => 1 - (1 - clamp01(value)) ** 3;
/** Passa um pouco do ponto e volta. */
export const easeBack = (value: number) => {
  const x = clamp01(value) - 1;
  return 1 + 2.4 * x ** 3 + 1.4 * x ** 2;
};
interface TextWord {
  text: string;
  x: number;
  line: number;
}
export interface TextBlock {
  font: string;
  lineHeight: number;
  height: number;
  words: TextWord[];
}

function breakLongWord(context: Context, word: string, maxWidth: number) {
  const parts: string[] = [];
  let part = "";
  for (const char of word) {
    if (part !== "" && context.measureText(part + char).width > maxWidth) {
      parts.push(part);
      part = "";
    }
    part += char;
  }
  return [...parts, part];
}

/** Maior corpo que cabe na caixa, com a posicao de cada palavra. */
export function fitText(
  context: Context,
  text: string,
  family: string,
  box: { width: number; height: number; max: number }
): TextBlock {
  for (let size = box.max; ; size -= 4) {
    const font = `800 ${size}px ${family}`;
    const lineHeight = size * 1.08;
    const isLast = size <= 36;
    context.font = font;
    const space = context.measureText(" ").width;
    const source = text.split(" ");
    const isTooWide = source.some(
      (word) => context.measureText(word).width > box.width
    );
    if (isTooWide && !isLast && size > 64) {
      continue;
    }
    const words: TextWord[] = [];
    let line = 0;
    let x = 0;
    for (const word of source.flatMap((item) =>
      breakLongWord(context, item, box.width)
    )) {
      const width = context.measureText(word).width;
      if (x > 0 && x + width > box.width) {
        line += 1;
        x = 0;
      }
      words.push({ text: word, x, line });
      x += width + space;
    }
    const height = (line + 1) * lineHeight;
    if (height <= box.height || isLast) {
      return { font, lineHeight, height, words };
    }
  }
}

export function drawText(
  context: Context,
  block: TextBlock,
  x: number,
  y: number,
  alphaOf?: (index: number) => number
) {
  context.save();
  context.font = block.font;
  context.textBaseline = "alphabetic";
  block.words.forEach((word, index) => {
    context.globalAlpha = alphaOf ? alphaOf(index) : 1;
    context.fillText(
      word.text,
      x + word.x,
      y + (word.line + 0.79) * block.lineHeight
    );
  });
  context.restore();
}

/** Uma linha que encolhe em vez de vazar. */
export function drawLine(
  context: Context,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  weight: number,
  size: number,
  family: string
) {
  context.font = `${weight} ${size}px ${family}`;
  const width = context.measureText(text).width;
  if (width > maxWidth) {
    context.font = `${weight} ${Math.max(20, (size * maxWidth) / width)}px ${family}`;
  }
  context.fillText(text, x, y, maxWidth);
}
