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
        name: "A comunidade fechada para quem vive social media.",
      })
    ).toBeVisible();
    if (testInfo.project.name === "desktop") {
      await expect(page.getByText("Beta por convite")).toBeVisible();
    } else {
      await expect(
        page.getByText("Acesso mediante convite de administrador")
      ).toBeVisible();
    }
    await page.screenshot({
      path: capturePath(testInfo.project.name, "home.png"),
      fullPage: true,
    });

    await page.goto("/entrar");
    await expect(page.getByText("Entrar no Clubinhu")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "entrar.png"),
      fullPage: true,
    });

    await page.goto("/cadastro");
    await expect(page.getByText("Beta fechado por convite")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "cadastro.png"),
      fullPage: true,
    });

    await page.goto("/verificar-email");
    await expect(page.getByText("Confirme seu e-mail")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "verificar-email.png"),
      fullPage: true,
    });

    await page.goto("/convite/invalido");
    await expect(page.getByText("Convite inválido").first()).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "convite-invalido.png"),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("protected routes redirect unauthenticated visitors to /entrar", async ({
    page,
  }) => {
    await page.goto("/feed");
    await expect(page).toHaveURL(/\/entrar(\?|$)/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/entrar(\?|$)/);
  });

  test("login rejects external backslash redirect targets", async ({ page }) => {
    await page.goto("/entrar?next=%2F%5Cevil.com");
    await expect(page.getByText("Entrar no Clubinhu")).toBeVisible();
  });
});
