import { EYE_PATH_RADIUS, EYE_SHAPES, HAPPY_EYE } from "@/components/brand/eyes";
import { pickEyesAvatar } from "@/components/brand/eyes-avatar";
import { GUILLOCHE } from "@/components/brand/member-card";
import type { BrandColor, ShareKit } from "./kit";
import type { CardMedia } from "./media";

/** Formato dos stories. */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;
export const CARD_SECONDS = 6;

/** Faixas que o Instagram cobre com nome, resposta e botoes. */
const SAFE_TOP = 240;
const SAFE_BOTTOM = 1600;
const MARGIN = 90;
const INNER = CARD_WIDTH - MARGIN * 2;

export const CARD_COLORS = [
  { name: "Tomate", background: "tomato", text: "light" },
  { name: "Azul", background: "blue", text: "dark" },
  { name: "Nanquim", background: "ink", text: "light" },
  { name: "Amarelo", background: "yellow", text: "dark" },
] as const satisfies readonly {
  name: string;
  background: BrandColor;
  text: "light" | "dark";
}[];
export type CardColor = (typeof CARD_COLORS)[number];

export const POST_STYLES = [
  { id: "frase", label: "A frase acende" },
  { id: "pauta", label: "O Pauta entrega" },
  { id: "olhos", label: "Os olhos reparam" },
  { id: "gif", label: "Com a sua foto ou GIF" },
] as const;
export const MEMBER_STYLES = [
  { id: "carteirinha", label: "O Pauta segura a carteirinha" },
] as const;
export type CardStyle =
  | (typeof POST_STYLES)[number]["id"]
  | (typeof MEMBER_STYLES)[number]["id"];

export interface CardContent {
  quote: string;
  name: string;
  detail: string;
  /** Sorteia os olhos; nulo quando o autor nao aparece. */
  avatarSeed: string | null;
  handle?: string;
}

type Context = CanvasRenderingContext2D;

