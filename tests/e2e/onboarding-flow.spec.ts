import { expect, test } from "@playwright/test";
import { latestEmailHtml, linkFrom } from "./helpers";

/**
 * The whole customer journey against a real local Supabase stack: sign up, confirm by email link,
 * the four onboarding steps, demo wallets with demo funding, sign out, sign in, password reset.
 * Runs only with E2E_SUPABASE=1 (the CI "journey" job).
 */
test.skip(!process.env.E2E_SUPABASE, "needs a local Supabase stack (E2E_SUPABASE=1)");
test.describe.configure({ mode: "serial" });

/** Screenshots of each step, uploaded by CI for design review. */
async function shot(page: import("@playwright/test").Page, name: string) {
  await page.screenshot({ path: `test-results/journey/${name}.png`, fullPage: true });
}

const email = `amina.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.test`;
const password = "Kept1nTrust";
const newPassword = "Kept1nTrust2";

test("sign up, confirm the email and finish onboarding", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");

  await page.goto("/welcome");
  await shot(page, "01-welcome");
  await page.getByRole("link", { name: "Create account" }).click();
  await shot(page, "02-sign-up");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await shot(page, "03-check-email");

  const confirm = linkFrom(await latestEmailHtml(email), "/auth/confirm");
  await page.goto(confirm);
  await expect(page).toHaveURL(/\/onboarding\/personal$/);
  await shot(page, "04-personal");

  await page.getByLabel("Full name, as on your ID").fill("Amina Bello");
  await page.getByRole("textbox", { name: "Phone number" }).fill("0801 234 5678");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/onboarding\/identity$/);
  await expect(page.getByText("the check is simulated")).toBeVisible();
  await shot(page, "05-identity");

  await page.getByRole("button", { name: "Run the simulated check" }).click();
  await expect(page).toHaveURL(/\/onboarding\/terms$/);
  await shot(page, "06-terms");

  await page.getByRole("button", { name: "Accept and open my wallets" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Tick the box to accept the terms." })).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Accept and open my wallets" }).click();
  await expect(page).toHaveURL(/\/onboarding\/done$/);
  await shot(page, "07-done");

  await page.getByRole("link", { name: "Go to my wallets" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Amina" })).toBeVisible();
  await expect(page.getByTestId("wallet-NGN")).toContainText("₦500,000.00");
  await expect(page.getByTestId("wallet-SAR")).toContainText("0.00");
  await shot(page, "08-home");

  // Skipping ahead is not possible once onboarding is complete, and back-steps redirect home.
  await page.goto("/onboarding/identity");
  await expect(page).toHaveURL(/\/home$/);

  await page.goto("/profile");
  await expect(page.getByText("+2348012345678")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("sign in again, with a wrong password first", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill("WrongPassword1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Email or password is incorrect." })).toBeVisible();
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByTestId("wallet-NGN")).toContainText("₦500,000.00");
});

test("reset the password by email link", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "reset link" })).toBeVisible();

  const html = await latestEmailHtml(email);
  await page.goto(linkFrom(html, "type=recovery"));
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page.getByLabel("Repeat the new password").fill(newPassword);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(/\/home$/);
});
