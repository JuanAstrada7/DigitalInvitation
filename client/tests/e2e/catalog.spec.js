import { test, expect } from "@playwright/test";

test("catalog loads and filters available models", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(
    page.getByRole("heading", { name: "Una invitación que da ganas de abrir y compartir" })
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Elegí tu estilo" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Preguntas frecuentes" })).toBeVisible();
  await expect(
    page.getByRole("navigation").getByRole("img", {
      name: "Chin Chin Digital Invitaciones",
    })
  ).toHaveAttribute("src", "/assets/brand/Logo2.png");
  await expect(page.getByRole("navigation").getByRole("link", { name: "Panel" }))
    .toHaveCount(0);
  await expect(
    page.locator(".catalog-navbar").getByRole("link", {
      name: "Preguntas frecuentes",
    })
  ).toHaveAttribute("href", "#preguntas-frecuentes");

  const customCard = page.locator(".catalog-model-card--custom");
  await expect(customCard).toBeVisible();
  await expect(
    customCard.getByRole("heading", { name: "¿Buscás algo único?" })
  ).toBeVisible();
  await expect(customCard.getByText("Diseño a medida")).toBeVisible();
  await expect(
    customCard.getByRole("button", { name: /Explorar demo/ })
  ).toHaveCount(0);
  await expect(
    customCard.getByRole("link", { name: /Consultar presupuesto/ })
  ).toHaveAttribute("href", /wa\.me\/.*dise%C3%B1o%20a%20medida/i);

  await page.getByRole("button", { name: "Casamientos" }).click();
  await expect(page.getByText(/\d+ modelos disponibles/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver demo en vivo" }).first()).toBeVisible();
  await expect(customCard).toBeVisible();
  await expect(
    customCard.getByRole("link", { name: /Consultar presupuesto/ })
  ).toHaveAttribute("href", /Casamientos/);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: /Chin Chin Digital/ })
    .click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Chin Chin Digital Invitaciones" })
    .click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  const firstFaqQuestion = page.getByText("¿Qué incluye cada invitación?");
  await firstFaqQuestion.click();
  await expect(
    page.getByText(/Las opciones varían según el modelo/)
  ).toBeVisible();
  await expect(
    page.getByRole("contentinfo").getByText(/Chin Chin Digital\. Todos los derechos/)
  ).toBeVisible();
});

test("mobile navigation exposes section links in a collapsible menu", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const nav = page.locator(".catalog-navbar");
  const menuToggle = nav.getByRole("button", {
    name: "Abrir menú de navegación",
  });
  const mobileMenu = nav.locator("#catalog-mobile-menu");

  await expect(menuToggle).toBeVisible();
  await expect(mobileMenu).toBeHidden();
  await menuToggle.click();
  await expect(mobileMenu).toBeVisible();

  await mobileMenu.getByRole("link", { name: "Preguntas frecuentes" }).click();
  await expect(page).toHaveURL(/#preguntas-frecuentes$/);
  await expect(mobileMenu).toBeHidden();
});

test("catalog opens an on-demand interactive model preview", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".model-preview-dialog iframe")).toHaveCount(0);

  const previewTrigger = page.getByRole("button", {
    name: "Explorar demo interactiva de Vintage Romance",
    exact: true,
  });
  await previewTrigger.scrollIntoViewIfNeeded();
  await previewTrigger.click();

  const dialog = page.getByRole("dialog", {
    name: "Vista previa de Vintage Romance",
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("iframe")).toHaveAttribute(
    "src",
    "/demo-vintage-boda?preview=1"
  );
  await expect(dialog.locator("iframe")).toHaveAttribute(
    "title",
    "Invitación interactiva: Vintage Romance"
  );

  await dialog.getByRole("button", {
    name: "Cerrar vista previa de Vintage Romance",
  }).click();
  await expect(dialog).toBeHidden();
});

