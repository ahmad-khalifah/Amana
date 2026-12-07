import "server-only";
import { z } from "zod";

/** Server-only values. Importing this file from a client component fails the build. */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),
  APP_MODE: z.enum(["demo", "live"]).default("demo"),
});

export function serverEnv() {
  const env = serverSchema.parse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    APP_MODE: process.env.APP_MODE,
  });
  if (env.APP_MODE === "live") {
    // Live money also needs the database switch, partner providers and your approval (spec section 10).
    throw new Error("APP_MODE=live is not supported in the MVP.");
  }
  return env;
}
