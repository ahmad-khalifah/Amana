import { isCurrencyCode, type CurrencyCode } from "@/lib/money/currencies";
import { TRANSACTION_TYPES, type TransactionType } from "./types";

/** Parses history filters from the URL. Anything unexpected is ignored, never passed to the database. */
export interface HistoryParams {
  currency?: CurrencyCode;
  type?: TransactionType;
  before?: { createdAt: string; id: string };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseHistoryParams(raw: Record<string, string | string[] | undefined>): HistoryParams {
  const one = (k: string) => (Array.isArray(raw[k]) ? raw[k]![0] : raw[k]) as string | undefined;
  const out: HistoryParams = {};
  const currency = one("currency");
  if (currency && isCurrencyCode(currency)) out.currency = currency;
  const type = one("type");
  if (type && (TRANSACTION_TYPES as string[]).includes(type)) out.type = type as TransactionType;
  const cursor = one("before");
  if (cursor) {
    const at = cursor.lastIndexOf("_");
    const createdAt = cursor.slice(0, at);
    const id = cursor.slice(at + 1);
    if (at > 0 && UUID.test(id) && !Number.isNaN(Date.parse(createdAt))) out.before = { createdAt, id };
  }
  return out;
}

export function historyHref(params: HistoryParams): string {
  const q = new URLSearchParams();
  if (params.currency) q.set("currency", params.currency);
  if (params.type) q.set("type", params.type);
  if (params.before) q.set("before", `${params.before.createdAt}_${params.before.id}`);
  const s = q.toString();
  return s ? `/transactions?${s}` : "/transactions";
}
