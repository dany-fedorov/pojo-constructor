import {
  applyEventCap, discountOnEvents, eventCharge, storageCharge, sumInvoiceLines, transferCharge,
  type Invoice, type InvoiceLines, type InvoiceReaders, type InvoiceRequest,
} from './invoice-rules.js';

// One set of functions per invoice calculation. Start a new one to read fresh records.
export function createInvoiceFunctions(readers: InvoiceReaders, request: InvoiceRequest) {
  let eventPricingWork: ReturnType<typeof loadEventPricing> | undefined;

  async function loadEventPricing() {
    const [contract, usage] = await Promise.all([
      readers.readContract(request), readers.readUsage(request),
    ]);
    const rawCents = eventCharge(contract, usage);
    const billedCents = applyEventCap(rawCents, contract.eventCapCents);
    return { contract, usage, rawCents, billedCents };
  }

  function eventPricing() {
    return eventPricingWork ??= loadEventPricing();
  }

  async function lines() {
    const [{ contract, usage, rawCents, billedCents }, credit] = await Promise.all([
      eventPricing(), readers.readCredit(request),
    ]);
    const value: InvoiceLines = {
      subscription: contract.subscriptionCents,
      billedEventOverage: billedCents,
      storage: storageCharge(contract, usage),
      transfer: transferCharge(contract, usage),
      eventDiscount: discountOnEvents(billedCents, contract.eventDiscountBasisPoints),
      serviceCredit: -credit.cents,
    };
    // This caller explicitly assembles the evidence it wants to save.
    const eventDiscountExplanation = {
      discountBasisPoints: contract.eventDiscountBasisPoints,
      billedEventOverageCents: billedCents,
      rawEventOverageCents: rawCents,
      capCents: contract.eventCapCents ?? null,
      contractRevision: contract.revision,
      usageSnapshotId: usage.snapshotId,
      events: usage.events,
      includedEvents: contract.includedEvents,
      centsPerEvent: contract.eventRateCents,
    };
    return { value, eventDiscountExplanation };
  }

  async function issue() {
    const result = await lines();
    const subtotal = sumInvoiceLines(result.value);
    const tax = (await readers.quoteTax(request, subtotal)).cents;
    const value: Invoice = { ...result.value, subtotal, tax, total: subtotal + tax };
    return { value, eventDiscountExplanation: result.eventDiscountExplanation };
  }

  async function preview() {
    const result = await lines();
    const subtotal = sumInvoiceLines(result.value);
    try {
      const tax = (await readers.quoteTax(request, subtotal)).cents;
      return { value: { subtotal, tax, total: subtotal + tax }, failures: [] };
    } catch (error) {
      return { value: { subtotal }, failures: [{ path: ['tax'], error }, { path: ['total'], error }] };
    }
  }

  async function finance() {
    const { rawCents, billedCents } = await eventPricing();
    return { grossEventWaiver: rawCents - billedCents };
  }

  return { issue, preview, finance };
}
