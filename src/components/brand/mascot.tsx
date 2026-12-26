import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EyePair, type EyeMood } from "./eyes";

export type MascotName = "pauta" | "prazo" | "pitaco";
export type MascotItem = "envelope" | "coffee" | "microphone" | "phone";
export type MascotCrop = "full" | "face" | "peek";

const INK = "var(--brand-ink)";
const TOMATO = "var(--brand-tomato)";
const YELLOW = "var(--brand-yellow)";
const PINK = "#ffb09c";

interface MascotSpec {
  label: string;
  body: string;
  /** Deslocamento vertical do rosto e das asas. */
  faceY: number;
  wingY: number;
  belly: { cy: number; ry: number };
  collar?: { top: string; bottom: string; y: number };
  color: {
    base: string;
    belly: string;
    wing: string;
    tail: string;
    beak: string;
  };
}

const MASCOTS: Record<MascotName, MascotSpec> = {
  pauta: {
    label: "Pauta, pombo mensageiro",
    body: "M200 22C268 22 310 66 310 124C310 156 302 176 308 198C314 222 340 252 340 308C340 380 282 420 200 420C118 420 60 380 60 308C60 252 86 222 92 198C98 176 90 156 90 124C90 66 132 22 200 22Z",
    faceY: 0,
    wingY: 0,
    belly: { cy: 364, ry: 104 },
    collar: { top: "#1fa07f", bottom: "#7c55c7", y: 0 },
    color: {
      base: "var(--brand-blue)",
      belly: "#c9d6ff",
      wing: "#5b76d6",
      tail: "#33449a",
      beak: PINK,
    },
  },
  prazo: {
    label: "Prazo, pombo exausto",
    body: "M200 6C264 6 304 50 304 112C304 156 292 186 298 220C304 252 320 276 320 326C320 388 272 420 200 420C128 420 80 388 80 326C80 276 96 252 102 220C108 186 96 156 96 112C96 50 136 6 200 6Z",
    faceY: -12,
    wingY: 0,
    belly: { cy: 364, ry: 104 },
    collar: { top: "#e8d8bc", bottom: "#d6c09b", y: 22 },
    color: {
      base: "#f3e3c6",
      belly: "#fffaf0",
      wing: "#dcc9a9",
      tail: "#b79c74",
      beak: "#f29a7e",
    },
  },
  pitaco: {
    label: "Pitaco, pombo opinativo",
    body: "M200 116C288 116 346 180 346 268C346 362 284 420 200 420C116 420 54 362 54 268C54 180 112 116 200 116Z",
    faceY: 104,
    wingY: 22,
    belly: { cy: 392, ry: 96 },
    color: {
      base: "#8a5bc9",
      belly: "#b690e8",
      wing: "#5f3a9c",
      tail: "#3f2470",
      beak: YELLOW,
    },
  },
};

const WING_DOWN =
  "M88 226C44 256 26 318 40 372C45 392 70 394 88 380C122 354 136 300 126 258C120 234 104 218 88 226Z";
const WING_UP =
  "M302 236C330 226 344 190 344 150C344 128 372 122 382 144C402 192 392 280 326 326Z";
const HAND =
  "M338 158C340 138 376 134 386 152L390 176C376 188 350 184 340 176Z";

const VIEW_BOXES: Record<MascotCrop, (name: MascotName) => string> = {
  full: () => "0 -50 440 500",
  face: (name) => (name === "pitaco" ? "50 56 300 300" : "50 -44 300 300"),
  peek: (name) => (name === "pitaco" ? "40 60 320 204" : "40 -44 320 204"),
};

