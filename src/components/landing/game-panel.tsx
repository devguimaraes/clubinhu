import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { LetterTile } from "@/components/word-game/marks";
import type { LetterMark } from "@/modules/word-game/marks";

/** So um exemplo: a palavra do dia nunca passa por aqui. */
const EXAMPLE: readonly (readonly [letter: string, mark: LetterMark])[] = [
  ["P", "hit"],
  ["A", "miss"],
  ["U", "near"],
  ["T", "hit"],
  ["A", "miss"],
];

/** A unica parte aberta a quem ainda nao entrou. So existe com palavra no ar. */
export function GamePanel() {
  return (
    <article className="scroll-settle mt-4 grid items-center gap-8 overflow-clip rounded-[1.75rem] bg-brand-ink px-6 py-8 text-white sm:mt-5 sm:px-10 sm:py-10 lg:grid-cols-2">
      <div>
        <h3 className="text-[clamp(1.75rem,2.9vw,2.5rem)] leading-[1.05] font-extrabold text-balance">
          Jogue a Palavrinha
        </h3>
        <p className="mt-2.5 text-[1.0625rem] text-balance">
          Descubra a palavra de social media em até 6 tentativas. Esta parte é
          aberta: dá para jogar sem conta.
        </p>
        <Button
          className="mt-6 h-13 bg-white px-6 text-base text-brand-ink hover:bg-brand-paper focus-visible:ring-white max-sm:w-full"
          asChild
        >
          <Link href="/palavrinha">Jogar agora</Link>
        </Button>
      </div>
      <div
        aria-hidden="true"
        className="light grid grid-cols-5 gap-2 select-none sm:gap-2.5"
      >
        {EXAMPLE.map(([letter, mark], index) => (
          <LetterTile key={index} letter={letter} mark={mark} size="lg" />
        ))}
      </div>
    </article>
  );
}
