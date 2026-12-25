import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LimitRing } from "./limit-ring";

const ring = (length: number) =>
  renderToStaticMarkup(<LimitRing length={length} max={5000} />);

describe("LimitRing", () => {
  it("só aparece nos últimos 10% do limite", () => {
    expect(ring(0)).toBe("");
    expect(ring(4499)).toBe("");
    expect(ring(4500)).toContain(">500<");
  });

  it("muda de cor nos últimos 50 caracteres", () => {
    expect(ring(4949)).toContain("text-muted-foreground");
    expect(ring(4950)).toContain("text-primary-text");
  });

  it("fala de 50 em 50 e avisa quando chega no fim", () => {
    expect(ring(4760)).toContain("Cabem mais 250 caracteres, no máximo.");
    expect(ring(4755)).toContain("Cabem mais 250 caracteres, no máximo.");
    expect(ring(5000)).toContain("O texto chegou no limite.");
  });
});
