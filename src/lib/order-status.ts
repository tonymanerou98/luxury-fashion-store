// Shared (client + server) labels for order and payment statuses.
export const ORDER_STATUSES = {
  PENDING_PAYMENT: "Venter på betaling",
  PAID: "Betalt",
  PROCESSING: "Under behandling",
  SHIPPED: "Sendt",
  DELIVERED: "Levert",
  CANCELLED: "Kansellert",
  REFUNDED: "Refundert",
} as const;

export type OrderStatus = keyof typeof ORDER_STATUSES;

export const PAYMENT_STATUSES = {
  NOT_STARTED: "Ikke startet",
  NOT_CONFIGURED: "Betaling ikke aktivert",
  AWAITING: "Venter på kunde",
  AUTHORIZED: "Reservert",
  CAPTURED: "Trukket",
  FAILED: "Feilet / avbrutt",
  VOIDED: "Reservasjon frigitt",
  REFUNDED: "Refundert",
} as const;
