import type { BrowserContext } from "@playwright/test";

export async function useLanguage(context: BrowserContext, baseURL: string | undefined, code: string) {
  await context.addCookies([{ name: "NEXT_LOCALE", value: code, url: baseURL ?? "http://localhost:3100" }]);
}

const MAIL = process.env.E2E_MAIL_URL ?? "http://127.0.0.1:54324";

/** Finds the newest email to an address in the local Supabase mail catcher (Mailpit, or older Inbucket). */
export async function latestEmailHtml(to: string, timeoutMs = 20_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
      if (res.ok) {
        const data = (await res.json()) as { messages?: { ID: string }[] };
        const id = data.messages?.[0]?.ID;
        if (id) {
          const msg = (await (await fetch(`${MAIL}/api/v1/message/${id}`)).json()) as { HTML: string };
          return msg.HTML;
        }
      } else {
        const box = to.split("@")[0];
        const list = (await (await fetch(`${MAIL}/api/v1/mailbox/${box}`)).json()) as { id: string }[];
        if (list.length) {
          const msg = (await (await fetch(`${MAIL}/api/v1/mailbox/${box}/${list.at(-1)!.id}`)).json()) as { body: { html: string } };
          return msg.body.html;
        }
      }
    } catch {
      // mail catcher not ready yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`No email for ${to} within ${timeoutMs}ms`);
}

export function linkFrom(html: string, contains: string): string {
  const href = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replaceAll("&amp;", "&")).find((h) => h.includes(contains));
  if (!href) throw new Error(`No link containing ${contains}`);
  return href;
}

/** RFC 6238 time-based one-time password (SHA-1, 30 s, 6 digits), as an authenticator app computes it. */
export async function totp(secretBase32: string, at = Date.now()): Promise<string> {
  const { createHmac } = await import("node:crypto");
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secretBase32.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const h = createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/**
 * Test fixture only: gives an existing account a staff role through the local stack's REST API
 * with the secret key, as an operator would with SQL. Never used by the app.
 */
export async function grantRoleForTest(email: string, role: "support_agent" | "operations_admin" | "super_admin") {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SECRET_KEY!;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const found = (await (await fetch(`${url}/rest/v1/profiles?select=id&email=eq.${encodeURIComponent(email)}`, { headers })).json()) as { id: string }[];
  if (!found[0]) throw new Error(`No profile for ${email}`);
  const res = await fetch(`${url}/rest/v1/user_roles`, { method: "POST", headers, body: JSON.stringify({ user_id: found[0].id, role }) });
  if (!res.ok) throw new Error(`Grant failed: ${res.status} ${await res.text()}`);
}
