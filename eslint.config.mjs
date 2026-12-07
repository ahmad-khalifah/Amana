import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Right-to-left support: physical spacing/position utilities break Arabic layouts.
// Use logical ones instead: ms-/me- (margin), ps-/pe- (padding), start-/end-, text-start/text-end.
const PHYSICAL_CLASS = String.raw`(^|\s)-?(ml|mr|pl|pr|left|right|rounded-l|rounded-r|border-l|border-r|text-left|text-right)(-|$|\s)`;

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `JSXAttribute[name.name='className'] Literal[value=/${PHYSICAL_CLASS}/]`,
          message: "Use logical Tailwind classes (ms-, me-, ps-, pe-, start-, end-, text-start) so Arabic layouts mirror correctly.",
        },
        {
          selector: `JSXAttribute[name.name='className'] TemplateElement[value.raw=/${PHYSICAL_CLASS}/]`,
          message: "Use logical Tailwind classes (ms-, me-, ps-, pe-, start-, end-, text-start) so Arabic layouts mirror correctly.",
        },
      ],
    },
  },
  {
    // CLAUDE.md: the service (secret) key is used only in src/services/** and src/lib/supabase/admin.ts.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/services/**", "src/lib/supabase/admin.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "@/lib/supabase/admin", message: "The service key is only for src/services/**. Call a service function instead." },
            { name: "@/lib/env.server", message: "Server secrets are only for src/services/** and src/lib/supabase/admin.ts." },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "supabase/**", "scripts/**"]),
]);

export default eslintConfig;
