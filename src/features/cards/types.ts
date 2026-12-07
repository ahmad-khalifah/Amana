export type CardType = "virtual" | "physical";
export type CardStatus = "requested" | "in_production" | "dispatched" | "delivered" | "active" | "frozen" | "cancelled";

export interface CardView {
  id: string;
  type: CardType;
  status: CardStatus;
  /** Four random display digits. Never part of a real card number. */
  last4: string;
  createdAt: string;
}

export const DELIVERY_STEPS: CardStatus[] = ["requested", "in_production", "dispatched", "delivered", "active"];
