import {
  CARD,
  CARD_THEMES,
  type CardColor,
  cardNameSize,
  SEAL_CHECK,
  SEAL_SHAPE,
} from "@/components/brand/member-card";
import { EYE_SHAPES } from "@/components/brand/eyes";
import { type Context, drawLine, easeOut } from "./canvas";
import type { ShareKit } from "./kit";

/** Pontos do desenho por unidade da carteirinha: nitido no video de 1080 px. */
const DENSITY = 2.05;
/** O brilho e so cor borrada: menos resolucao resolve. */
const GLOW_DENSITY = 0.45;
/** Folga em volta da sombra pronta, em unidades da carteirinha. */
const SHADOW_PAD = 60;
/** Distancia do olho ate o cartao, em larguras do cartao. */
const PERSPECTIVE = 3.2;
/** Fatias do cartao de lado. De frente bastam poucas. */
const MAX_STRIPS = 170;
const MIN_STRIPS = 12;

export interface MemberArtContent {
  name: string;
  handle: string;
  niche?: string;
  since?: string;
}

export interface CardPose {
  /** Centro e largura no palco. */
  x: number;
  y: number;
  width: number;
  /** Giro em radianos. Entre 90 e 270 graus aparece o verso. */
  angle: number;
  /** Direcao do olhar, de -1 a 1. */
  look: number;
  /** Abertura das palpebras: 1 no normal, 0 fechada. */
  lid: number;
  /** Batida do selo, de 0 a 1. */
  stamp: number;
}

function createLayer(density: number, pad = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((CARD.width + pad * 2) * density);
  canvas.height = Math.round((CARD.height + pad * 2) * density);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas 2D is not available");
  }
  context.scale(density, density);
  context.translate(pad, pad);
  return { canvas, context };
}

/** Repete o desenho espelhado, uma metade para cada olho. */
function mirrored(context: Context, paint: () => void) {
  [1, -1].forEach((side) => {
    context.save();
    if (side === -1) {
      context.translate(CARD.width, 0);
      context.scale(-1, 1);
    }
    context.beginPath();
    context.rect(0, 0, CARD.width / 2, CARD.height);
    context.clip();
    paint();
    context.restore();
  });
}

