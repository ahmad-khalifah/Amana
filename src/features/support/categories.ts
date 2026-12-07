/** Shared by the server actions and the forms (no server-only imports). */
export const TICKET_CATEGORIES = ["transaction_issue", "account", "general"] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

/** Questions in the support centre, in order. Text lives in the "support" namespace under faq.<key>. */
export const FAQ_KEYS = ["demo", "addMoney", "exchange", "rate", "cards", "languages", "security", "close"] as const;
