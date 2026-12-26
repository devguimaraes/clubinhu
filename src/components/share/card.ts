import {
  ASLEEP_EYE,
  EYE_PATH_RADIUS,
  EYE_SHAPES,
  HAPPY_EYE,
} from "@/components/brand/eyes";
import { pickEyesAvatar } from "@/components/brand/eyes-avatar";
import { CARD_STAGES } from "@/components/brand/member-card";
import {
  clamp01,
  type Context,
  drawLine,
  drawText,
  easeBack,
  easeOut,
  fitText,
} from "./canvas";
import type { BrandColor, ShareKit } from "./kit";
import type { LetterMark } from "@/modules/word-game/marks";
import type { CardMedia } from "./media";
import { createMemberArt } from "./member-card-art";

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
  { id: "carteirinha", label: "A carteirinha gira e carimba" },
] as const;
export const WORD_STYLES = [
  { id: "placar", label: "Os olhos contam como foi" },
] as const;
export type CardStyle =
  | (typeof POST_STYLES)[number]["id"]
  | (typeof WORD_STYLES)[number]["id"]
  | (typeof MEMBER_STYLES)[number]["id"];

export interface CardContent {
  quote: string;
  name: string;
  detail: string;
  /** Sorteia os olhos; nulo quando o autor nao aparece. */
  avatarSeed: string | null;
  /** So na carteirinha. */
  member?: { handle: string; niche?: string; since?: string };
  /** So no resultado do jogo: uma linha por tentativa, sem as letras. */
  marks?: readonly (readonly LetterMark[])[];
}

export interface ShareCard {
  draw: (context: Context, seconds: number) => void;
  /** Instante com tudo na tela, para previa parada e imagem. */
  stillAt: number;
}

/** Vai e volta sem emenda: o video repete em loop. */
const sway = (seconds: number, turns: number) =>
  Math.sin((seconds / CARD_SECONDS) * Math.PI * 2 * turns);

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
  picked: CardColor,
  content: CardContent,
  media: CardMedia | null
): ShareCard {
  const { colors, fonts, pieces } = kit;
  // Na carteirinha a cor escolhida e a dela, e o fundo contrasta.
  const stage = CARD_COLORS.find(
    (item) => item.background === CARD_STAGES[picked.background]
  );
  const color = style === "carteirinha" && stage ? stage : picked;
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
      mood?: "idle" | "awake" | "searching" | "happy" | "asleep";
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
      context.fillStyle = mood === "asleep" ? colors.tomato : "#ffffff";
      context.beginPath();
      context.arc(0, 0, inner, 0, Math.PI * 2);
      context.fill();
      if (mood === "happy" || mood === "asleep") {
        const scale = inner / EYE_PATH_RADIUS;
        context.scale(scale, scale);
        context.strokeStyle = colors.ink;
        context.lineWidth = mood === "happy" ? 13 : 9;
        context.lineCap = "round";
        context.stroke(new Path2D(mood === "happy" ? HAPPY_EYE : ASLEEP_EYE));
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

    placar: () => {
      const rows = content.marks ?? [];
      const columns = rows[0]?.length ?? 1;
      const block = fit({ width: INNER, height: 300, max: 116 });
      const space = {
        top: SAFE_TOP + 180 + block.height + 60,
        bottom: SAFE_BOTTOM - 130,
      };
      const cell = Math.min(INNER / columns, 190);
      const pitch = Math.min(
        cell * 0.74,
        (space.bottom - space.top) / Math.max(rows.length, 1)
      );
      const left = (CARD_WIDTH - cell * columns) / 2;
      const top = (space.top + space.bottom - pitch * rows.length) / 2;
      const radius = Math.min(cell * 0.215, pitch * 0.42);
      // Uma linha por vez, e sobra tempo para ler o placar inteiro.
      const step = Math.min(0.5, 2.6 / rows.length);
      return (context, seconds) => {
        const close = clamp01((seconds - 5.55) / 0.4);
        paintLogo(context, MARGIN, SAFE_TOP, 460);
        context.fillStyle = text;
        drawText(context, block, MARGIN, SAFE_TOP + 180);
        rows.forEach((marks, row) => {
          marks.forEach((mark, column) => {
            const since = seconds - 0.4 - row * step - column * 0.05;
            const open = easeOut(since / 0.3) * (1 - close);
            const lid = open * (mark === "miss" ? 0 : mark === "hit" ? 1 : 0.8);
            paintEyes(
              context,
              left + column * cell + (cell - radius * 4.077) / 2 + radius,
              top + (row + 0.5) * pitch,
              radius,
              {
                rim: text,
                mood:
                  lid < 0.05
                    ? "asleep"
                    : mark === "near"
                      ? "searching"
                      : "awake",
                lid,
              }
            );
          });
        });
        drawLine(
          context,
          content.detail,
          MARGIN,
          SAFE_BOTTOM - 20,
          INNER,
          700,
          60,
          fonts.body
        );
      };
    },

    carteirinha: () => {
      const block = fit({ width: INNER, height: 150, max: 132 });
      const art = createMemberArt(kit, picked.background, {
        name: content.name,
        handle: content.member?.handle ?? "",
        niche: content.member?.niche,
        since: content.member?.since,
      });
      const width = 650;
      const centerY = 1078;
      const peek = 300;

      return (context, seconds) => {
        art.paintStage(context, seconds, text, {
          x: CARD_WIDTH / 2,
          y: centerY - 130,
        });
        context.fillStyle = text;
        drawText(context, block, MARGIN, SAFE_TOP);

        // O Pauta sobe atras da carteirinha e se esconde antes de ela virar.
        const up =
          easeBack((seconds - 1.9) / 0.5) * (1 - easeOut((seconds - 4.7) / 0.3));
        if (up > 0) {
          const height = peek * 0.6375;
          const top = centerY - (width * art.ratio) / 2;
          context.drawImage(
            pieces.peek,
            CARD_WIDTH / 2 + 10,
            top + 14 - height * up,
            peek,
            height
          );
        }

        // Comeca pelo verso, vira, balanca e volta para o verso: loop sem corte.
        const arrive = easeBack(seconds / 1.4);
        const leave = clamp01((seconds - 5.1) / 0.9) ** 3;
        const rest = clamp01((seconds - 1) / 0.8) * (1 - clamp01((seconds - 4.6) / 0.5));
        const angle =
          (arrive - 1 + leave) * Math.PI + sway(seconds, 2) * 0.2 * rest;
        const blink = 1 - Math.abs(seconds - 3.4) / 0.12;
        art.paintCard(context, {
          x: CARD_WIDTH / 2,
          y: centerY + 10 * sway(seconds, 2) * rest,
          width,
          angle,
          look: Math.max(-1, Math.min(1, sway(seconds, 2) * 1.6)),
          lid: 1 - clamp01(blink),
          stamp: clamp01((seconds - 1.5) / 0.22),
        });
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
