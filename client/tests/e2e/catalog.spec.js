import { test, expect } from "@playwright/test";

test("catalog loads and filters available models", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Una invitación que da ganas de abrir y compartir" })
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Elegí tu estilo" })).toBeVisible();

  await page.getByRole("button", { name: "Casamientos" }).click();
  await expect(page.getByText(/\d+ modelos disponibles/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver demo en vivo" }).first()).toBeVisible();
});

test("request form submits a draft request", async ({ page }) => {
  await page.route("**/api/invitations", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Borrador creado correctamente",
          invitation: {
            slug: "boda-prueba-1234",
            status: "draft",
          },
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto("/solicitar");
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
  await page.getByRole("button", { name: "Enviar solicitud para armar mi demo" }).click();

  await expect(page.getByText("Solicitud registrada")).toBeVisible();
  await expect(page.getByText(/boda-prueba-\d+/)).toBeVisible();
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

  await page.goto("/demo-vintage-boda");
  await expect(page.getByRole("heading", { name: "Tenés una invitación" })).toBeVisible();
  await page.getByRole("button", { name: "Abrir invitación" }).click();
  await expect(page.getByRole("heading", { name: "Boda Vintage" }).last()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Envío desactivado en la demo" })
  ).toBeVisible();
});
