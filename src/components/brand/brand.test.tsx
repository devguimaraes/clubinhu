import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EYE_MOODS, Eyes, Logo, Mascot, MemberCard } from ".";
import { pickEyesAvatar } from "./eyes-avatar";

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
});
