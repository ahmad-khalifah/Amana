/**
 * One interface per external capability. The MVP ships a Simulated* implementation of each;
 * a licensed partner is added later as one new class plus its webhook handler (ADR-0003).
 * Provider data shapes never leak past these interfaces.
 */
import type { CurrencyCode } from "@/lib/money/currencies";

export type ProviderKind = "simulated";

export interface PaymentCollectionProvider {
  readonly kind: ProviderKind;
  /** Instructions for a naira deposit (e.g. a virtual account). Simulated: none, demo funding only. */
  createDepositInstructions(input: { userId: string; currency: CurrencyCode }): Promise<{ reference: string; simulated: true }>;
}

export interface FxRateProvider {
  readonly kind: ProviderKind;
  /** Indicative rate as a decimal string. Simulated: the latest admin-set demo rate. */
  indicativeRate(base: CurrencyCode, quote: CurrencyCode): Promise<{ rate: string; source: "demo_manual" }>;
}

export interface CardIssuingProvider {
  readonly kind: ProviderKind;
  /** Returns only a provider reference and the last four digits. Full card data never reaches JAKAH. */
  issueCard(input: { userId: string; walletId: string; type: "physical" | "virtual" }): Promise<{ providerReference: string; last4: string; fictional: true }>;
  setFrozen(providerReference: string, frozen: boolean): Promise<void>;
}

export interface IdentityVerificationProvider {
  readonly kind: ProviderKind;
  /** Simulated: never reports "verified"; the outcome is "simulated_pass" or "simulated_fail". */
  submit(input: { userId: string }): Promise<{ providerReference: string; status: "simulated_pass" | "simulated_fail" }>;
}
