import { expect, test } from "@playwright/test";
import { grantRoleForTest, latestEmailHtml, linkFrom, totp } from "./helpers";

/**
 * The whole customer journey against a real local Supabase stack: sign up, confirm by email link,
 * the four onboarding steps, demo wallets with demo funding, sign out, sign in, password reset.
 * Runs only with E2E_SUPABASE=1 (the CI "journey" job).
 */
test.skip(!process.env.E2E_SUPABASE, "needs a local Supabase stack (E2E_SUPABASE=1)");
test.describe.configure({ mode: "serial" });

/** Fails if anything on the page is wider than the screen (the phone would then shrink the page). */
async function fitsScreen(page: import("@playwright/test").Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

/** Screenshots of each step, uploaded by CI for design review. */
async function shot(page: import("@playwright/test").Page, name: string) {
  await page.screenshot({ path: `test-results/journey/${name}.png`, fullPage: true });
}

const email = `amina.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.test`;
const password = "Kept1nTrust";
const newPassword = "Kept1nTrust2";
/** Set by the admin test; the password reset after it must pass the two-step code. */
let adminTotpSecret = "";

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

  // The phone number from onboarding is on the personal details screen.
  await page.goto("/profile/personal");
  await expect(page.getByText("+2348012345678")).toBeVisible();
  await page.goto("/profile");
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

test("wallets, demo money, history and notifications", async ({ page, context }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home$/);

  // Dashboard: total, recent activity and the welcome notification.
  await expect(page.getByTestId("total-balance")).toContainText("₦500,000.00");
  await expect(page.getByRole("link", { name: /Demo funding \(NGN\)/ })).toBeVisible();
  await expect(page.getByTestId("unread-count")).toHaveText("1");
  await fitsScreen(page);
  await shot(page, "09-dashboard");

  // Add demo money, with a bad amount first.
  await page.getByRole("link", { name: "Add money" }).first().click();
  await expect(page).toHaveURL(/\/wallet\/NGN\/add$/);
  await page.getByLabel("Amount in naira").fill("12.345");
  await page.getByRole("button", { name: "Add demo money" }).click();
  await expect(page.getByText("Naira amounts can have at most 2 decimal places")).toBeVisible();
  await page.getByLabel("Amount in naira").fill("25,000.50");
  await shot(page, "10-add-money");
  await page.getByRole("button", { name: "Add demo money" }).click();

  // Receipt.
  await expect(page).toHaveURL(/\/transactions\/[0-9a-f-]{36}\?added=1$/);
  await expect(page.getByText("Demo money added to your naira wallet.")).toBeVisible();
  await expect(page.getByTestId("reference")).toHaveText(/\S{6,}/);
  await expect(page.getByText("₦25,000.50").first()).toBeVisible();
  await shot(page, "11-receipt");

  // Wallet detail and filtered history.
  await page.goto("/wallet/NGN");
  await expect(page.getByTestId("wallet-balance")).toContainText("₦525,000.50");
  await shot(page, "12-wallet-ngn");
  await page.goto("/transactions?type=deposit");
  await expect(page.getByTestId("history").getByRole("listitem")).toHaveCount(2);
  await page.getByRole("link", { name: "SAR", exact: true }).click();
  await expect(page.getByText("Nothing matches these filters")).toBeVisible();
  await page.getByRole("link", { name: "All types" }).click();
  await page.getByRole("link", { name: "All currencies" }).click();
  await expect(page).toHaveURL(/\/transactions$/);
  await shot(page, "13-history");

  // Notifications: one per posting, then all read.
  await page.goto("/notifications");
  await expect(page.getByText("Demo money added")).toHaveCount(2);
  await expect(page.getByText("₦25,000.50 was added to your NGN wallet.")).toBeVisible();
  await shot(page, "14-notifications");
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
  await page.goto("/home");
  await expect(page.getByTestId("unread-count")).toHaveCount(0);

  // Arabic: right to left, Latin digits for money.
  await context.addCookies([{ name: "NEXT_LOCALE", value: "ar", url: page.url() }]);
  await page.goto("/transactions");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await fitsScreen(page);
  await expect(page.getByTestId("history")).toContainText("25,000.50");
  await expect(page.getByTestId("history")).not.toContainText(/[٠-٩]/);
  await shot(page, "15-history-ar");
  await page.goto("/home");
  await expect(page.getByTestId("total-balance")).toBeVisible();
  await fitsScreen(page);
  await shot(page, "15b-home-ar");
});

