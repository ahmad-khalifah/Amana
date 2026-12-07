import { expect, test } from "@playwright/test";

const languages = [
  { code: "en", dir: "ltr", title: "Design system", banner: "Demo — not real money", openDialog: "Open a dialog", dialog: "Confirm exchange" },
  { code: "ha", dir: "ltr", title: "Tsarin zane", banner: "Gwaji — ba kuɗi na gaske ba", openDialog: "Buɗe akwatin magana", dialog: "Tabbatar da canji" },
  { code: "ar", dir: "rtl", title: "نظام التصميم", banner: "تجريبي — ليست أموالاً حقيقية", openDialog: "فتح نافذة حوار", dialog: "تأكيد التحويل" },
] as const;

for (const lang of languages) {
  test.describe(`design system in ${lang.code}`, () => {
    test.beforeEach(async ({ context }) => {
      await context.addCookies([{ name: "NEXT_LOCALE", value: lang.code, url: `${test.info().project.use.baseURL}` }]);
    });

    test("renders in the right language and direction with the demo banner", async ({ page }) => {
      await page.goto("/design-system");
      await expect(page.locator("html")).toHaveAttribute("dir", lang.dir);
      await expect(page.locator("html")).toHaveAttribute("lang", lang.code);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(lang.title);
      await expect(page.getByRole("status").first()).toContainText(lang.banner);
    });

    test("keeps amounts as left-to-right runs", async ({ page }) => {
      await page.goto("/design-system");
      const amounts = page.locator("bdi[dir=ltr]");
      await expect(amounts.first()).toBeVisible();
      for (const text of await amounts.allTextContents()) expect(text).not.toMatch(/[٠-٩]/);
    });

    test("opens a dialog, traps focus and closes with Escape", async ({ page }) => {
      await page.goto("/design-system");
      const trigger = page.getByRole("button", { name: lang.openDialog });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: lang.dialog });
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(dialog.locator(":focus")).toHaveCount(1);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    });
  });
}

test("shows a field error for an invalid amount", async ({ page }) => {
  await page.goto("/design-system");
  await page.getByLabel("Amount to exchange").fill("12.345");
  await page.getByRole("button", { name: "Continue" }).last().click();
  await expect(page.getByRole("alert").filter({ hasText: "Enter an amount" })).toBeVisible();
  await expect(page.getByLabel("Amount to exchange")).toHaveAttribute("aria-invalid", "true");
});

test("touch targets are at least 44px", async ({ page }) => {
  await page.goto("/design-system");
  for (const button of await page.getByRole("button").all()) {
    if (!(await button.isVisible())) continue;
    const box = await button.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});