export interface ShareCard {
  draw: (context: Context, seconds: number) => void;
  /** Instante com tudo na tela, para previa parada e imagem. */
  stillAt: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (value: number) => 1 - (1 - clamp01(value)) ** 3;
/** Passa um pouco do ponto e volta. */
const easeBack = (value: number) => {
  const x = clamp01(value) - 1;
  return 1 + 2.4 * x ** 3 + 1.4 * x ** 2;
};
/** Vai e volta sem emenda: o video repete em loop. */
const sway = (seconds: number, turns: number) =>
  Math.sin((seconds / CARD_SECONDS) * Math.PI * 2 * turns);

interface TextWord {
  text: string;
  x: number;
  line: number;
}
interface TextBlock {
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
function fitText(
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

function drawText(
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
function drawLine(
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

function drawCover(
  context: Context,
  media: CardMedia,
  seconds: number,
  box: { x: number; y: number; width: number; height: number }
) {
  const scale = Math.max(box.width / media.width, box.height / media.height);
  const width = media.width * scale;
  const height = media.height * scale;
  context.save();
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  context.drawImage(
    media.frameAt(seconds),
    box.x + (box.width - width) / 2,
    box.y + (box.height - height) / 2,
    width,
    height
  );
  context.restore();
}

export function createCard(
  kit: ShareKit,
  style: CardStyle,
  color: CardColor,
  content: CardContent,
  media: CardMedia | null
): ShareCard {
  const { colors, fonts, pieces } = kit;
  const background = colors[color.background];
  const text = color.text === "light" ? "#ffffff" : colors.ink;
  const logo = color.text === "light" ? pieces.logoLight : pieces.logoDark;

  const ruler = document.createElement("canvas").getContext("2d");
  if (!ruler) {
    throw new Error("Canvas 2D is not available");
  }
  const fit = (box: { width: number; height: number; max: number }) =>
    fitText(ruler, content.quote, fonts.heading, box);

  function paintLogo(context: Context, x: number, y: number, width: number) {
    context.drawImage(logo, x, y, width, (width * 211) / 931);
  }

  function paintEyes(
    context: Context,
    x: number,
    y: number,
    radius: number,
    options: {
      rim: string;
      mood?: "idle" | "awake" | "searching" | "happy";
      look?: number;
      lid?: number;
    }
  ) {
    const { rim, mood = "idle", look, lid } = options;
    const inner = radius * 0.78;
    [0, 1].forEach((side) => {
      context.save();
      context.translate(x + side * radius * 2.077, y);
      context.fillStyle = rim;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#ffffff";
      context.beginPath();
      context.arc(0, 0, inner, 0, Math.PI * 2);
      context.fill();
      if (mood === "happy") {
        const scale = inner / EYE_PATH_RADIUS;
        context.scale(scale, scale);
        context.strokeStyle = colors.ink;
        context.lineWidth = 13;
        context.lineCap = "round";
        context.stroke(new Path2D(HAPPY_EYE));
      } else {
        const shape = EYE_SHAPES[mood][side === 0 ? 0 : 1];
        const open = lid ?? shape.open;
        context.clip();
        context.fillStyle = colors.ink;
        context.beginPath();
        context.arc(
          inner * (look ?? shape.look[0]),
          inner * shape.look[1],
          inner * shape.pupil,
          0,
          Math.PI * 2
        );
        context.fill();
        if (open < 1) {
          context.fillStyle = colors.tomato;
          context.fillRect(
            -inner,
            -inner,
            inner * 2,
            inner * 2 * (1 - open)
          );
        }
      }
      context.restore();
    });
  }

  function paintAuthor(context: Context, y: number, seconds: number) {
    const radius = 66;
    const picked = content.avatarSeed ? pickEyesAvatar(content.avatarSeed) : null;
    const fill = picked
      ? colors[picked.background.replace("bg-brand-", "") as BrandColor]
      : colors.ink;
    context.save();
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.arc(MARGIN + radius, y, radius + 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = fill;
    context.beginPath();
    context.arc(MARGIN + radius, y, radius, 0, Math.PI * 2);
    context.fill();
    const eye = 24;
    paintEyes(context, MARGIN + radius - eye * 1.04, y, eye, {
      rim: "#ffffff",
      mood: picked?.mood ?? "idle",
      lid: picked ? undefined : 0.12 + 0.2 * clamp01(sway(seconds, 1)),
    });
    context.fillStyle = text;
    const x = MARGIN + radius * 2 + 34;
    const width = CARD_WIDTH - MARGIN - x;
    drawLine(context, content.name, x, y - 6, width, 700, 52, fonts.body);
    drawLine(context, content.detail, x, y + 50, width, 500, 42, fonts.body);
    context.restore();
  }

  function fillBackground(context: Context) {
    context.fillStyle = background;
    context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  }

  const painters: Record<CardStyle, () => ShareCard["draw"]> = {
    frase: () => {
      const block = fit({ width: INNER, height: 860, max: 128 });
      // Acende em ate 3 s e deixa pelo menos 2 s para ler inteira.
      const step = Math.min(0.16, 2.8 / block.words.length);
      const top = SAFE_TOP + 200 + (980 - block.height) / 2;
      return (context, seconds) => {
        const fade = clamp01((CARD_SECONDS - seconds) / 0.35);
        paintLogo(context, MARGIN, SAFE_TOP, 460);
        drawText(
          context,
          block,
          MARGIN,
          top,
          (index) =>
            0.28 + 0.72 * clamp01((seconds - 0.15 - index * step) / 0.25) * fade
        );
        paintAuthor(context, SAFE_BOTTOM - 74, seconds);
      };
    },

    pauta: () => {
      const padding = 64;
      const block = fit({ width: INNER - padding * 2, height: 500, max: 112 });
      const height = block.height + padding * 2;
      return (context, seconds) => {
        paintLogo(context, MARGIN, SAFE_TOP, 460);
        const enter = easeBack(seconds / 0.7);
        const out = clamp01((CARD_SECONDS - seconds) / 0.3);
        const y = SAFE_TOP + 190;
        context.save();
        context.globalAlpha = Math.min(clamp01(seconds / 0.25), out);
        context.translate(0, (1 - enter) * 340);
        context.fillStyle = "#ffffff";
        context.beginPath();
        context.roundRect(MARGIN, y, INNER, height, 60);
        context.fill();
        // Bico do balao, apontado para o Pauta.
        context.beginPath();
        context.moveTo(700, y + height - 4);
        context.lineTo(820, y + height - 4);
        context.lineTo(790, y + height + 62);
        context.closePath();
        context.fill();
        context.fillStyle = colors.ink;
        drawText(context, block, MARGIN + padding, y + padding);
        context.restore();
        context.save();
        context.globalAlpha = Math.min(clamp01((seconds - 0.35) / 0.25), out);
        paintAuthor(context, y + height + 160, seconds);
        context.restore();

        // Cabe abaixo do autor mesmo com o balao no tamanho maximo.
        const width = 540;
        context.save();
        context.translate(760, 1960 - 14 * Math.abs(sway(seconds, 3)));
        context.rotate((sway(seconds, 3) * 3.5 * Math.PI) / 180);
        context.drawImage(
          pieces.courier,
          -width / 2,
          -width * 1.136,
          width,
          width * 1.136
        );
        context.restore();
      };
    },

    olhos: () => {
      const block = fit({ width: INNER, height: 440, max: 116 });
      return (context, seconds) => {
        paintLogo(context, MARGIN, SAFE_TOP, 460);
        // Dois olhares por volta e uma piscada curta antes de repetir.
        const look = Math.max(-0.5, Math.min(0.5, sway(seconds, 2) * 1.6));
        const blink = 1 - Math.abs(seconds - 5.2) / 0.12;
        const radius = INNER / 4.077;
        paintEyes(context, MARGIN + radius, 650, radius, {
          rim: text,
          mood: "searching",
          look,
          lid: 0.72 * (1 - clamp01(blink)),
        });
        context.fillStyle = text;
        drawText(context, block, MARGIN, 930 + (440 - block.height) / 2);
        paintAuthor(context, SAFE_BOTTOM - 74, seconds);
      };
    },

    gif: () => {
      const height = 1080;
      const block = fit({ width: INNER, height: 300, max: 96 });
      return (context, seconds) => {
        if (media) {
          drawCover(context, media, seconds, {
            x: 0,
            y: 0,
            width: CARD_WIDTH,
            height,
          });
        } else {
          context.fillStyle = colors.sky;
          context.fillRect(0, 0, CARD_WIDTH, height);
          context.fillStyle = colors.ink;
          context.textAlign = "center";
          context.font = `700 64px ${fonts.body}`;
          context.fillText("Sua foto ou GIF", CARD_WIDTH / 2, height / 2);
          context.textAlign = "start";
        }
        context.fillStyle = text;
        drawText(context, block, MARGIN, height + 64);
        paintAuthor(context, height + 460, seconds);
        paintLogo(context, MARGIN, 1660, 300);
      };
    },

    carteirinha: () => {
      const block = fit({ width: INNER, height: 150, max: 128 });
      const guilloche = new Path2D(GUILLOCHE);
      const paw = new Path2D(
        "M4 0H56V22C56 32 42 34 39 24C37 36 23 36 21 24C18 34 4 32 4 22Z"
      );
      const unit = INNER / 342;
      const field = (
        context: Context,
        label: string,
        value: string,
        y: number
      ) => {
        context.fillStyle = "#6b5d43";
        drawLine(context, label, 124, y, 202, 500, 12, fonts.body);
        context.fillStyle = "#2b4a9b";
        drawLine(context, value, 124, y + 23, 202, 600, 25, fonts.handwriting);
        context.fillStyle = "#c2b08a";
        context.fillRect(124, y + 30, 202, 1);
      };

      return (context, seconds) => {
        paintLogo(context, MARGIN, SAFE_TOP, 460);
        context.fillStyle = text;
        drawText(context, block, MARGIN, SAFE_TOP + 160);

        const enter = easeBack(seconds / 0.8);
        context.save();
        context.translate(CARD_WIDTH / 2, 1290 + (1 - enter) * 900);
        context.rotate((sway(seconds, 3) * 2.4 * Math.PI) / 180);
        context.scale(unit, unit);
        context.translate(-171, -108);
        const peek = 232;
        context.drawImage(pieces.peek, 55, 3 - peek * 0.6375, peek, peek * 0.6375);

        context.shadowColor = "rgb(28 24 48 / 0.3)";
        context.shadowBlur = 40;
        context.shadowOffsetY = 20;
        context.fillStyle = colors.paper;
        context.beginPath();
        context.roundRect(0, 0, 342, 216, 14);
        context.fill();
        context.shadowColor = "transparent";

        context.save();
        context.clip();
        context.globalAlpha = 0.35;
        context.strokeStyle = colors.blue;
        context.lineWidth = 0.6;
        context.stroke(guilloche);
        context.restore();

        context.drawImage(pieces.logoDark, 16, 13, 116, 26.3);
        context.fillStyle = colors.ink;
        context.textAlign = "right";
        drawLine(
          context,
          "Carteirinha de membro",
          326,
          30,
          180,
          600,
          12,
          fonts.body
        );
        context.textAlign = "start";

        context.fillStyle = "#ffffff";
        context.fillRect(16, 54, 92, 114);
        context.fillStyle = colors.sky;
        context.fillRect(20, 58, 84, 106);
        context.save();
        context.beginPath();
        context.rect(20, 58, 84, 106);
        context.clip();
        context.fillStyle = colors.blue;
        context.beginPath();
        context.arc(62, 104, 27, 0, Math.PI * 2);
        context.fill();
        context.fill(
          new Path2D("M22 168C22 142 40 134 62 134C84 134 102 142 102 168Z")
        );
        context.restore();
        const blink = 1 - Math.abs(seconds - 3.4) / 0.12;
        paintEyes(context, 50.3, 102.5, 11.3, {
          rim: "#ffffff",
          mood: "searching",
          look: Math.max(-0.5, Math.min(0.5, sway(seconds, 2) * 1.6)),
          lid: 0.72 * (1 - clamp01(blink)),
        });

        field(context, "Nome", content.name, 66);
        field(context, "Arroba", `@${content.handle ?? ""}`, 113);
        context.fillStyle = "#6b5d43";
        drawLine(
          context,
          "Pessoal e sem palestrinha.",
          16,
          204,
          200,
          500,
          12,
          fonts.body
        );

        // O carimbo bate depois que a carteirinha chega.
        const hit = clamp01((seconds - 1.2) / 0.22);
        if (hit > 0) {
          const scale = 2.4 - 1.4 * easeOut(hit);
          context.save();
          context.globalAlpha = hit;
          context.globalCompositeOperation = "multiply";
          context.translate(289, 167);
          context.rotate((-14 * Math.PI) / 180);
          context.scale(scale, scale);
          context.drawImage(pieces.stamp, -41, -41, 82, 82);
          context.restore();
        }

        context.fillStyle = "#5b76d6";
        [44, 264].forEach((x) => {
          context.save();
          context.translate(x, -4);
          context.scale(34 / 60, 34 / 60);
          context.fill(paw);
          context.restore();
        });
        context.restore();
      };
    },
  };

  const paint = painters[style]();
  return {
    stillAt: 4.4,
    draw: (context, seconds) => {
      context.save();
      fillBackground(context);
      context.fillStyle = text;
      paint(context, seconds);
      context.restore();
    },
  };
}