const ITEMS: Record<MascotItem, ReactNode> = {
  envelope: (
    // Menor que os outros objetos: na largura cheia o viewBox cortava a direita.
    <g transform="translate(12 8) rotate(8 360 116) translate(65 21) scale(0.82)">
      <rect
        x="292"
        y="66"
        width="144"
        height="98"
        rx="10"
        fill="#ffffff"
      />
      <path
        d="M292 78C292 70 298 66 302 66H426C430 66 436 70 436 78L370 122C366 125 362 125 358 122Z"
        fill="#f1ddb4"
      />
      <circle cx="364" cy="122" r="16" fill={TOMATO} />
    </g>
  ),
  coffee: (
    <g transform="translate(14 0)">
      <path d="M322 62H408L398 158H332Z" fill="#ffffff" />
      <path d="M325 88H405L401 128H329Z" fill={TOMATO} />
      <path d="M314 48H416V68H314Z" fill={INK} />
    </g>
  ),
  microphone: (
    <>
      <path d="M354 110H374L368 172H360Z" fill={INK} />
      <rect x="332" y="28" width="64" height="92" rx="32" fill={YELLOW} />
      <path d="M332 78H396V88A32 32 0 0 1 332 88Z" fill={INK} />
    </>
  ),
  phone: (
    <g transform="rotate(10 364 110)">
      <rect x="326" y="42" width="78" height="134" rx="12" fill={INK} />
      <rect x="334" y="52" width="62" height="112" rx="5" fill="#ffffff" />
      <path
        d="M365 118C340 100 350 82 365 94C380 82 390 100 365 118Z"
        fill={TOMATO}
      />
    </g>
  ),
};

function Mirrored({ children }: { children: ReactNode }) {
  return <g transform="translate(400 0) scale(-1 1)">{children}</g>;
}

function Collar({ spec }: { spec: MascotSpec }) {
  if (!spec.collar) {
    return null;
  }
  const { top, bottom, y } = spec.collar;
  return (
    <g transform={`translate(0 ${y})`}>
      <path
        d="M40 186H360V216Q345 252 320 236Q302 268 274 250Q256 280 228 260Q200 286 172 260Q144 280 126 250Q98 268 80 236Q55 252 40 216Z"
        fill={bottom}
      />
      <path
        d="M40 160V196Q120 238 200 238Q280 238 360 196V160Q280 204 200 204Q120 204 40 160Z"
        fill={top}
      />
      <path
        d="M40 128V162Q120 206 200 206Q280 206 360 162V128Z"
        fill={spec.color.base}
      />
    </g>
  );
}

function Headwear({ name }: { name: MascotName }) {
  const wing = MASCOTS[name].color.wing;
  if (name === "prazo") {
    return (
      <path
        d="M182 28C166 12 168 -8 184 -20M202 22C196 0 206 -14 218 -26M222 28C228 10 244 4 258 6"
        fill="none"
        stroke={wing}
        strokeWidth="13"
        strokeLinecap="round"
      />
    );
  }
  if (name === "pitaco") {
    return (
      <path
        d="M158 34C132 -2 158 -30 182 -40C176 -20 192 -14 206 -34C212 -10 226 -8 248 -20C236 2 246 18 240 34Z"
        fill={wing}
      />
    );
  }
  return (
    <g transform="rotate(11 200 30) translate(14 4)">
      <path
        d="M146 34L151 -24C152 -38 248 -38 249 -24L254 34C236 48 164 48 146 34Z"
        fill={INK}
      />
      <path
        d="M146.5 28L145 40C164 56 236 56 255 40L253.5 28C236 42 164 42 146.5 28Z"
        fill={YELLOW}
      />
      <ellipse cx="200" cy="-25" rx="49" ry="11" fill="#37305c" />
      <circle cx="200" cy="-32" r="10" fill={YELLOW} />
      <circle cx="180" cy="6" r="6" fill={YELLOW} />
      <circle cx="220" cy="6" r="6" fill={YELLOW} />
    </g>
  );
}