/** A mesma carteirinha de `MemberCard`, desenhada no canvas e com giro em 3D. */
export function createMemberArt(
  { colors, fonts, pieces }: ShareKit,
  color: CardColor,
  content: MemberArtContent
) {
  const theme = CARD_THEMES[color];
  const paintOf = (token: (typeof theme.foil)[number]) =>
    token === "white" ? "#ffffff" : colors[token];
  const body = colors[color];
  const ink = paintOf(theme.text);
  const foil = [...theme.foil, theme.foil[0] ?? "white"].map(paintOf);
  const { width, height, eyes, ring, margin } = CARD;
  const [eyeX] = eyes.x;
  const right = width - margin;
  const seal = new Path2D(SEAL_SHAPE);
  const check = new Path2D(SEAL_CHECK);

  const face = createLayer(DENSITY);
  const light = createLayer(DENSITY);
  const rings = createLayer(DENSITY);
  const glow = createLayer(GLOW_DENSITY);
  const shadow = createLayer(GLOW_DENSITY, SHADOW_PAD);

  // Borrar custa caro: a sombra fica pronta uma vez so. O corpo e desenhado
  // fora do quadro para sobrar apenas a sombra dele.
  const outside = width * 3;
  shadow.context.shadowOffsetX = outside * GLOW_DENSITY;
  shadow.context.shadowColor = "rgb(28 24 48 / 0.45)";
  shadow.context.shadowBlur = 36 * GLOW_DENSITY;
  shadow.context.fillStyle = body;
  shadow.context.beginPath();
  shadow.context.roundRect(
    6 - outside,
    6,
    width - 12,
    height - 12,
    CARD.radius
  );
  shadow.context.fill();

  // Mascara dos aneis: fixa, so a cor gira por cima dela.
  mirrored(rings.context, () => {
    rings.context.lineWidth = ring.end - ring.start;
    for (let r = (ring.start + ring.end) / 2; r < height; r += ring.step) {
      rings.context.beginPath();
      rings.context.arc(eyeX, eyes.y, r, 0, Math.PI * 2);
      rings.context.stroke();
    }
  });
  const fade = rings.context.createLinearGradient(0, 0, 0, height);
  for (const [stop, alpha] of [
    [0, 0.55],
    [0.03, 0.55],
    [0.07, 0.16],
    [0.15, 0.16],
    [0.21, 1],
    [0.46, 1],
    [0.66, 0.2],
    [1, 0.2],
  ] as const) {
    fade.addColorStop(stop, `rgb(0 0 0 / ${alpha})`);
  }
  rings.context.globalCompositeOperation = "destination-in";
  rings.context.fillStyle = fade;
  rings.context.fillRect(0, 0, width, height);

  const nameSize = cardNameSize(content.name);
  const nameFont = `800 ${nameSize}px ${fonts.heading}`;
  face.context.font = nameFont;
  const nameLines = content.name.split(" ").reduce<string[]>((lines, word) => {
    const last = lines.at(-1);
    const joined = last === undefined ? word : `${last} ${word}`;
    return last !== undefined &&
      face.context.measureText(joined).width <= width - margin * 2
      ? [...lines.slice(0, -1), joined]
      : [...lines, word];
  }, []);

  function paintLight(spin: number) {
    const start = spin - Math.PI / 2;
    mirrored(glow.context, () => {
      const gradient = glow.context.createConicGradient(start, eyeX, eyes.y);
      foil.forEach((stop, index) =>
        gradient.addColorStop(index / (foil.length - 1), stop)
      );
      glow.context.fillStyle = gradient;
      glow.context.fillRect(0, 0, width, height);
    });
    const { context } = light;
    context.globalCompositeOperation = "copy";
    context.drawImage(glow.canvas, 0, 0, width, height);
    context.globalCompositeOperation = "destination-in";
    context.drawImage(rings.canvas, 0, 0, width, height);
  }

  /** Raios brancos do CD, que somem antes de chegar no nome. */
  function paintRays(target: Context, spin: number) {
    const { context } = glow;
    context.save();
    context.clearRect(0, 0, width, height);
    mirrored(context, () => {
      const gradient = context.createConicGradient(
        spin - Math.PI / 2,
        eyeX,
        eyes.y
      );
      for (const [stop, alpha] of [
        [0, 0],
        [0.05, 0],
        [0.12, 0.75],
        [0.19, 0],
        [0.5, 0],
        [0.6, 0.55],
        [0.68, 0],
        [1, 0],
      ] as const) {
        gradient.addColorStop(stop, `rgb(255 255 255 / ${alpha})`);
      }
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
    });
    const out = context.createLinearGradient(0, 0, 0, height);
    out.addColorStop(0.4, "#000000");
    out.addColorStop(0.74, "rgb(0 0 0 / 0)");
    context.globalCompositeOperation = "destination-in";
    context.fillStyle = out;
    context.fillRect(0, 0, width, height);
    context.restore();

    target.save();
    target.globalCompositeOperation = "soft-light";
    target.drawImage(glow.canvas, 0, 0, width, height);
    target.restore();
  }

  function paintEyes(context: Context, pose: CardPose, asleep: boolean) {
    const inner = eyes.r * (1 - eyes.rim);
    const shape = EYE_SHAPES.idle[0];
    eyes.x.forEach((x) => {
      context.save();
      context.translate(x, eyes.y);
      context.fillStyle = paintOf(theme.rim);
      context.beginPath();
      context.arc(0, 0, eyes.r, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(0, 0, inner, 0, Math.PI * 2);
      context.clip();
      context.fillStyle = asleep ? colors.tomato : "#ffffff";
      context.fillRect(-inner, -inner, inner * 2, inner * 2);
      if (asleep) {
        const scale = inner / 46;
        context.scale(scale, scale);
        context.strokeStyle = colors.ink;
        context.lineWidth = 9;
        context.lineCap = "round";
        context.stroke(new Path2D("M-24 4C-14 20 14 20 24 4"));
      } else {
        context.fillStyle = colors.ink;
        context.beginPath();
        context.arc(
          inner * (shape.look[0] * 0.4 + pose.look * 0.36),
          inner * shape.look[1],
          inner * shape.pupil,
          0,
          Math.PI * 2
        );
        context.fill();
        context.fillStyle = colors.tomato;
        context.fillRect(
          -inner,
          -inner,
          inner * 2,
          inner * 2 * (1 - shape.open * pose.lid)
        );
      }
      context.restore();
    });
  }

  function paintNames(context: Context) {
    const logo =
      theme.text === "white" ? pieces.logoLight : pieces.logoDark;
    context.drawImage(logo, margin, 38, 118, (118 * 211) / 931);
    context.fillStyle = ink;
    context.textAlign = "right";
    const badge = content.since
      ? ["Membro desde", content.since]
      : ["Carteirinha", "de membro"];
    badge.forEach((line, index) =>
      drawLine(context, line, right, 49.5 + index * 15.6, 120, 600, 12.5, fonts.body)
    );
    context.textAlign = "left";

    context.font = nameFont;
    const bottom = height - 24 - 44 - 6 - nameSize * 0.3;
    nameLines.forEach((line, index) =>
      context.fillText(
        line,
        margin,
        bottom - (nameLines.length - 1 - index) * nameSize * 0.95,
        width - margin * 2
      )
    );
    const top = content.niche ? height - 52 : height - 30;
    drawLine(context, `@${content.handle}`, margin, top, 210, 600, 16, fonts.body);
    if (content.niche) {
      drawLine(context, content.niche, margin, top + 21.6, 210, 500, 16, fonts.body);
    }
  }

  function paintSeal(context: Context, stamp: number) {
    if (stamp <= 0) {
      return;
    }
    const scale = (62 / 22) * (2.4 - 1.4 * easeOut(stamp));
    context.save();
    context.globalAlpha = stamp;
    context.translate(right - 23, height - 47);
    context.rotate((-10 * Math.PI) / 180);
    context.scale(scale, scale);
    context.translate(-12, -12);
    context.fillStyle = paintOf(theme.seal);
    context.fill(seal);
    context.strokeStyle = paintOf(theme.check);
    context.lineWidth = 2.3;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.stroke(check);
    context.restore();
  }

  function paintBackText(context: Context) {
    context.fillStyle = ink;
    context.font = `800 40px ${fonts.heading}`;
    ["Achou por aí?", "Devolve no", "grupinho."].forEach((line, index) =>
      context.fillText(line, margin, height - 146 + index * 38)
    );
    drawLine(
      context,
      "Pessoal e sem palestrinha.",
      margin,
      height - 34,
      width - margin * 2,
      500,
      16,
      fonts.body
    );
  }

  function paintFace(pose: CardPose, isBack: boolean) {
    const { context } = face;
    // Duas voltas de luz por volta do cartao: o loop fecha sem salto.
    const spin = 0.4 + pose.angle * 2;
    context.save();
    context.clearRect(0, 0, width, height);
    context.beginPath();
    context.roundRect(0, 0, width, height, CARD.radius);
    context.clip();
    context.fillStyle = body;
    context.fillRect(0, 0, width, height);

    paintLight(spin);
    context.globalAlpha = 0.8;
    context.drawImage(light.canvas, 0, 0, width, height);
    context.globalAlpha = 1;
    paintRays(context, spin);
    paintEyes(context, pose, isBack);
    if (isBack) {
      paintBackText(context);
    } else {
      paintNames(context);
      paintSeal(context, pose.stamp);
    }

    context.fillStyle = "rgb(0 0 0 / 0.45)";
    context.beginPath();
    context.roundRect(width / 2 - 25, 13, 50, 9, 4.5);
    context.fill();

    const lightX = width * (0.5 + Math.sin(pose.angle) * 1.4);
    const glare = context.createRadialGradient(lightX, 90, 0, lightX, 90, 360);
    glare.addColorStop(0, "rgb(255 255 255 / 0.6)");
    glare.addColorStop(1, "rgb(255 255 255 / 0)");
    context.globalCompositeOperation = "soft-light";
    context.fillStyle = glare;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "source-over";

    const rim = context.createConicGradient(-spin, width / 2, height / 2);
    foil.forEach((stop, index) =>
      rim.addColorStop(index / (foil.length - 1), stop)
    );
    context.strokeStyle = rim;
    context.lineWidth = 3.5;
    context.beginPath();
    context.roundRect(0, 0, width, height, CARD.radius);
    context.stroke();
    context.restore();
  }

  return {
    ratio: height / width,

    /** Aneis enormes no fundo, que crescem devagar a partir da carteirinha. */
    paintStage(
      context: Context,
      seconds: number,
      line: string,
      center: { x: number; y: number }
    ) {
      const step = 46;
      context.save();
      context.strokeStyle = line;
      context.lineWidth = 11;
      context.globalAlpha = 0.09;
      for (let r = ((seconds / 3) % 1) * step; r < 1_500; r += step) {
        context.beginPath();
        context.arc(center.x, center.y, r, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    },

    paintCard(context: Context, pose: CardPose) {
      const turn = Math.cos(pose.angle);
      const isBack = turn < 0;
      const angle = isBack ? pose.angle + Math.PI : pose.angle;
      paintFace(pose, isBack);

      const cardHeight = (pose.width * height) / width;
      const distance = pose.width * PERSPECTIVE;
      /** Posicao e escala de uma coluna do cartao girado. */
      const project = (column: number) => {
        const offset = (column / face.canvas.width - 0.5) * pose.width;
        const depth = distance / (distance + offset * Math.sin(angle));
        return { x: offset * Math.cos(angle) * depth, depth };
      };

      context.save();
      context.translate(pose.x, pose.y);

      const unit = pose.width / width;
      const shadowWidth = (width * Math.abs(turn) + SHADOW_PAD * 2) * unit;
      const shadowHeight = (height + SHADOW_PAD * 2) * unit;
      context.drawImage(
        shadow.canvas,
        -shadowWidth / 2,
        -shadowHeight / 2 + 22 * unit,
        shadowWidth,
        shadowHeight
      );

      // O canvas nao tem perspectiva: o cartao vai em fatias, cada uma na
      // escala da sua profundidade. Quanto mais de lado, mais fatias.
      const strips = Math.max(
        MIN_STRIPS,
        Math.ceil(Math.abs(Math.sin(angle)) * MAX_STRIPS)
      );
      const step = face.canvas.width / strips;
      for (let index = 0; index < strips; index += 1) {
        const from = project(index * step);
        const to = project((index + 1) * step);
        const stripHeight = cardHeight * ((from.depth + to.depth) / 2);
        context.drawImage(
          face.canvas,
          index * step,
          0,
          step,
          face.canvas.height,
          from.x,
          -stripHeight / 2,
          Math.max(0.5, to.x - from.x + 0.6),
          stripHeight
        );
      }
      context.restore();
    },
  };
}
