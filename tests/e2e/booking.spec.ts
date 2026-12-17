import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, account: string, password = "carenage123") {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(`${account}@carenage.test`);
  await page.getByPlaceholder("Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("un mauvais mot de passe est refusé", async ({ page }) => {
  await login(page, "armateur", "mauvais");
  await expect(page.getByText("Identifiants invalides")).toBeVisible();
});

test("sans connexion, on est renvoyé vers /login", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
});

test("un armateur ne peut pas ouvrir les pages des autres rôles", async ({ page }) => {
  await login(page, "armateur");
  await expect(page).toHaveURL(/\/dashboard$/);
  for (const path of ["/admin", "/requests"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dashboard$/);
  }
});

test("parcours complet : navire, demande, acceptation, suivi", async ({ browser }) => {
  const vessel = `Navire ${Date.now()}`;
  // Deux contextes = deux personnes connectées en même temps
  const owner = await (await browser.newContext()).newPage();
  const yard = await (await browser.newContext()).newPage();

  await login(owner, "armateur");
  await owner.getByRole("link", { name: "Mes navires" }).first().click();
  await owner.getByPlaceholder("Nom du navire").fill(vessel);
  await owner.getByPlaceholder("Longueur (m)").fill("120");
  await owner.getByPlaceholder("Tirant d'eau (m)").fill("5");
  await owner.getByRole("button", { name: "Ajouter" }).click();
  await expect(owner.getByText("Navire ajouté.")).toBeVisible();

  await owner.goto("/search");
  await owner.getByLabel("Navire").selectOption({ label: `${vessel} (120 m, 5 m)` });
  await owner.getByLabel("Port").fill("marseille");
  await owner.getByRole("button", { name: "Rechercher" }).click();
  await owner.getByRole("button", { name: "Demander ce créneau" }).click();
  await expect(owner).toHaveURL(/\/bookings$/);
  const booking = owner.getByRole("listitem").filter({ hasText: vessel });
  await expect(booking).toContainText("En attente");

  await login(yard, "chantier");
  await yard.getByRole("link", { name: "Demandes reçues" }).first().click();
  const received = yard.getByRole("listitem").filter({ hasText: vessel });
  await received.getByRole("button", { name: "Accepter" }).click();
  await expect(received).toContainText("Acceptée");
  await expect(received.getByRole("button")).toHaveCount(0);

  await owner.reload();
  await expect(booking).toContainText("Acceptée");
});
