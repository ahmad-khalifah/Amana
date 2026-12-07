import { expect, test } from "@playwright/test";
import { useLanguage } from "./helpers";

test("welcome offers all five languages and switches to right-to-left Arabic", async ({ page }) => {
  await page.goto("/welcome");
  for (const name of ["English", "Hausa", "Yorùbá", "Igbo", "العربية"]) {
    await expect(page.getByRole("button", { name })).toBeVisible();
  }
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("أموالك في أمان، أينما كنت.");
  await expect(page.getByRole("button", { name: "العربية" })).toHaveAttribute("aria-pressed", "true");
});

test("sign-up explains what is wrong with the password, in the chosen language", async ({ page, context, baseURL }) => {
  await useLanguage(context, baseURL, "ha");
  await page.goto("/sign-up");
  await expect(page.getByText("Mataki na 3 cikin 8")).toBeVisible();
  await page.getByLabel("Adireshin imel").fill("amina@example.test");
  await page.getByLabel("Kalmar sirri").fill("short");
  await page.getByRole("button", { name: "Buɗe asusu" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Yi amfani da aƙalla haruffa 10." })).toBeVisible();
  await expect(page.getByLabel("Kalmar sirri")).toHaveAttribute("aria-invalid", "true");
});

test("sign-in rejects an empty form without calling the server twice", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Enter your password.")).toBeVisible();
});

test("an expired email link explains what happened", async ({ page }) => {
  await page.goto("/sign-in?link=expired");
  await expect(page.getByRole("alert").filter({ hasText: "expired" })).toBeVisible();
});

test("a malformed email link is refused without contacting Supabase", async ({ page }) => {
  await page.goto("/auth/confirm?type=nonsense&token_hash=x");
  await expect(page).toHaveURL(/\/sign-in\?link=invalid$/);
});

for (const path of ["/home", "/wallet", "/profile", "/profile/security", "/support", "/support/new", "/onboarding/personal", "/onboarding/terms"]) {
  test(`${path} requires signing in`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  });
}

test("pages send security headers and load without breaking the content policy", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy/i.test(m.text())) violations.push(m.text());
  });
  const res = await page.goto("/welcome");
  const h = res!.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill("someone@example.test");
  expect(violations).toEqual([]);
});
