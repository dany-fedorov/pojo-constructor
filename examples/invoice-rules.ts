export interface InvoiceRequest {
  accountId: string;
  period: string;
}

export interface InvoiceContract {
  revision: string;
  subscriptionCents: number;
  includedEvents: number;
  eventRateCents: number;
  eventCapCents?: number;
  eventDiscountBasisPoints: number;
  includedStorageGiB: number;
  storageRateCents: number;
  includedTransferGiB: number;
  transferFirstTierGiB: number;
  transferFirstRateCents: number;
  transferLaterRateCents: number;
}

export interface InvoiceUsage {
  snapshotId: string;
  events: number;
  averageStorageGiB: number;
  transferGiB: number;
}

export interface InvoiceReaders {
  readContract(request: InvoiceRequest): Promise<InvoiceContract>;
  readUsage(request: InvoiceRequest): Promise<InvoiceUsage>;
  readCredit(request: InvoiceRequest): Promise<{ cents: number; approvalId: string }>;
  quoteTax(request: InvoiceRequest, subtotalCents: number): Promise<{ cents: number; quoteId: string }>;
}

export const invoiceKeys = [
  'subscription', 'billedEventOverage', 'storage', 'transfer', 'eventDiscount',
  'serviceCredit', 'subtotal', 'tax', 'total',
] as const;

type ChargeKey = (typeof invoiceKeys)[number];
export type Invoice = Record<ChargeKey, number>;
export type InvoiceLines = Omit<Invoice, 'subtotal' | 'tax' | 'total'>;

export function eventCharge(contract: InvoiceContract, usage: InvoiceUsage) {
  return Math.max(0, usage.events - contract.includedEvents) * contract.eventRateCents;
}

export function storageCharge(contract: InvoiceContract, usage: InvoiceUsage) {
  return Math.round(Math.max(0, usage.averageStorageGiB - contract.includedStorageGiB) * contract.storageRateCents);
}

export function transferCharge(contract: InvoiceContract, usage: InvoiceUsage) {
  const overage = Math.max(0, usage.transferGiB - contract.includedTransferGiB);
  const firstTier = Math.min(overage, contract.transferFirstTierGiB);
  return Math.round(
    firstTier * contract.transferFirstRateCents
    + (overage - firstTier) * contract.transferLaterRateCents,
  );
}

export function applyEventCap(rawCents: number, capCents?: number) {
  return Math.min(rawCents, capCents ?? rawCents);
}

export function discountOnEvents(billedCents: number, basisPoints: number) {
  return -Math.round(billedCents * basisPoints / 10_000);
}

export function sumInvoiceLines(lines: InvoiceLines) {
  return lines.subscription + lines.billedEventOverage + lines.storage
    + lines.transfer + lines.eventDiscount + lines.serviceCredit;
}
