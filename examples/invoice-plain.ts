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
    const eventDiscount = discountOnEvents(billedCents, contract.eventDiscountBasisPoints);
    // The application chooses the evidence to carry with this calculation.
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
    return { contract, usage, rawCents, billedCents, eventDiscount, eventDiscountExplanation };
  }

  function eventPricing() {
    return eventPricingWork ??= loadEventPricing();
  }

  async function lines() {
    const [{ contract, usage, billedCents, eventDiscount, eventDiscountExplanation }, credit] = await Promise.all([
      eventPricing(), readers.readCredit(request),
    ]);
    const value: InvoiceLines = {
      subscription: contract.subscriptionCents,
      billedEventOverage: billedCents,
      storage: storageCharge(contract, usage),
      transfer: transferCharge(contract, usage),
      eventDiscount,
      serviceCredit: -credit.cents,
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

  async function adjustment() {
    const { rawCents, billedCents, eventDiscount, eventDiscountExplanation } = await eventPricing();
    return {
      value: {
        billedEventOverage: billedCents,
        eventDiscount,
        grossEventWaiver: rawCents - billedCents,
      },
      evidence: eventDiscountExplanation,
    };
  }

  return { issue, preview, finance, adjustment };
}