test("exchange naira to riyal", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.getByRole("link", { name: "Exchange" }).first().click();
  await expect(page).toHaveURL(/\/exchange$/);
  await expect(page.getByTestId("rate")).toHaveText("1 NGN = 0.0025 SAR");

  // More than the balance: warned and blocked before any quote is made.
  await page.getByLabel("Amount in naira").fill("600000");
  await expect(page.getByText("You don't have enough naira for this exchange and its fee.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Review exchange" })).toBeDisabled();

  // ₦100,000 plus a ₦1,000 fee buys SAR 250.00 at the demo rate.
  await page.getByLabel("Amount in naira").fill("100,000");
  await expect(page.getByTestId("estimate")).toContainText("₦101,000.00");
  await expect(page.getByTestId("estimate")).toContainText("250.00");
  await shot(page, "16-exchange");
  await page.getByRole("button", { name: "Review exchange" }).click();

  await expect(page).toHaveURL(/\/exchange\/[0-9a-f-]{36}$/);
  const quoteUrl = page.url();
  await expect(page.getByTestId("quote")).toContainText("₦101,000.00");
  await expect(page.getByTestId("quote")).toContainText("₦424,000.50");
  await expect(page.getByTestId("countdown")).toContainText(/Rate held for [01]:\d\d/);
  await fitsScreen(page);
  await shot(page, "17-exchange-review");
  await page.getByRole("button", { name: "Confirm exchange" }).click();

  await expect(page).toHaveURL(/\/transactions\/[0-9a-f-]{36}\?exchanged=1$/);
  await expect(page.getByText("Exchange complete. Riyal added to your wallet.")).toBeVisible();
  await expect(page.getByTestId("receipt")).toContainText("1 NGN = 0.0025 SAR");
  await expect(page.getByTestId("receipt")).toContainText("250.00");
  await shot(page, "18-exchange-receipt");

  // The used quote cannot be confirmed again; it leads to its receipt.
  await page.goto(quoteUrl);
  await expect(page).toHaveURL(/\/transactions\/[0-9a-f-]{36}$/);

  await page.goto("/wallet/SAR");
  await expect(page.getByTestId("wallet-balance")).toContainText("250.00");
  await page.goto("/wallet/NGN");
  await expect(page.getByTestId("wallet-balance")).toContainText("₦424,000.50");
});

test("demo cards: virtual, physical delivery, freeze and payments", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home$/);

  await page.goto("/cards");
  await expect(page.getByText("No cards yet")).toBeVisible();
  await shot(page, "19-cards-empty");

  // Virtual: active at once, four digits only, no card network.
  await page.getByRole("button", { name: "Get a virtual card" }).click();
  await expect(page).toHaveURL(/\/cards\/[0-9a-f-]{36}\?new=1$/);
  const cardUrl = page.url().split("?")[0];
  await expect(page.getByText("Your virtual demo card is ready.")).toBeVisible();
  const face = page.getByTestId("card-virtual");
  await expect(face).toHaveAttribute("data-status", "active");
  await expect(face).toContainText(/•••• \d{4}/);
  await expect(face).not.toContainText(/\d{2}\/\d{2}/); // no expiry date on a demo card
  await expect(face).not.toContainText(/visa|mastercard/i);
  await fitsScreen(page);
  await shot(page, "20-card-virtual");

  // Pay SAR 50.00 at a demo hotel.
  await page.getByLabel("Amount in riyal").fill("50");
  await page.getByRole("button", { name: "Pay with demo card" }).click();
  await expect(page).toHaveURL(/\/transactions\/[0-9a-f-]{36}\?paid=1$/);
  await expect(page.getByText("Demo card payment complete.")).toBeVisible();
  await expect(page.getByTestId("receipt")).toContainText("Card payment");
  await expect(page.getByText("Card payment, Hotel, Makkah").first()).toBeVisible();
  await shot(page, "21-card-receipt");

  // Freeze: payments are declined; unfreeze.
  await page.goto(cardUrl);
  await expect(page.getByTestId("card-history").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Freeze card" }).click();
  await expect(page.getByText("This card is frozen. Payments are declined until you unfreeze it.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pay with demo card" })).toHaveCount(0);
  await shot(page, "22-card-frozen");
  await page.getByRole("button", { name: "Unfreeze card" }).click();
  await expect(page.getByRole("button", { name: "Freeze card" })).toBeVisible();

  // Physical: simulated delivery, then activation.
  await page.goto("/cards/new");
  await page.getByRole("button", { name: "Order demo card" }).click();
  await expect(page.getByText("Enter an address, a city and a country.")).toBeVisible();
  await page.getByLabel("Address", { exact: true }).fill("12 Bompai Road");
  await page.getByLabel("City").fill("Kano");
  await page.getByRole("button", { name: "Order demo card" }).click();
  await expect(page).toHaveURL(/\/cards\/[0-9a-f-]{36}\?new=1$/);
  await expect(page.getByText("Delivering to Kano, Nigeria")).toBeVisible();
  for (const step of ["In production", "On its way", "Delivered"]) {
    await page.getByRole("button", { name: "Demo: move to the next step" }).click();
    await expect(page.getByTestId("delivery").locator('[aria-current="step"]')).toContainText(step);
  }
  await shot(page, "23-card-delivered");
  await page.getByRole("button", { name: "Activate card" }).click();
  await expect(page.getByTestId("card-physical")).toHaveAttribute("data-status", "active");

  // Riyal went down by the card payment; the dashboard shows a card.
  await page.goto("/wallet/SAR");
  await expect(page.getByTestId("wallet-balance")).toContainText("200.00");
  await page.goto("/home");
  await expect(page.getByTestId("card-overview")).toBeVisible();
  await fitsScreen(page);
});

