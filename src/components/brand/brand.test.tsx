import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  cardColorOf,
  EYE_MOODS,
  Eyes,
  Logo,
  Mascot,
  MemberCard,
  MemberCardBack,
} from ".";
import { pickEyesAvatar } from "./eyes-avatar";
import { CARD_THEMES, cardNameSize } from "./member-card";

describe("brand components", () => {
  it("keeps SVG ids unique and every reference resolvable on one page", () => {
    const html = renderToStaticMarkup(
      <>
        <Logo />
        {EYE_MOODS.map((mood) => (
          <Mascot key={mood} mood={mood} />
        ))}
        <MemberCard />
        <MemberCard />
        <MemberCardBack color="ink" />
      </>
    );
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const references = [...html.matchAll(/(?:url\(#|href="#)([^)"]+)/g)].map(
      (m) => m[1]
    );

    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    expect(references.filter((id) => !ids.includes(id))).toEqual([]);
  });

  it("exposes eyes to assistive tech only when labelled", () => {
    expect(renderToStaticMarkup(<Eyes />)).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(<Eyes label="Ao vivo" />)).toContain(
      'role="img" aria-label="Ao vivo"'
    );
  });

  it("gives the same seed the same avatar and spreads different seeds", () => {
    expect(pickEyesAvatar("ritanunes")).toEqual(pickEyesAvatar("ritanunes"));
    const looks = new Set(
      Array.from({ length: 200 }, (_, i) => {
        const { background, mood } = pickEyesAvatar(`member${i}`);
        return `${background} ${mood}`;
      })
    );
    expect(looks.size).toBe(16);
  });

  it("gives the member card the color of the member avatar", () => {
    const colors = Array.from({ length: 200 }, (_, i) =>
      cardColorOf(`member${i}`)
    );
    expect(new Set(colors)).toEqual(new Set(Object.keys(CARD_THEMES)));
    expect(pickEyesAvatar("ritanunes").background).toBe(
      `bg-brand-${cardColorOf("ritanunes")}`
    );
  });

  it("shrinks long names and never goes below a readable size", () => {
    expect(cardNameSize("Teo")).toBe(54);
    expect(cardNameSize("Maria Eduarda Vasconcelos")).toBeLessThan(
      cardNameSize("Rita Nunes")
    );
    expect(cardNameSize("a".repeat(80))).toBe(20);
  });

  it("shows the verified seal only on a stamped card", () => {
    const label = 'aria-label="Membro verificado"';
    expect(renderToStaticMarkup(<MemberCard />)).toContain(label);
    expect(renderToStaticMarkup(<MemberCard stamped={false} />)).not.toContain(
      label
    );
  });
});
