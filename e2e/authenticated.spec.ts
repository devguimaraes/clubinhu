import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  createLocalInvitation,
  promoteLocalUserToAdmin,
  seedLocalOpenReport,
  verifyLocalUserEmail,
} from "./helpers/d1-local";

const SCREENSHOT_DIR =
  process.env.PLAYWRIGHT_SCREENSHOT_DIR ??
  path.join("test-results", "screenshots");

function capturePath(projectName: string, filename: string): string {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  return path.join(SCREENSHOT_DIR, `${projectName}-${filename}`);
}

test.describe("Clubinhu authenticated end-to-end journey", () => {
  test("invitation -> signup -> onboarding -> feed -> comments -> search -> admin -> LGPD export/delete", async ({
    page,
  }, testInfo) => {
    test.setTimeout(60_000);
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

    const uniqueSuffix = `${testInfo.project.name}-${Date.now().toString(36)}`;
    const email = `e2e.${uniqueSuffix}@clubinhu.test`;
    const password = "SenhaSeguraE2E!2026";
    const handle = `e2e_${uniqueSuffix.replaceAll(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 18)}`;
    const uniqueKeyword = `estrategiae2e${Date.now().toString(36)}`;
    const postBody = `Case prático de ${uniqueKeyword} para crescimento orgânico no Clubinhu.`;

    // 1. Convite valido -> Cadastro pela UI
    const invite = createLocalInvitation({
      maxUses: 1,
      note: `E2E ${uniqueSuffix}`,
    });

    await page.goto(`/convite/${invite.code}`);
    await expect(page.getByText("Convite válido")).toBeVisible();
    await page.getByLabel("Nome completo").fill("Marina E2E");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Criar conta" }).click();

    await expect(page).toHaveURL(/\/verificar-email/);
    await expect(page.getByText("Confirme seu e-mail")).toBeVisible();

    // 2. Simula confirmacao do link de e-mail no D1 local e faz login pela UI
    verifyLocalUserEmail(email);

    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/(onboarding|feed)/);
    if (!page.url().includes("/onboarding")) {
      await page.goto("/onboarding");
    }

    // 3. Onboarding (cria Profile)
    await expect(
      page.getByRole("heading", { name: /Complete seu perfil|Seu perfil/i })
    ).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-onboarding.png"),
      fullPage: true,
    });

    await page.getByLabel(/Nome de exibição/i).fill("Marina Strategist");
    await page.getByLabel(/Handle|@/i).first().fill(handle);
    await page.getByLabel(/Bio/i).fill("Estrategista de conteúdo e social media.");
    await page
      .getByRole("button", { name: /Salvar perfil|Concluir|Continuar/i })
      .click();

    await expect(page).toHaveURL(/\/feed/);

    // 4. Criar Post no /feed e verificar renderizacao
    await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();

    // Regressao: GifPicker dentro do PostComposer nao pode causar reload ao buscar/pressionar Enter,
    // e deve exibir resultados em tempo real com preview antes de publicar.
    await page.route("**/api/gifs/search*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "gif-e2e-1",
              title: "Café comemorando",
              previewUrl: "/icon.svg",
              url: "https://media.giphy.com/media/abc123/giphy.gif",
              width: 200,
              height: 200,
            },
          ],
          offset: 0,
          totalCount: 1,
        }),
      });
    });

    await page.getByRole("button", { name: "GIF" }).click();
    const gifInput = page.getByLabel("Buscar GIF no GIPHY");
    await expect(gifInput).toBeVisible();
    await gifInput.fill("cafe");
    await gifInput.press("Enter");
    const gifResultButton = page.getByRole("button", {
      name: "Café comemorando",
    });
    await expect(gifResultButton).toBeVisible();
    await gifResultButton.click();
    await expect(page.getByRole("button", { name: "Remover anexo" })).toBeVisible();
    await page.getByRole("button", { name: "Remover anexo" }).click();
    await page.unroute("**/api/gifs/search*");

    await page
      .getByPlaceholder(/Compartilhe uma dúvida/i)
      .fill(postBody);
    await page.getByRole("button", { name: "Publicar" }).click();

    await expect(page.getByText(postBody)).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-feed.png"),
      fullPage: true,
    });

    // 5. Abrir detalhe do Post, curtir e criar arvore de comentarios
    const postCard = page.locator("div.rounded-xl, [data-slot='card']", {
      hasText: postBody,
    }).first();
    await postCard.locator("a[href^='/posts/']").first().click();

    await expect(page).toHaveURL(/\/posts\/.+/);
    await expect(page.getByText(postBody)).toBeVisible();

    // Curtir post
    const likeBtn = page.locator("button[aria-pressed]").first();
    await likeBtn.click();
    await expect(likeBtn).toHaveAttribute("aria-pressed", "true");

    // Comentario raiz
    const rootCommentText = `Excelente ponto sobre ${uniqueKeyword}!`;
    await page.getByPlaceholder("Escreva um comentário...").fill(rootCommentText);
    await page.getByRole("button", { name: "Responder" }).first().click();
    await expect(page.getByText(rootCommentText)).toBeVisible();

    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-post-detail.png"),
      fullPage: true,
    });

    // 6. Busca FTS5 real em /busca
    await page.goto(`/busca?q=${encodeURIComponent(uniqueKeyword)}`);
    await expect(page.getByText(postBody)).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-busca.png"),
      fullPage: true,
    });

    // 7. Diretorio de membros e pagina de perfil
    await page.goto("/membros");
    await expect(page.getByText(`@${handle}`)).toBeVisible();
    await page.goto(`/membros/${handle}`);
    await expect(page.getByText("Marina Strategist")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-perfil.png"),
      fullPage: true,
    });

    // 8. Exportacao LGPD via /api/account/export (autenticado)
    const exportResponse = await page.request.get("/api/account/export");
    expect(exportResponse.status()).toBe(200);
    expect(exportResponse.headers()["cache-control"]).toContain("no-store");
    const exportData = (await exportResponse.json()) as Record<string, unknown>;
    expect(exportData.user).toBeTruthy();
    expect(JSON.stringify(exportData)).not.toContain("storageKey");

    // 9. Promove usuario para Admin e valida /admin, /admin/convites e /admin/denuncias
    promoteLocalUserToAdmin(email);
    seedLocalOpenReport({
      reporterEmail: email,
      postBodySnippet: uniqueKeyword,
      reasonCategory: "spam",
      details: "Revisão de teste E2E",
    });

    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "Visão geral" })
    ).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-admin.png"),
      fullPage: true,
    });

    await page.goto("/admin/design-system");
    await expect(
      page.getByRole("heading", { name: "Design system", level: 1 })
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: "O Grupinho" }).first()
    ).toBeVisible();
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.screenshot({
        path: capturePath(
          testInfo.project.name,
          `auth-admin-design-system-${theme}.png`
        ),
        fullPage: true,
      });
    }
    await page.emulateMedia({ colorScheme: "light" });

    await page.goto("/admin/convites");
    await expect(page.getByText("Novo convite")).toBeVisible();
    const adminInviteNote = `E2E Admin ${uniqueSuffix}`;
    await page.getByLabel(/Observação|Nota/i).fill(adminInviteNote);
    await page.getByRole("button", { name: /Gerar convite|Criar convite/i }).click();
    await expect(page.getByText(adminInviteNote)).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-admin-convites.png"),
      fullPage: true,
    });

    await page.goto("/admin/denuncias");
    await expect(page.getByText("Revisão de teste E2E")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-admin-denuncias.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Arquivar denúncia" }).first().click();
    await expect(page.getByText("Revisão de teste E2E")).toBeHidden();

    // 10. Privacidade e exclusao definitiva LGPD
    await page.goto("/conta/privacidade");
    await expect(page.getByText("Exportar seus dados")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-privacidade.png"),
      fullPage: true,
    });

    await page.locator("#delete-confirmation").fill("EXCLUIR MINHA CONTA");
    await page
      .getByRole("button", { name: "Excluir minha conta para sempre" })
      .click();

    await expect(page).toHaveURL(/\/($|entrar)/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
