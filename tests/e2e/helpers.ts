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
