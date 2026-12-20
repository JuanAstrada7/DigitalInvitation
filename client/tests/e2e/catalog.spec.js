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

  await page.getByRole("button", { name: "Casamientos" }).click();
  await expect(page.getByText(/\d+ modelos disponibles/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver demo en vivo" }).first()).toBeVisible();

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

test("request, manual activation, RSVP, and host panel use the real API", async ({
  page,
}) => {
  await page.goto("/solicitar", { waitUntil: "domcontentloaded" });
  await page
    .getByRole("textbox", { name: "Ej. Nos Casamos • Camila & Tomás" })
    .fill("Boda de prueba");
  await page
    .locator('input[type="datetime-local"]')
    .fill("2027-06-20T18:30");
  await page
    .getByRole("textbox", { name: "Ej. Camila Gómez" })
    .fill("Anfitrión de prueba");
  await page
    .getByRole("textbox", { name: "Ej. 351 123 4567" })
    .fill("3511234567");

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
          hosts: ["Ana & Martín"],
          eventDate: "2027-06-20T18:30:00.000Z",
          dressCode: "Elegante",
          welcomeMessage: "Bienvenidos",
          musicUrl: "",
          coverImage: "",
          galleryImages: [],
        },
        locations: {},
        giftRegistry: { enabled: false },
      }),
    });
  });

  await page.goto("/demo-vintage-boda", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Tenés una invitación" })).toBeVisible();
  await page.getByRole("button", { name: "Abrir invitación" }).click();
  await expect(page.getByRole("heading", { name: "Boda Vintage" }).last()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Envío desactivado en la demo" })
  ).toBeVisible();
});
