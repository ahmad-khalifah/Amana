import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import type {
  CardIssuingProvider,
  FxRateProvider,
  IdentityVerificationProvider,
  PaymentCollectionProvider,
} from "./types";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

/** Simulated providers. Everything they return is labelled simulated or fictional. */

export const simulatedPayments: PaymentCollectionProvider = {
  kind: "simulated",
  async createDepositInstructions() {
    return { reference: `SIM-DEP-${randomUUID().slice(0, 8).toUpperCase()}`, simulated: true };
  },
};

export const simulatedFxRates: FxRateProvider = {
  kind: "simulated",
  async indicativeRate(base, quote) {
    const { data, error } = await createSupabaseServiceClient()
      .from("exchange_rates")
      .select("rate")
      .eq("base_currency", base)
      .eq("quote_currency", quote)
      .lte("effective_at", new Date().toISOString())
      .order("effective_at", { ascending: false })
      .limit(1)
      .single();
    if (error || !data) throw new Error("rate_unavailable");
    return { rate: String(data.rate), source: "demo_manual" };
  },
};

export const simulatedCards: CardIssuingProvider = {
  kind: "simulated",
  async issueCard() {
    // Only four random digits: never a full number, expiry or CVV (spec 4.7).
    return {
      providerReference: `SIM-CARD-${randomUUID()}`,
      last4: String(randomInt(0, 10000)).padStart(4, "0"),
      fictional: true,
    };
  },
  async setFrozen() {},
};

export const simulatedIdentity: IdentityVerificationProvider = {
  kind: "simulated",
  async submit() {
    return { providerReference: `SIM-KYC-${randomUUID()}`, status: "simulated_pass" };
  },
};
