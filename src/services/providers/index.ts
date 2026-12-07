import "server-only";
import { simulatedCards, simulatedFxRates, simulatedIdentity, simulatedPayments } from "./simulated";

/** The single place providers are chosen. Only "simulated" exists until partners are contracted. */
export const providers = {
  payments: simulatedPayments,
  fxRates: simulatedFxRates,
  cardIssuing: simulatedCards,
  identity: simulatedIdentity,
} as const;
