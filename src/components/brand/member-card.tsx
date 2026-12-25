import Image from "next/image";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { Eyes } from "./eyes";
import { BRAND_NAME, Logo } from "./logo";

/** Linhas onduladas de papel de seguranca. */
export const GUILLOCHE = Array.from({ length: 15 }, (_, line) =>
  Array.from({ length: 30 }, (_, step) => {
    const x = step * 12;
    const y =
      108 + Math.sin(x / 38 + line * 0.21) * (62 - line * 3) + (line - 7) * 7;
    return `${step === 0 ? "M" : "L"}${x} ${y.toFixed(0)}`;
  }).join("")
).join("");

/** Medida relativa a largura da carteirinha, desenhada em 342 px. */
const u = (px: number) => `${((px / 342) * 100).toFixed(2)}cqw`;

export function Stamp() {
  const id = useId();
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label="Carimbo: convidado da casa, beta fechado"
      className="block size-full -rotate-14 mix-blend-multiply"
      fill="var(--brand-tomato)"
      fontWeight={700}
      textAnchor="middle"
    >
      <path
        id={id}
        d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1 -86 0"
        fill="none"
      />
      <g fill="none" stroke="var(--brand-tomato)">
        <circle cx="60" cy="60" r="56" strokeWidth="3" />
        <circle cx="60" cy="60" r="34" strokeWidth="1.5" />
      </g>
      <text fontSize="12.5" textAnchor="start">
        <textPath href={`#${id}`} textLength="262" lengthAdjust="spacing">
          {`CONVIDADO DA CASA · ${BRAND_NAME.toUpperCase()} ·`}
        </textPath>
      </text>
      <text x="60" y="58" fontSize="16">
        BETA
      </text>
      <text x="60" y="73" fontSize="12">
        fechado
      </text>
    </svg>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-[#c2b08a]">
      <dt
        className="leading-tight font-medium text-[#6b5d43]"
        style={{ fontSize: u(12) }}
      >
        {label}
      </dt>
      <dd
        className="truncate font-handwriting leading-none font-semibold text-[#2b4a9b]"
        style={{ fontSize: u(25), paddingBlock: u(1) }}
      >
        {value}
      </dd>
    </div>
  );
}

export interface MemberCardProps {
  name?: string;
  handle?: string;
  photoUrl?: string;
  /** Sem carimbo enquanto a pessoa ainda preenche. */
  stamped?: boolean;
  /** Anima a batida do carimbo. */
  stamping?: boolean;
  className?: string;
}

/**
 * Carteirinha do Member. E um objeto de papel: tem as mesmas cores nos dois
 * temas e escala inteira com a largura do elemento pai.
 */
export function MemberCard({
  name = "seu nome aqui",
  handle = "seuarroba",
  photoUrl,
  stamped = true,
  stamping = false,
  className,
}: MemberCardProps) {
  return (
    <div className={cn("@container w-full", className)}>
      <div
        className="relative aspect-[342/216] overflow-hidden bg-brand-paper text-brand-ink shadow-[0_10px_24px_rgb(28_24_48/0.25)]"
        style={{ borderRadius: u(14) }}
      >
        <svg
          viewBox="0 0 342 216"
          aria-hidden="true"
          className="absolute inset-0 size-full"
        >
          <path
            d={GUILLOCHE}
            fill="none"
            stroke="var(--brand-blue)"
            strokeWidth="0.6"
            opacity="0.35"
          />
        </svg>

        <div
          className="absolute flex items-center justify-between"
          style={{ insetInline: u(16), top: u(13) }}
        >
          <div style={{ width: u(116) }}>
            <Logo className="w-full" />
          </div>
          <span className="font-semibold" style={{ fontSize: u(12) }}>
            Carteirinha de membro
          </span>
        </div>

        <div
          className="absolute bg-white shadow-sm"
          style={{ left: u(16), top: u(54), padding: u(4) }}
        >
          <div
            className="relative overflow-hidden bg-brand-sky"
            style={{ width: u(84), height: u(106) }}
          >
            {photoUrl ? (
              <Image src={photoUrl} alt="" fill className="object-cover" />
            ) : (
              <>
                <svg
                  viewBox="0 0 84 106"
                  aria-hidden="true"
                  className="size-full"
                  fill="var(--brand-blue)"
                >
                  <circle cx="42" cy="46" r="27" />
                  <path d="M2 110C2 84 20 76 42 76C64 76 82 84 82 110Z" />
                </svg>
                <div
                  className="absolute text-white"
                  style={{ left: u(19), top: u(33), width: u(46) }}
                >
                  <Eyes mood="searching" className="w-full" />
                </div>
              </>
            )}
          </div>
        </div>

        <dl
          className="absolute grid"
          style={{ left: u(124), right: u(16), top: u(54), gap: u(9) }}
        >
          <Field label="Nome" value={name} />
          <Field label="Arroba" value={`@${handle}`} />
        </dl>

        {stamped ? (
          <div
            className={cn("absolute", stamping && "stamp-thump")}
            style={{ right: u(12), bottom: u(8), width: u(82), height: u(82) }}
          >
            <Stamp />
          </div>
        ) : null}
        <span
          className="absolute font-medium text-[#6b5d43]"
          style={{ left: u(16), bottom: u(11), fontSize: u(12) }}
        >
          Pessoal e sem palestrinha.
        </span>
      </div>
    </div>
  );
}
