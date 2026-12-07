import { NextResponse, type NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { routing } from "@/i18n/routing";

const handleLocale = createIntlMiddleware(routing);

/**
 * Runs before every page request:
 *  1. next-intl picks the language (cookie, then Accept-Language) and rewrites to /[locale].
 *  2. Supabase refreshes the session cookie if it is close to expiry.
 * Authorization is NOT decided here: pages and actions check the session themselves.
 */
export async function proxy(request: NextRequest) {
  const response = handleLocale(request) ?? NextResponse.next();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });
  // Verifies the token and refreshes it when needed. Do not trust getSession() on the server.
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  // Everything except API routes, email-link handlers (/auth/*), Next internals and files.
  matcher: ["/((?!api|auth/|_next|_vercel|.*\\..*).*)"],
};
