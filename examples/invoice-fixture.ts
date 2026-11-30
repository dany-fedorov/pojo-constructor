import type { InvoiceReaders, InvoiceRequest } from './invoice-rules.js';

export const invoiceRequest: InvoiceRequest = { accountId: 'acme', period: '2026-11' };

export function createInvoiceReaders(protectedContract: boolean): InvoiceReaders {
  return {
    async readContract() {
      return {
        revision: protectedContract ? 'C-17' : 'C-16',
        ...(protectedContract ? { eventCapCents: 9000 } : {}),
        subscriptionCents: 100_000,
        includedEvents: 10_000,
        eventRateCents: 20,
        eventDiscountBasisPoints: 1000,
        includedStorageGiB: 100,
        storageRateCents: 50,
        includedTransferGiB: 50,
        transferFirstTierGiB: 100,
        transferFirstRateCents: 10,
        transferLaterRateCents: 5,
      };
    },
    async readUsage() {
      return { snapshotId: 'U-91', events: 10_600, averageStorageGiB: 140, transferGiB: 170 };
    },
    async readCredit() {
      return { approvalId: 'CR-30', cents: 3000 };
    },
    async quoteTax(_request, subtotalCents) {
      return { quoteId: 'T-8', cents: Math.round(subtotalCents * 8 / 100) };
    },
  };
}
