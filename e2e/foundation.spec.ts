import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR =
  process.env.PLAYWRIGHT_SCREENSHOT_DIR ??
  path.join("test-results", "screenshots");

function capturePath(projectName: string, filename: string): string {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  return path.join(SCREENSHOT_DIR, `${projectName}-${filename}`);
}

test.describe("Clubinhu foundation & public flows", () => {
  test("health and unauthenticated API guards behave securely", async ({
    request,
  }) => {
    const healthResponse = await request.get("/api/health");
    expect(healthResponse.ok()).toBe(true);
    expect(healthResponse.headers()["x-content-type-options"]).toBe("nosniff");
    expect(healthResponse.headers()["x-frame-options"]).toBe("DENY");
    expect(healthResponse.headers()["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin"
    );
    const csp = healthResponse.headers()["content-security-policy"] ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");

    const healthPayload: unknown = await healthResponse.json();
    expect(healthPayload).toEqual({ status: "ok", accessMode: "invite_only" });

    const exportResponse = await request.get("/api/account/export");
    expect(exportResponse.status()).toBe(401);

    const redirectResponse = await request.get("/feed", { maxRedirects: 0 });
    expect(redirectResponse.status()).toBe(307);
    expect(redirectResponse.headers()["x-content-type-options"]).toBe(
      "nosniff"
    );
    expect(redirectResponse.headers()["x-frame-options"]).toBe("DENY");
    expect(redirectResponse.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    );
  });

  test("public pages render cleanly with no console or page errors", async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: "O Grupinho: Feito para quem vive de social media",
      })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Já tenho convite" })
    ).toHaveAttribute("href", "/cadastro");
    // Hero e barra fixa levam para a mesma lista.
    const invites = page.getByRole("link", { name: "Pedir convite" });
    await expect(invites).toHaveCount(2);
    for (const invite of await invites.all()) {
      await expect(invite).toHaveAttribute("href", "#lista");
    }
    // Em notebook baixo, a chamada cabe na primeira tela.
    if (testInfo.project.name === "desktop") {
      const viewport = page.viewportSize();
      await page.setViewportSize({ width: 1366, height: 650 });
      await expect(invites.first()).toBeInViewport({ ratio: 1 });
      if (viewport) {
        await page.setViewportSize(viewport);
      }
    }
    // Cada motivo abre a sua conversa de exemplo.
    const referral = page.getByText("Preciso de alguém de vídeo em Recife");
    await expect(referral).toBeHidden();
    await page.getByRole("tab", { name: "Pedir indicação" }).click();
    await expect(referral).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Lives com convidados do mercado" })
    ).toBeVisible();
    const price = page.getByText("Entrar e participar é gratuito.");
    await expect(price).toBeHidden();
    await page.getByText("Quanto custa?").click();
    await expect(price).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )
    ).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: capturePath(testInfo.project.name, "home.png"),
      fullPage: true,
    });

    for (const [name, title] of [
      ["Regras", "Regras do Grupinho"],
      ["Privacidade", "Privacidade"],
    ] as const) {
      await page.goto("/");
      await page.getByRole("contentinfo").getByRole("link", { name }).click();
      await expect(
        page.getByRole("heading", { name: title, level: 1 })
      ).toBeVisible();
    }

    await page.goto("/entrar");
    await expect(page.getByText("Entrar no Grupinho")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "entrar.png"),
      fullPage: true,
    });

    await page.goto("/cadastro");
    await expect(page.getByLabel("Link ou código do convite")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "cadastro.png"),
      fullPage: true,
    });

    await page.goto("/verificar-email");
    await expect(page.getByRole("heading", { name: "Confirme o seu e-mail" })).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "verificar-email.png"),
      fullPage: true,
    });

    await page.goto("/convite/invalido");
    await expect(page.getByRole("heading", { name: "Convite não encontrado" })).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "convite-invalido.png"),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("search engines can index only the public pages and the open game", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    for (const path of ["/feed", "/posts/", "/membros", "/convite/"]) {
      expect(robots).toContain(`Disallow: ${path}`);
    }
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      ([, url]) => new URL(url ?? "").pathname
    );
    expect(pages[0]).toBe("/");
    // O jogo so entra com uma palavra no ar.
    expect(pages.slice(1).filter((path) => path !== "/palavrinha")).toEqual([
      "/regras",
      "/privacidade",
    ]);
    const manifest = (await (
      await request.get("/manifest.webmanifest")
    ).json()) as { start_url: string; icons: { src: string }[] };
    expect(manifest.start_url).toBe("/feed");
    const icons = manifest.icons.map((icon) => icon.src);
    // Alguns navegadores pedem este endereco sem olhar o <link rel="icon">.
    expect((await request.get("/favicon.ico")).status()).toBe(200);
    for (const image of ["/og.png", "/og-palavrinha.png", ...icons]) {
      expect((await request.get(image)).headers()["content-type"]).toBe(
        "image/png"
      );
    }
  });

  test("protected routes redirect unauthenticated visitors to /entrar", async ({
    page,
  }) => {
    await page.goto("/feed");
    await expect(page).toHaveURL(/\/entrar(\?|$)/);

    await page.goto("/metas");
    await expect(page).toHaveURL(/\/entrar(\?|$)/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/entrar(\?|$)/);
  });

  test("login rejects external backslash redirect targets", async ({ page }) => {
    await page.goto("/entrar?next=%2F%5Cevil.com");
    await expect(page.getByText("Entrar no Grupinho")).toBeVisible();
  });
});