function Beak({ color, open }: { color: string; open: boolean }) {
  return (
    <>
      <circle cx="200" cy="148" r="14" fill="#ffffff" />
      {open ? (
        <>
          <path
            d="M174 170C174 206 188 218 201 218C214 218 228 206 228 170Z"
            fill={INK}
          />
          <path
            d="M184 200C190 192 212 192 218 200C214 214 206 218 201 218C196 218 188 214 184 200Z"
            fill={TOMATO}
          />
        </>
      ) : null}
      <path
        d={
          open
            ? "M166 160C172 146 230 146 236 160C240 172 218 182 203 184C188 182 162 172 166 160Z"
            : "M166 160C172 146 230 146 236 160C240 172 218 200 203 202C188 200 162 172 166 160Z"
        }
        fill={color}
      />
      <path
        d="M168 160C164 142 188 134 201 148C214 134 238 142 234 160C224 168 212 166 201 160C190 166 178 168 168 160Z"
        fill="#ffffff"
      />
    </>
  );
}

export interface MascotProps {
  name?: MascotName;
  mood?: EyeMood;
  /** Objeto na asa levantada. */
  item?: MascotItem;
  /** Levanta as duas asas. Ignorado quando ha `item`. */
  cheering?: boolean;
  /** `face` corta no pescoco; `peek` mostra so do olho para cima. */
  crop?: MascotCrop;
  /** Desligue quando o texto ao lado ja descreve a cena. */
  decorative?: boolean;
  /** Largura via classe, por exemplo `w-56`. */
  className?: string;
}

/** Turma da marca. Pauta e o rosto principal. */
export function Mascot({
  name = "pauta",
  mood = "idle",
  item,
  cheering = false,
  crop = "full",
  decorative = false,
  className,
}: MascotProps) {
  const bodyId = useId();
  const spec = MASCOTS[name];
  const { color } = spec;
  const bothUp = cheering && !item;
  const rightUp = bothUp || item !== undefined;
  const beakOpen =
    mood === "happy" ||
    mood === "awake" ||
    (name === "pitaco" && mood !== "asleep");

  const restingWing = (
    <g transform={`translate(0 ${spec.wingY})`}>
      <path d={WING_DOWN} fill={color.wing} />
      {name === "pauta" ? (
        <path
          d="M37 330C62 346 94 342 121 318M41 366C60 376 80 372 98 358"
          fill="none"
          stroke={color.tail}
          strokeWidth="14"
        />
      ) : null}
    </g>
  );
  const raisedWing = <path d={WING_UP} fill={color.wing} />;

  return (
    <svg
      viewBox={VIEW_BOXES[crop](name)}
      className={cn("block h-auto w-48 shrink-0", className)}
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": spec.label })}
    >
      <clipPath id={bodyId}>
        <path d={spec.body} />
      </clipPath>
      <path
        d="M110 340L22 408C10 420 18 438 34 438L170 420Z"
        fill={color.tail}
      />
      <path
        d="M160 410V445M136 442L160 432L184 442M240 410V445M216 442L240 432L264 442"
        fill="none"
        stroke={PINK}
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {rightUp ? raisedWing : null}
      {bothUp ? <Mirrored>{raisedWing}</Mirrored> : null}

      <path d={spec.body} fill={color.base} />
      <g clipPath={`url(#${bodyId})`}>
        <ellipse
          cx="200"
          cy={spec.belly.cy}
          rx="92"
          ry={spec.belly.ry}
          fill={color.belly}
        />
        <Collar spec={spec} />
      </g>

      {bothUp ? null : restingWing}
      {rightUp ? null : <Mirrored>{restingWing}</Mirrored>}

      <g transform={`translate(0 ${spec.faceY})`}>
        {name === "prazo" ? (
          <path
            d="M96 128C96 172 120 194 146 194C172 194 194 176 200 150C206 176 228 194 254 194C280 194 304 172 304 128Z"
            fill={color.wing}
          />
        ) : null}
        <EyePair
          cx={[147, 253]}
          cy={120}
          r={57}
          rim={0.12}
          rimColor="#ffffff"
          mood={mood}
        />
        {crop === "peek" ? null : <Beak color={color.beak} open={beakOpen} />}
        <Headwear name={name} />
      </g>

      {item ? (
        <>
          {ITEMS[item]}
          <path d={HAND} fill={color.wing} />
        </>
      ) : null}
    </svg>
  );
}
