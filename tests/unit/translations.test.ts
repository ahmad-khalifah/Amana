import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES, NAMESPACES, directionOf } from "@/lib/i18n/config";

const dir = join(__dirname, "../../src/translations");
const load = (locale: string, ns: string) => JSON.parse(readFileSync(join(dir, locale, `${ns}.json`), "utf8"));

function flatten(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  return Object.entries(obj).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") Object.assign(acc, flatten(v as Record<string, unknown>, key));
    else acc[key] = String(v);
    return acc;
  }, {});
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();

describe.each(NAMESPACES)("namespace %s", (ns) => {
  const source = flatten(load("en", ns));

  it.each(LOCALES.filter((l) => l !== "en"))("%s has exactly the English keys", (locale) => {
    expect(Object.keys(flatten(load(locale, ns))).sort()).toEqual(Object.keys(source).sort());
  });

  it.each(LOCALES.filter((l) => l !== "en"))("%s keeps every placeholder", (locale) => {
    const translated = flatten(load(locale, ns));
    for (const [key, text] of Object.entries(source)) {
      expect(placeholders(translated[key]), `${locale}:${ns}.${key}`).toEqual(placeholders(text));
    }
  });

  it.each(LOCALES)("%s has no empty strings", (locale) => {
    for (const [key, text] of Object.entries(flatten(load(locale, ns)))) {
      expect(text.trim(), `${locale}:${ns}.${key}`).not.toBe("");
    }
  });
});

describe("review status", () => {
  const review = JSON.parse(readFileSync(join(dir, "review-status.json"), "utf8"));

  it("tracks every language and namespace", () => {
    for (const locale of LOCALES) for (const ns of NAMESPACES) expect(review.status[locale][ns]).toBeDefined();
  });

  it("blocks production while financial namespaces are unreviewed", () => {
    const unreviewed = LOCALES.flatMap((l) =>
      review.financialNamespaces.filter((ns: string) => !["source", "reviewed"].includes(review.status[l][ns])).map((ns: string) => `${l}:${ns}`),
    );
    if (process.env.RELEASE_TARGET === "production") expect(unreviewed).toEqual([]);
    else expect(Array.isArray(unreviewed)).toBe(true);
  });
});

describe("direction", () => {
  it("is right-to-left only for Arabic", () => {
    expect(LOCALES.filter((l) => directionOf(l) === "rtl")).toEqual(["ar"]);
  });
});