test("request, manual activation, RSVP, and host panel use the real API", async ({
  page,
}) => {
  await page.goto("/solicitar", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: /Título de la tarjeta/ }).fill("Boda de prueba");
  await page
    .locator('input[type="datetime-local"]')
    .fill("2027-06-20T18:30");
  await page.getByRole("textbox", { name: /Tu nombre/ }).fill("Anfitrión de prueba");
  await page.getByRole("textbox", { name: /Tu WhatsApp/ }).fill("3511234567");

  const createResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/invitations") &&
      response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Enviar solicitud para armar mi demo" }).click();

  const createResponse = await createResponsePromise;
  expect(createResponse.status()).toBe(201);
  expect(createResponse.headers()["x-request-id"]).toBeTruthy();
  const { invitation } = await createResponse.json();
  expect(invitation.status).toBe("draft");

  await expect(page.getByText("Solicitud registrada")).toBeVisible();
  await expect(page.getByText(invitation.slug)).toBeVisible();
  await page.getByRole("button", { name: "OK" }).click();
  await expect(
    page.getByRole("button", { name: "Copiar código" })
  ).toBeVisible();

  const activationResponse = await page.request.patch(
    `http://127.0.0.1:4001/api/invitations/${invitation.slug}/activate`,
    {
      headers: {
        Authorization: "Bearer e2e-only-admin-token",
      },
    }
  );
  expect(activationResponse.status()).toBe(200);

  await page.goto(`/${invitation.slug}`, { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Boda de prueba" }).first()
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Ej. Juan Pérez" }).fill("Invitado E2E");
  await page.getByRole("button", { name: "Enviar confirmación" }).click();
  await expect(page.getByText("¡Confirmación enviada!")).toBeVisible();
  await page.getByRole("button", { name: "OK" }).click();

  const duplicateResponse = await page.request.post(
    "http://127.0.0.1:4001/api/guests",
    {
      data: {
        slug: invitation.slug,
        fullName: "Invitado E2E",
        attending: true,
        companions: 0,
      },
    }
  );
  expect(duplicateResponse.status()).toBe(409);

  await page.goto(`/panel/${invitation.slug}#token=${invitation.hostToken}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByText("Invitado E2E")).toBeVisible();
});

test("public active invitation loads RSVP and rejects demo RSVP submission", async ({
  page,
}) => {
  await page.route("**/api/invitations/demo-vintage-boda", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        slug: "demo-vintage-boda",
        status: "active",
        templateId: "Vintage",
        eventData: {
          eventType: "wedding",
          title: "Boda Vintage",
          hosts: ["Ana", "Martín"],
          eventDate: "2027-06-20T18:30:00.000Z",
          dressCode: "Elegante",
          welcomeMessage: "Bienvenidos",
          musicUrl: "/assets/demos/music/casamiento.mp3",
          coverImage: "/assets/demos/bodas/vintage-cover.webp",
          galleryImages: [],
          cardPrice: 12500,
        },
        locations: {},
        giftRegistry: { enabled: false },
      }),
    });
  });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/demo-vintage-boda", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Tenés una invitación" })).toBeVisible();
  await page.getByRole("button", { name: "Abrir invitación" }).click();
  await expect(
    page.getByRole("heading", { name: "Boda Vintage", level: 1 })
  ).toBeVisible();
  await expect(page.locator(".invitation-cover__monogram")).toHaveText("A · M");
  const weddingRsvpSection = page.locator(".invitation-section--rsvp");
  await expect(
    weddingRsvpSection.getByText("Restricciones alimentarias")
  ).toBeVisible();
  await expect(
    weddingRsvpSection.getByText("¿Qué canción no puede faltar?")
  ).toBeVisible();
  await expect(
    weddingRsvpSection.getByText("Mensaje para los anfitriones")
  ).toBeVisible();
  const musicPlayer = page.locator(".invitation-music-player");
  await expect(musicPlayer).toHaveCSS("position", "fixed");
  await expect(musicPlayer).toHaveCSS("top", "64px");
  const musicToggle = page.getByRole("button", { name: "Reproducir música" });
  await expect(musicToggle).toBeVisible();
  expect(
    await musicPlayer.evaluate((element) => element.getBoundingClientRect().width)
  ).toBeLessThan(160);
  const audio = musicPlayer.locator("audio");
  await expect(audio).toHaveAttribute(
    "src",
    "/assets/demos/music/casamiento.mp3"
  );
  expect(await audio.getAttribute("controls")).toBeNull();
  await musicToggle.click();
  const pauseToggle = page.getByRole("button", { name: "Pausar música" });
  await expect(pauseToggle).toHaveAttribute("aria-pressed", "true");
  await pauseToggle.click();
  await expect(
    page.getByRole("button", { name: "Reproducir música" })
  ).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".invitation-card-price__amount")).toContainText(
    "12.500"
  );
  await expect(page.locator(".invitation-thank-you")).toContainText(
    "Gracias por acompañarnos"
  );
  await expect(
    page.locator(".invitation-thank-you__message")
  ).toContainText("Nos alegra que nos acompañes");
  await expect(
    page.getByRole("button", { name: "Envío desactivado en la demo" })
  ).toBeVisible();
});

test("RSVP questions and pending card price follow the event type", async ({
  page,
}) => {
  const fixtures = [
    {
      slug: "demo-birthday-rsvp",
      eventType: "birthday",
      title: "Cumpleaños de prueba",
      showOptionalQuestions: false,
    },
    {
      slug: "demo-communion-rsvp",
      eventType: "communion",
      title: "Bautismo de prueba",
      showOptionalQuestions: false,
    },
    {
      slug: "demo-quince-rsvp",
      eventType: "quinceanera",
      title: "Mis 15 de prueba",
      showOptionalQuestions: true,
      showPendingCardPrice: true,
    },
    {
      slug: "demo-wedding-price-rsvp",
      eventType: "wedding",
      title: "Casamiento de prueba",
      showOptionalQuestions: true,
      showPendingCardPrice: true,
    },
  ];

  await page.route("**/api/invitations/*", async (route) => {
    const slug = new URL(route.request().url()).pathname.split("/").pop();
    const fixture = fixtures.find((item) => item.slug === slug);
    if (!fixture) {
      await route.continue();
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        slug: fixture.slug,
        status: "active",
        templateId: "Vintage",
        eventData: {
          eventType: fixture.eventType,
          title: fixture.title,
          hosts: ["Anfitrión"],
          eventDate: "2027-06-20T18:30:00.000Z",
          musicUrl: "/assets/demos/music/cumpleanos.mp3",
          coverImage: "/assets/demos/bodas/vintage-cover.webp",
          galleryImages: [],
          cardPrice: 0,
        },
        locations: {},
        giftRegistry: { enabled: false },
      }),
    });
  });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const fixture of fixtures) {
    await page.goto(`/${fixture.slug}`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Abrir invitación" }).click();
    await expect(
      page.getByRole("heading", { name: fixture.title, level: 1 })
    ).toBeVisible();

    const rsvpSection = page.locator(".invitation-section--rsvp");
    const restrictions = rsvpSection.getByText("Restricciones alimentarias");
    const songRequest = rsvpSection.getByText("¿Qué canción no puede faltar?");
    if (fixture.showOptionalQuestions) {
      await expect(restrictions).toBeVisible();
      await expect(songRequest).toBeVisible();
      await expect(
        rsvpSection.getByText(
          fixture.eventType === "wedding"
            ? "Mensaje para los anfitriones"
            : "Mensaje para quien festeja"
        )
      ).toBeVisible();
    } else {
      await expect(restrictions).toHaveCount(0);
      await expect(songRequest).toHaveCount(0);
      await expect(
        rsvpSection.getByText("Mensaje para los anfitriones")
      ).toHaveCount(0);
    }

    if (fixture.showPendingCardPrice) {
      await expect(
        page.locator(".invitation-card-price__amount")
      ).toHaveText("A confirmar");
    }
    if (fixture.eventType !== "wedding") {
      await expect(
        page.locator(".invitation-thank-you__title")
      ).toHaveText("Gracias por acompañarme");
    } else {
      await expect(
        page.locator(".invitation-thank-you__title")
      ).toHaveText("Gracias por acompañarnos");
    }

    if (!fixture.showPendingCardPrice) {
      await expect(
        page.locator(".invitation-card-price__amount")
      ).toHaveCount(0);
    }

    if (fixture.slug === "demo-birthday-rsvp") {
      await page.setViewportSize({ width: 320, height: 640 });
      const musicToggle = page.getByRole("button", {
        name: "Reproducir música",
      });
      const buttonBounds = await musicToggle.boundingBox();
      expect(buttonBounds).not.toBeNull();
      expect(buttonBounds.x).toBeGreaterThanOrEqual(0);
      expect(buttonBounds.x + buttonBounds.width).toBeLessThanOrEqual(320);
      expect(buttonBounds.width).toBe(48);
      await expect(
        page.locator(".invitation-music-player__hint")
      ).toHaveText("Música");
      await page.setViewportSize({ width: 1280, height: 720 });
    }
  }
});