test("profile settings and the support centre", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home$/);

  // Profile lists every settings screen.
  await page.goto("/profile");
  for (const name of ["Personal details", "Security", "Notifications", "Privacy", "Terms and privacy", "Help and support"]) {
    await expect(page.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
  await fitsScreen(page);

  // Contact details: a new phone number, in local format, is saved in international format.
  await page.getByRole("link", { name: /Personal details/ }).click();
  await page.getByLabel("New phone number").fill("0809 876 5432");
  await page.getByRole("button", { name: "Save phone number" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your phone number was updated." })).toBeVisible();
  await page.reload();
  await expect(page.getByText("+2348098765432")).toBeVisible();
  await fitsScreen(page);

  // Privacy: hide balances, and the home screen shows dots instead of amounts.
  await page.goto("/profile/privacy");
  await page.getByRole("switch", { name: /Hide balances/ }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await page.goto("/home");
  await expect(page.getByTestId("total-balance")).toContainText("••••••");
  await expect(page.getByTestId("total-balance")).not.toContainText("₦");
  await page.goto("/profile/privacy");
  await page.getByRole("switch", { name: /Hide balances/ }).uncheck();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  // Notifications: money and security are always on; card updates can be switched off.
  await page.goto("/profile/notifications");
  await expect(page.getByText("Always on")).toHaveCount(2);
  await expect(page.getByRole("switch", { name: /Card updates/ })).toBeChecked();
  await fitsScreen(page);

  // Terms: the accepted version is on record.
  await page.goto("/profile/terms");
  await expect(page.getByTestId("terms-accepted")).toContainText("You accepted version");

  // Report a problem from a transaction receipt.
  await page.goto("/transactions");
  await page.getByRole("link", { name: /Demo funding \(NGN\)/ }).first().click();
  await page.getByTestId("report-problem").click();
  await expect(page).toHaveURL(/\/support\/new\?category=transaction_issue&transaction=/);
  await expect(page.getByLabel("What is it about?")).toHaveValue("transaction_issue");
  await page.getByLabel("Subject").fill("Deposit question");
  await page.getByLabel("Tell us what happened").fill("I would like to know where this deposit came from.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page).toHaveURL(/\/support\/[0-9a-f-]{36}\?new=1$/);
  await expect(page.getByRole("status").filter({ hasText: "We have your message" })).toBeVisible();
  await expect(page.getByText("Open", { exact: true })).toBeVisible();
  await page.getByLabel("Add a message").fill("It was on my naira wallet.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByTestId("conversation")).toContainText("It was on my naira wallet.");
  await fitsScreen(page);

  // The support centre lists the conversation and answers common questions.
  await page.goto("/support");
  await expect(page.getByTestId("my-tickets")).toContainText("Deposit question");
  await page.getByText("Is this real money?").click();
  await expect(page.getByText("No real money moves.")).toBeVisible();
  await fitsScreen(page);
  await shot(page, "support");

  // The same screens in Arabic stay right-to-left and within the screen.
  await page.goto("/profile");
  await page.getByRole("combobox").first().selectOption("ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.goto("/support");
  await fitsScreen(page);
  await page.goto("/profile/security");
  await fitsScreen(page);
  await page.goto("/profile");
  await page.getByRole("combobox").first().selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});

test("admin: hidden from customers, MFA for staff, then the console", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/home$/);

  // A customer gets a plain 404, not an MFA prompt: the admin area is not advertised.
  await page.goto("/admin");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
  await page.goto("/admin/mfa");
  await expect(page.getByText("This page could not be found.")).toBeVisible();

  // Make this account a super admin (as an operator would, with SQL), then sign in to the admin area.
  await grantRoleForTest(email, "super_admin");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/mfa$/);
  await page.getByRole("button", { name: "Set up authenticator app" }).click();
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  adminTotpSecret = secret;
  await shot(page, "24-admin-mfa");
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await expect(page.getByText("That code didn't work.")).toBeVisible();
  await page.getByLabel("6-digit code").fill(await totp(secret));
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByTestId("integrity")).toContainText("Balanced.");
  await expect(page.getByTestId("live-postings")).toHaveText("Off: demo mode only");
  await fitsScreen(page);
  await shot(page, "25-admin-overview");

  // Customers and their record.
  await page.goto(`/admin/customers?q=${encodeURIComponent(email)}`);
  await page.getByTestId("customers").getByRole("link").first().click();
  await expect(page.getByTestId("customer-account")).toContainText(email);
  await fitsScreen(page);
  await shot(page, "26-admin-customer");

  // Transactions and the ledger view; a reversal needs a reason.
  await page.goto("/admin/transactions?type=card_payment");
  await page.getByTestId("admin-transactions").getByRole("link").first().click();
  await expect(page.getByTestId("entries").locator("tbody tr")).toHaveCount(2);
  await expect(page.getByTestId("entries")).toContainText("Card settlement");
  await fitsScreen(page);
  await page.getByRole("button", { name: "Reverse transaction" }).click();
  await expect(page.getByText("Give a reason of at least 10 characters and tick the confirmation.")).toBeVisible();
  await shot(page, "27-admin-transaction");

  // Demo rates: set a new rate, see it and its audit entry, then put the old one back.
  await page.goto("/admin/rates");
  await expect(page.getByTestId("current-rate")).toContainText("1 NGN = 0.0025 SAR");
  await fitsScreen(page);
  await page.getByLabel("New rate (riyal per naira)").fill("0.0026");
  await page.getByRole("button", { name: "Set rate" }).click();
  await expect(page.getByText("Rate saved. New quotes use it from now on.")).toBeVisible();
  await expect(page.getByTestId("current-rate")).toContainText("0.0026");
  await page.getByLabel("New rate (riyal per naira)").fill("0.0025");
  await page.getByRole("button", { name: "Set rate" }).click();
  await expect(page.getByTestId("current-rate")).toContainText("0.0025");
  await page.goto("/admin/audit?action=fx.");
  await expect(page.getByTestId("audit")).toContainText("fx.rate_set");
  await page.goto("/admin/audit?action=admin.");
  await expect(page.getByTestId("audit")).toContainText("admin.customer_viewed");
  await fitsScreen(page);
  await shot(page, "28-admin-audit");

  await page.goto("/admin/staff");
  await expect(page.getByTestId("staff")).toContainText(email);
  await fitsScreen(page);
  await page.goto("/admin/wallets");
  await expect(page.getByTestId("admin-wallets")).toContainText("SAR");
  await fitsScreen(page);
  await page.goto("/admin/cards");
  await expect(page.getByTestId("admin-cards")).toContainText("Virtual card");
  await fitsScreen(page);
});

test("reset the password by email link", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one journey is enough");
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "reset link" })).toBeVisible();

  const html = await latestEmailHtml(email);
  await page.goto(linkFrom(html, "type=recovery"));
  if (adminTotpSecret) {
    // This account now has two-step sign-in: the code comes before the new password.
    await expect(page).toHaveURL(/\/admin\/mfa\?next=reset-password$/);
    await expect(page.getByText("Your account uses two-step sign-in.")).toBeVisible();
    await page.getByLabel("6-digit code").fill(await totp(adminTotpSecret));
    await page.getByRole("button", { name: "Verify and continue" }).click();
  }
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page.getByLabel("Repeat the new password").fill(newPassword);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(/\/home$/);
});
