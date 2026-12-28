import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  clearLocalWords,
  createLocalInvitation,
  promoteLocalUserToAdmin,
  seedLocalGoalInvite,
  seedLocalOpenReport,
  seedLocalMember,
  seedLocalMessage,
  seedLocalProject,
  seedLocalReply,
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
    browser,
  }, testInfo) => {
    test.setTimeout(150_000);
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

    // 0. Visitante sem convite entra na lista de espera
    const waitingEmail = `espera.${uniqueSuffix}@clubinhu.test`;
    await page.goto("/");
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Pedir convite" })
      .click();
    await page.getByLabel("Nome", { exact: true }).fill("Joana Espera");
    await page.getByRole("textbox", { name: "E-mail" }).fill(waitingEmail);
    await page.getByRole("checkbox", { name: /Podem guardar meu nome/ }).check();
    await page.getByRole("button", { name: "Pedir convite" }).click();
    await expect(page.getByRole("heading", { name: "Você está na lista" })).toBeVisible();

    // 1. Convite valido -> Cadastro pela UI
    const invite = createLocalInvitation({
      maxUses: 1,
      note: `E2E ${uniqueSuffix}`,
    });

    // Quem recebeu so o codigo cola no cadastro e cai no convite.
    await page.goto("/cadastro");
    await page.getByLabel("Link ou código do convite").fill(invite.code);
    await page.getByRole("button", { name: "Continuar" }).click();
    await expect(page).toHaveURL(new RegExp(`/convite/${invite.code}$`));
    await page.screenshot({
      path: capturePath(testInfo.project.name, "convite.png"),
    });
    await page.getByRole("button", { name: "Criar conta com e-mail" }).click();
    await expect(page).toHaveURL(/\/cadastro/);
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Criar conta" }).click();

    await expect(page).toHaveURL(/\/verificar-email/);
    await expect(
      page.getByRole("heading", { name: "Confirme o seu e-mail" })
    ).toBeVisible();

    // 2. Simula confirmacao do link de e-mail no D1 local e faz login pela UI
    verifyLocalUserEmail(email);

    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();

    // Sem carteirinha, toda tela do clube leva para o cadastro dela.
    await expect(page).toHaveURL(/\/onboarding/);
    await page.goto("/vitrine");
    await expect(page).toHaveURL(/\/onboarding/);

    // 3. Nome, area e carteirinha (cria Profile)
    await page.getByLabel("Nome", { exact: true }).fill("Marina Strategist");
    await page.getByLabel("Arroba").fill(handle);
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-onboarding.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByRole("button", { name: "Social Media" }).click();
    await page.getByRole("button", { name: "Saúde" }).click();
    await page.getByRole("button", { name: "Carimbar carteirinha" }).click();
    await expect(page.getByText("Carimbado. Pode entrar.")).toBeVisible();
    await page.getByRole("link", { name: "Entrar no Grupinho" }).click();

    await expect(page).toHaveURL(/\/feed/);
    await page.goto(`/membros/${handle}`);
    await expect(page.getByText("Atende Saúde")).toBeVisible();
    await page.goto("/feed");

    // 4. Criar Post no /feed e verificar renderizacao
    await expect(page.getByRole("heading", { name: "Timeline" })).toBeAttached();
    await page
      .getByRole("button", { name: "O que você quer contar ou perguntar?" })
      .click();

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
      .getByRole("textbox", { name: "Texto do post" })
      .fill(postBody);

    // No celular, puxar o topo da folha fecha, e o texto continua guardado
    if (testInfo.project.name === "mobile") {
      const sheet = page.getByRole("dialog", { name: "Novo post" });
      const pullDown = async (distance: number) => {
        const top = await sheet
          .getByRole("heading", { name: "Novo post" })
          .boundingBox();
        const x = (top?.x ?? 0) + 10;
        const y = (top?.y ?? 0) + 10;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + distance, { steps: 5 });
        // Parado antes de soltar: conta a distancia, nao o puxao.
        await page.mouse.move(x, y + distance + 1);
        await page.waitForTimeout(100);
        await page.mouse.move(x, y + distance);
        await page.mouse.up();
      };
      await pullDown(50);
      await expect(sheet).toHaveCSS("translate", "0px");
      await pullDown(160);
      await expect(sheet).toBeHidden();
      await page.getByRole("button", { name: "Novo post" }).click();
      await expect(
        page.getByRole("textbox", { name: "Texto do post" })
      ).toHaveValue(postBody);
    }

    await page.getByRole("button", { name: "Publicar" }).click();

    await expect(page.getByText("Publicado. Agora é com eles.")).toBeVisible();
    await expect(page.getByText(postBody)).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-feed.png"),
      fullPage: true,
    });

    // 5. Abrir detalhe do Post, curtir e criar arvore de comentarios
    await page.getByRole("link", { name: postBody }).click();

    await expect(page).toHaveURL(/\/posts\/.+/);
    await expect(page.getByText(postBody)).toBeVisible();

    // Curtir post
    const likeBtn = page.getByRole("button", {
      name: /^Curtir post de/,
    });
    await likeBtn.click();
    await expect(likeBtn).toHaveAttribute("aria-pressed", "true");

    // Comentario raiz
    const rootCommentText = `Excelente ponto sobre ${uniqueKeyword}!`;
    const composer = page.getByPlaceholder("Escreva um comentário");
    const send = page.getByRole("button", { name: "Comentar", exact: true });
    await composer.fill(rootCommentText);
    await send.click();
    const thread = page.locator("#comentarios li");
    const rootComment = thread.getByText(rootCommentText).first();
    await expect(rootComment).toBeVisible();

    // Respostas em cadeia: cada uma entra embaixo da anterior.
    const replies = Array.from({ length: 5 }, (_, i) => `Resposta nível ${i + 1}`);
    for (const text of replies) {
      await page.getByRole("button", { name: /^Responder / }).last().click();
      await expect(page.getByText(/^Respondendo/)).toBeVisible();
      await composer.fill(text);
      await send.click();
      await expect(thread.getByText(text).first()).toBeVisible();
    }

    // A resposta funda abriu a conversa a partir do pai; volta para a arvore toda.
    await page.getByRole("link", { name: "Ver a conversa toda" }).click();
    await expect(rootComment).toBeVisible();
    await expect(thread.getByText("Resposta nível 5")).toBeHidden();
    await page
      .getByRole("link", { name: /^Ver mais \d+ respostas?$/ })
      .filter({ visible: true })
      .click();
    await expect(rootComment).toBeHidden();
    await page.getByRole("link", { name: "Ver a conversa toda" }).click();

    // Recolher e mostrar
    await page
      .getByRole("button", { name: /^Recolher 5 respostas/ })
      .click();
    await expect(thread.getByText("Resposta nível 1").first()).toBeHidden();
    await page.getByRole("button", { name: "5 respostas", exact: true }).click();
    await expect(thread.getByText("Resposta nível 1").first()).toBeVisible();

    // Apagar pede confirmacao e devolve o foco ao menu
    const optionsButton = page
      .getByRole("button", { name: /^Mais opções do comentário/ })
      .first();
    await optionsButton.click();
    await page.getByRole("menuitem", { name: "Apagar" }).click();
    await expect(
      page.getByRole("alertdialog", { name: "Tem certeza?" })
    ).toBeVisible();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Cancelar" })
      .click();
    await expect(optionsButton).toBeFocused();
    await expect(rootComment).toBeVisible();

    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-post-detail.png"),
      fullPage: true,
    });

    // 5b. Compartilhar: o texto so sai do clube depois que o autor libera
    const publicPath = new URL(page.url()).pathname.replace("/posts/", "/p/");
    const visitorContext = await browser.newContext();
    const visitor = await visitorContext.newPage();
    const publicUrl = new URL(publicPath, page.url()).toString();
    await visitor.goto(publicUrl);
    await expect(visitor.getByRole("heading", { name: "Este post é só para membros." })).toBeVisible();
    expect(await visitor.content()).not.toContain(uniqueKeyword);
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/
    );

    const shareButton = page.getByRole("button", {
      name: /^Compartilhar post de/,
    });
    await shareButton.click();
    const shareSheet = page.getByRole("dialog", { name: "Compartilhar" });
    await expect(
      shareSheet.getByRole("button", { name: "A frase acende" })
    ).toBeVisible();
    const releaseSwitch = shareSheet.getByRole("switch", {
      name: "Deixar compartilhar fora",
    });
    await expect(releaseSwitch).not.toBeChecked();
    await releaseSwitch.click();
    await expect(releaseSwitch).toBeChecked();
    await expect(releaseSwitch).toBeEnabled();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-compartilhar.png"),
    });

    const downloadPromise = page.waitForEvent("download", { timeout: 40_000 });
    await shareSheet.getByRole("button", { name: "Baixar para postar" }).click();
    expect((await downloadPromise).suggestedFilename()).toMatch(
      /^grupinho-frase\.(mp4|png)$/
    );
    await page.keyboard.press("Escape");
    await expect(shareButton).toBeFocused();

    await visitor.goto(publicUrl);
    await expect(visitor.getByText(postBody).first()).toBeVisible();
    await visitor.screenshot({
      path: capturePath(testInfo.project.name, "post-visto-de-fora.png"),
      fullPage: true,
    });
    await visitorContext.close();

    // Quem ja e membro cai direto no post de dentro
    await page.goto(publicPath);
    await expect(page).toHaveURL(/\/posts\//);

    // 6. Busca FTS5 real em /busca
    await page.goto(`/busca?q=${encodeURIComponent(uniqueKeyword)}`);
    await expect(page.getByText(postBody)).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-busca.png"),
      fullPage: true,
    });

    // 6b. Vitrine: votar no projeto de outra pessoa, publicar e editar o proprio
    const otherProject = `Café ${uniqueKeyword}`;
    const ownProject = `Rebranding ${uniqueKeyword}`;
    seedLocalProject(otherProject);
    await page.goto("/vitrine");
    const voteButton = page.getByRole("button", {
      name: new RegExp(`^Vota(r|do) em ${otherProject}`),
    });
    await voteButton.click();
    await expect(voteButton).toHaveAttribute("aria-pressed", "true");
    await expect(voteButton).toHaveAccessibleName(/, 1 voto$/);
    await expect(page).toHaveURL(/\/vitrine$/);

    await page.getByRole("button", { name: "Publicar projeto" }).click();
    const newProject = page.getByRole("dialog", { name: "Novo projeto" });
    await newProject.getByLabel("Nome do projeto").fill(ownProject);
    await newProject
      .getByRole("textbox", { name: "O que foi feito" })
      .fill("Marca, embalagem e doze modelos de post.");
    await newProject.getByRole("switch", { name: "Ainda em andamento" }).click();
    await newProject.getByRole("button", { name: "Publicar projeto" }).click();
    await expect(page.getByText("Projeto publicado.")).toBeVisible();
    await expect(page.getByRole("link", { name: ownProject })).toBeVisible();
    await expect(
      page.getByRole("button", { name: `Votar em ${ownProject}` })
    ).toHaveCount(0);
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-vitrine.png"),
      fullPage: true,
    });

    await page.getByRole("link", { name: ownProject }).click();
    await expect(
      page.getByRole("heading", { name: ownProject, level: 1 })
    ).toBeVisible();
    await expect(page.getByText("Em andamento", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /^Mais opções do post/ }).click();
    await page.getByRole("menuitem", { name: "Editar" }).click();
    const editProject = page.getByRole("dialog", { name: "Editar projeto" });
    await editProject.getByLabel("Nome do projeto").fill(`${ownProject} final`);
    await editProject.getByRole("switch", { name: "Ainda em andamento" }).click();
    await editProject.getByRole("button", { name: "Salvar projeto" }).click();
    await expect(
      page.getByRole("heading", { name: `${ownProject} final`, level: 1 })
    ).toBeVisible();
    await expect(page.getByText("Em andamento", { exact: true })).toBeHidden();

    await page.goto("/vitrine?ordem=votados");
    await expect(page.getByRole("link", { name: otherProject })).toBeVisible();
    await page.goto(`/membros/${handle}?aba=projetos`);
    await expect(
      page.getByRole("link", { name: `${ownProject} final` })
    ).toBeVisible();

    // 7. Diretorio, que nao mostra a propria pessoa, e pagina de perfil
    const mentioned = seedLocalMember("Lia Mota");
    await page.goto("/membros");
    await expect(page).toHaveURL(/\/busca\?ver=pessoas/);
    await expect(page.getByText(`@${mentioned}`)).toBeVisible();
    await expect(
      page.getByRole("main").getByText(`@${handle}`)
    ).toHaveCount(0);
    await page.goto(`/membros/${handle}`);
    await expect(
      page.getByRole("main").getByText("Marina Strategist", { exact: true }).first()
    ).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-perfil.png"),
      fullPage: true,
    });

    const flip = page.getByRole("button", { name: "Virar a carteirinha" });
    await flip.click();
    await expect(flip).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "Compartilhar carteirinha" }).click();
    await expect(
      page
        .getByRole("dialog", { name: "Compartilhar carteirinha" })
        .getByRole("button", { name: "A carteirinha gira e carimba" })
    ).toBeVisible();
    await page.keyboard.press("Escape");

    // Salvar um post: pelo botao no desktop, pelo menu no celular
    const profileCard = page.getByRole("article").filter({ hasText: postBody });
    const saveButton = profileCard.getByRole("button", { name: /^Salvar post/ });
    if (await saveButton.isVisible()) {
      await saveButton.click();
    } else {
      await profileCard.getByRole("button", { name: /^Mais opções/ }).click();
      await page.getByRole("menuitem", { name: "Salvar" }).click();
    }
    await expect(page.getByText("Salvo no seu perfil.")).toBeVisible();
    await page.getByRole("link", { name: "Salvos" }).click();
    await expect(page).toHaveURL(/aba=salvos/);
    await expect(page.getByText(postBody)).toBeVisible();

    // Mencao: sugestao pelo teclado e pelo toque, e link para o perfil
    await page.goto(new URL(publicPath, page.url()).toString());
    const commentField = page.getByRole("textbox", { name: "Comentário" });
    await commentField.pressSequentially(`Chama a @${mentioned.slice(0, 6)}`);
    const suggestion = page
      .getByRole("listbox", { name: "Mencionar" })
      .getByRole("option", { name: new RegExp(`@${mentioned}`) });
    await expect(suggestion).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-mencao.png"),
    });
    await commentField.press("Escape");
    await expect(suggestion).toBeHidden();
    await commentField.fill("");
    await commentField.pressSequentially(`Chama a @${mentioned.slice(0, 6)}`);
    await suggestion.click();
    await expect(commentField).toHaveValue(`Chama a @${mentioned} `);
    await expect(commentField).toBeFocused();
    await commentField.pressSequentially("pra conversa");
    await page.getByRole("button", { name: "Comentar", exact: true }).click();
    await expect(
      page.getByRole("link", { name: `@${mentioned}` })
    ).toHaveAttribute("href", `/membros/${mentioned}`);

    // Aviso de resposta, que deixa de ser novo depois de visto
    seedLocalReply({
      postBodySnippet: uniqueKeyword,
      body: "Vou roubar essa.",
      mentionHandle: handle,
    });
    let seenRequests = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/avisos")) {
        seenRequests += 1;
      }
    });
    await page.goto("/avisos");
    await expect(page.getByRole("heading", { name: "Novos" })).toBeVisible();
    await expect(page.getByText(/comentou no seu post: “Vou roubar essa.”/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: /mencionou você: “Vem ver, @/ })
    ).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-avisos.png"),
      fullPage: true,
    });
    await expect(async () => {
      const response = await page.request.get("/api/avisos");
      expect(await response.json()).toMatchObject({ count: 0 });
    }).toPass();
    // Marcar como lido nao redesenha a pagina: o destaque fica e o envio e um so
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Novos" })).toBeVisible();
    expect(seenRequests).toBe(1);

    // Mensagem direta: achar a pessoa, escrever, receber, apagar e bloquear
    await page.goto("/mensagens");
    await page.getByRole("combobox", { name: "Procurar uma pessoa" }).fill(mentioned);
    await page.getByRole("option", { name: new RegExp(`@${mentioned}`) }).click();
    await expect(page).toHaveURL(new RegExp(`/mensagens/${mentioned}$`));
    const messageField = page.getByRole("textbox", {
      name: "Mensagem para Lia Mota",
    });
    const chat = page.getByRole("log", { name: "Conversa com Lia Mota" });
    await messageField.fill("Oi, Lia! Como você cobra por pacote?");
    await page.getByRole("button", { name: "Enviar mensagem" }).click();
    await expect(chat.getByText("Como você cobra por pacote?")).toBeVisible();
    await expect(messageField).toHaveValue("");
    seedLocalMessage({
      from: mentioned,
      to: handle,
      body: "Por entrega. Mando o modelo.",
    });
    await expect(chat.getByText("Mando o modelo.")).toBeVisible({
      timeout: 15_000,
    });
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-conversa.png"),
    });
    // Ver a mensagem com a conversa aberta ja conta como ler
    await expect(async () => {
      const response = await page.request.get("/api/avisos");
      expect(await response.json()).toMatchObject({ messages: { count: 0 } });
    }).toPass();

    await chat.getByRole("button", { name: /^Opções da mensagem/ }).last().click();
    await page.getByRole("menuitem", { name: "Denunciar" }).click();
    await page.getByRole("button", { name: "Enviar denúncia" }).click();
    await expect(page.getByText(/Denúncia enviada/)).toBeVisible();
    await page.getByRole("button", { name: "Fechar", exact: true }).click();
    await chat.getByRole("button", { name: /^Opções da mensagem/ }).first().click();
    await page.getByRole("menuitem", { name: "Apagar" }).click();
    await page
      .getByRole("alertdialog", { name: "Apagar a mensagem?" })
      .getByRole("button", { name: "Apagar" })
      .click();
    await expect(chat.getByText("Como você cobra por pacote?")).toHaveCount(0);

    await page.getByRole("button", { name: "Opções da conversa" }).click();
    await page.getByRole("menuitem", { name: "Bloquear" }).click();
    await page
      .getByRole("alertdialog", { name: "Bloquear Lia Mota?" })
      .getByRole("button", { name: "Bloquear" })
      .click();
    await expect(page.getByText("Você bloqueou Lia Mota.")).toBeVisible();
    await expect(messageField).toHaveCount(0);
    await page.getByRole("button", { name: "Desbloquear" }).click();
    await expect(messageField).toBeVisible();

    await page.getByRole("link", { name: "Voltar para as mensagens" }).click();
    await expect(page.getByRole("link", { name: /Lia Mota/ }).first()).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-mensagens.png"),
      fullPage: true,
    });

    // 7c. Metas em dupla: aceitar o convite, registrar a semana, encerrar e sair
    const month = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
    }).format(new Date());
    seedLocalGoalInvite({
      from: mentioned,
      to: handle,
      month,
      body: "Atualizar o portfólio",
    });
    await page.goto(`/metas?mes=${month}`);
    await page.getByRole("button", { name: "Aceitar" }).click();
    const goalField = page.getByLabel(/^Qual é a sua meta de/);
    await expect(goalField).toBeFocused();
    await goalField.fill("Fechar dois clientes");
    await page.getByRole("radio", { name: /Todos os membros/ }).check();
    await page.getByRole("button", { name: "Criar meta e aceitar" }).click();
    await expect(
      page.getByRole("heading", { name: "Fechar dois clientes" })
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Atualizar o portfólio" })
    ).toBeVisible();

    await page
      .getByLabel(/^O que andou nesta semana/)
      .fill("Mandei três propostas.");
    await page.getByRole("button", { name: "Registrar semana" }).click();
    await expect(page.getByText("Mandei três propostas.")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-metas.png"),
      fullPage: true,
    });

    await page.getByRole("button", { name: "Opções da sua meta" }).click();
    await page.getByRole("menuitem", { name: "Encerrar" }).click();
    await page.getByRole("button", { name: "Cumpri", exact: true }).click();
    await expect(page.getByText("Cumprida", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Opções da dupla" }).click();
    await page.getByRole("menuitem", { name: "Sair da dupla" }).click();
    await page
      .getByRole("alertdialog", { name: "Sair da dupla?" })
      .getByRole("button", { name: "Sair" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Atualizar o portfólio" })
    ).toHaveCount(0);

    // 8. Exportacao LGPD via /api/account/export (autenticado)
    const exportResponse = await page.request.get("/api/account/export");
    expect(exportResponse.status()).toBe(200);
    expect(exportResponse.headers()["cache-control"]).toContain("no-store");
    const exportData = (await exportResponse.json()) as Record<string, unknown>;
    expect(exportData.user).toBeTruthy();
    expect(exportData.goals).toMatchObject([{ body: "Fechar dois clientes" }]);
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
    await expect(
      page.getByRole("heading", { name: "Convites" })
    ).toBeVisible();
    const adminInviteNote = `E2E Admin ${uniqueSuffix}`;
    await page.getByLabel(/^Nota/).fill(adminInviteNote);
    await page.getByRole("button", { name: "Criar convite" }).click();
    await expect(page.getByText(adminInviteNote)).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-admin-convites.png"),
      fullPage: true,
    });

    await page.goto("/admin/membros");
    await page.getByRole("searchbox", { name: "Buscar membro" }).fill(`@${handle}`);
    await page.getByRole("searchbox", { name: "Buscar membro" }).press("Enter");
    await expect(page).toHaveURL(/busca=/);
    await expect(page.getByRole("listitem").filter({ hasText: email })).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-admin-membros.png"),
      fullPage: true,
    });

    await page.goto("/admin/lista");
    const waitingRow = page.getByRole("listitem").filter({ hasText: waitingEmail });
    await waitingRow.getByRole("button", { name: "Convidar" }).click();
    await expect(
      waitingRow.getByRole("button", { name: "Copiar link" })
    ).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-admin-lista.png"),
      fullPage: true,
    });
    await waitingRow
      .getByRole("button", { name: "Remover Joana Espera da lista" })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Remover" })
      .click();
    await expect(waitingRow).toHaveCount(0);

    await page.goto("/admin/denuncias");
    await expect(page.getByText("Revisão de teste E2E")).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-admin-denuncias.png"),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Arquivar denúncia" }).first().click();
    await expect(page.getByText("Revisão de teste E2E")).toBeHidden();

    // Live: marcar, abrir, conversar e encerrar
    await page.route("https://www.youtube-nocookie.com/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>video</title>" })
    );
    const liveTitle = `Live ${uniqueSuffix}`;
    await page.goto("/admin/lives");
    await page.getByRole("button", { name: "Marcar live" }).click();
    const liveForm = page.getByRole("dialog", { name: "Marcar live" });
    await liveForm.getByLabel("Título").fill(liveTitle);
    await liveForm.getByLabel("Quem fala", { exact: true }).fill("Helena Prado");
    await liveForm.getByLabel(/Dia e hora/).fill("2030-01-10T20:00");
    await liveForm.getByLabel("Link do YouTube").fill("https://youtu.be/dQw4w9WgXcQ");
    await liveForm.getByRole("button", { name: "Marcar live" }).click();
    const liveRow = page.getByRole("listitem").filter({ hasText: liveTitle });
    await liveRow.getByRole("button", { name: "Abrir sala" }).click();
    await liveRow.getByRole("link", { name: "Entrar na sala" }).click();
    await expect(page.getByRole("heading", { name: liveTitle })).toBeVisible();
    await page.getByLabel("Mensagem", { exact: true }).fill("Chegou todo mundo?");
    await page.getByLabel("Mensagem", { exact: true }).press("Enter");
    await expect(
      page.getByRole("log").getByText("Chegou todo mundo?")
    ).toBeVisible();
    await page.getByRole("button", { name: "Reagir com coração" }).click();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-sala.png"),
    });
    await page.goto("/admin/lives");
    await liveRow.getByRole("button", { name: "Encerrar" }).click();
    await expect(liveRow.getByText("Encerrada")).toBeVisible();
    await page.goto("/lives");
    await expect(page.getByText(liveTitle)).toBeVisible();
    await page.goto("/admin/lives");
    await liveRow.getByRole("button", { name: "Apagar" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Apagar live" }).click();
    await expect(liveRow).toHaveCount(0);

    // Palavrinha: o admin marca, a visita joga sem conta e o membro tambem
    clearLocalWords();
    await page.goto("/palavrinha");
    await expect(
      page.getByRole("heading", { name: "A Palavrinha ainda não começou" })
    ).toBeVisible();
    await page.goto("/admin/palavrinha");
    await page.getByRole("button", { name: "Marcar palavras" }).click();
    const wordsForm = page.getByRole("dialog", { name: "Marcar palavras" });
    await wordsForm
      .getByLabel("Palavras e dicas")
      .fill("LIMÃO | Fruta azeda. Tempera o peixe.\nBANANA | Fruta doce.");
    await wordsForm.getByRole("button", { name: "Marcar palavras" }).click();
    await expect(page.getByText("2 palavras marcadas.")).toBeVisible();
    await expect(page.getByText("No ar")).toBeVisible();
    await expect(page.getByText("Último dia com palavra: amanhã.")).toBeVisible();

    const playerContext = await browser.newContext({
      viewport: page.viewportSize(),
    });
    const player = await playerContext.newPage();
    const response = await player.goto("/palavrinha");
    // A resposta e a segunda dica nao chegam antes da hora, nem escondidas no
    // codigo da pagina.
    expect(await response?.text()).not.toMatch(/lim[aã]o|peixe/i);
    await expect(player.getByText("Dica: Fruta azeda.")).toBeVisible();
    await expect(player.getByText("Tentativa 1 de 6")).toBeVisible();
    const attempts = player.getByRole("list", { name: "Tentativas" });
    for (const letter of "MILHO") {
      await player.getByRole("button", { name: letter, exact: true }).click();
    }
    await player.getByRole("button", { name: "Tentar" }).click();
    await expect(
      attempts.getByText("MILHO: M em outro lugar, I no lugar certo")
    ).toBeAttached();
    // Teclas antes de a pagina hidratar se perdem.
    await player.reload({ waitUntil: "networkidle" });
    await expect(attempts.getByText(/^MILHO:/)).toBeAttached();
    await player.keyboard.type("limao");
    await player.keyboard.press("Enter");
    await expect(
      player.getByRole("heading", { name: "Você acertou em 2 tentativas" })
    ).toBeFocused();
    await expect(player.getByText("Tempera o peixe.")).toBeVisible();
    await expect(
      player.getByText("A próxima palavra sai amanhã.")
    ).toBeVisible();
    await expect(
      player.getByRole("link", { name: "Pedir convite" })
    ).toBeVisible();
    await player.screenshot({
      path: capturePath(testInfo.project.name, "palavrinha.png"),
      fullPage: true,
    });
    await player.goto("/");
    await player.getByRole("link", { name: "Jogar agora" }).click();
    await expect(player).toHaveURL(/\/palavrinha$/);
    await playerContext.close();

    await page.goto("/palavrinha", { waitUntil: "networkidle" });
    await page.keyboard.type("LIMAO");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("heading", { name: "Você acertou de primeira" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Compartilhar resultado" }).click();
    await expect(
      page.getByRole("dialog", { name: "Compartilhar resultado" })
    ).toBeVisible();
    clearLocalWords();

    // 10. Privacidade e exclusao definitiva LGPD
    await page.goto("/conta/privacidade");
    await expect(page.getByRole("heading", { name: "Baixar seus dados" })).toBeVisible();
    await page.screenshot({
      path: capturePath(testInfo.project.name, "auth-privacidade.png"),
      fullPage: true,
    });

    await page.locator("#delete-confirmation").fill("EXCLUIR");
    await page
      .getByRole("button", { name: "Excluir minha conta" })
      .click();

    await expect(page).toHaveURL(/\/($|entrar)/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
