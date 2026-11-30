import { DiBag } from 'di-bag';
import { field, type Field, type PojoRuntime } from '../src/index.js';
import {
  applyEventCap, discountOnEvents, eventCharge, storageCharge, sumInvoiceLines, transferCharge,
  type InvoiceContract, type InvoiceLines, type InvoiceReaders, type InvoiceRequest, type InvoiceUsage,
} from './invoice-rules.js';

type InvoiceField<Value> = Field<InvoiceRequest, Value>;
type ContractField = { contract: InvoiceField<InvoiceContract> };
type MeterSources = ContractField & { usage: InvoiceField<InvoiceUsage> };
type LineFields = { [K in keyof InvoiceLines]: InvoiceField<number> };

export const invoiceDiBagModule = DiBag.createBuilder()
  .withServices({
    contract: (deps: { invoiceReaders: InvoiceReaders }) =>
      field<InvoiceRequest, InvoiceContract>('contract', async ({ input }) => {
        const contract = await deps.invoiceReaders.readContract(input);
        return { value: contract, why: { source: 'contract', revision: contract.revision } };
      }),
    usage: (deps: { invoiceReaders: InvoiceReaders }) =>
      field<InvoiceRequest, InvoiceUsage>('usage', async ({ input }) => {
        const usage = await deps.invoiceReaders.readUsage(input);
        return { value: usage, why: { source: 'usage ledger', snapshotId: usage.snapshotId } };
      }),
    serviceCredit: (deps: { invoiceReaders: InvoiceReaders }) =>
      field<InvoiceRequest, number>('serviceCredit', async ({ input }) => {
        const credit = await deps.invoiceReaders.readCredit(input);
        return { value: -credit.cents, why: { approvalId: credit.approvalId, creditCents: credit.cents } };
      }),
  })
  .withServices({
    subscription: (deps: ContractField) =>
      field<InvoiceRequest, number>('subscription', async ctx => {
        const { subscriptionCents } = await ctx.read(deps.contract);
        return { value: subscriptionCents, why: { subscriptionCents } };
      }),
    rawEventOverage: (deps: MeterSources) =>
      field<InvoiceRequest, number>('rawEventOverage', async ctx => {
        const [contract, usage] = await Promise.all([ctx.read(deps.contract), ctx.read(deps.usage)]);
        return {
          value: eventCharge(contract, usage),
          why: {
            events: usage.events,
            includedEvents: contract.includedEvents,
            centsPerEvent: contract.eventRateCents,
          },
        };
      }),
    storage: (deps: MeterSources) =>
      field<InvoiceRequest, number>('storage', async ctx => {
        const [contract, usage] = await Promise.all([ctx.read(deps.contract), ctx.read(deps.usage)]);
        return {
          value: storageCharge(contract, usage),
          why: {
            averageStorageGiB: usage.averageStorageGiB,
            includedGiB: contract.includedStorageGiB,
            centsPerGiB: contract.storageRateCents,
          },
        };
      }),
    transfer: (deps: MeterSources) =>
      field<InvoiceRequest, number>('transfer', async ctx => {
        const [contract, usage] = await Promise.all([ctx.read(deps.contract), ctx.read(deps.usage)]);
        return {
          value: transferCharge(contract, usage),
          why: {
            transferGiB: usage.transferGiB,
            includedGiB: contract.includedTransferGiB,
            firstTierGiB: contract.transferFirstTierGiB,
            firstTierCentsPerGiB: contract.transferFirstRateCents,
            laterCentsPerGiB: contract.transferLaterRateCents,
          },
        };
      }),
  })
  .withServices({
    billedEventOverage: (deps: ContractField & { rawEventOverage: InvoiceField<number> }) =>
      field<InvoiceRequest, number>('billedEventOverage', async ctx => {
        const [rawCents, contract] = await Promise.all([
          ctx.read(deps.rawEventOverage), ctx.read(deps.contract),
        ]);
        const capCents = contract.eventCapCents;
        return {
          value: applyEventCap(rawCents, capCents),
          why: { rawCents, capCents: capCents ?? null, capApplied: capCents !== undefined && rawCents > capCents },
        };
      }),
  })
  .withServices({
    eventDiscount: (deps: ContractField & { billedEventOverage: InvoiceField<number> }) =>
      field<InvoiceRequest, number>('eventDiscount', async ctx => {
        const [billedEventOverageCents, contract] = await Promise.all([
          ctx.read(deps.billedEventOverage), ctx.read(deps.contract),
        ]);
        const discountBasisPoints = contract.eventDiscountBasisPoints;
        return {
          value: discountOnEvents(billedEventOverageCents, discountBasisPoints),
          why: { discountBasisPoints, billedEventOverageCents },
        };
      }),
    grossEventWaiver: (deps: { rawEventOverage: InvoiceField<number>; billedEventOverage: InvoiceField<number> }) =>
      field<InvoiceRequest, number>('grossEventWaiver', async ctx => {
        const [rawCents, billedCents] = await Promise.all([
          ctx.read(deps.rawEventOverage), ctx.read(deps.billedEventOverage),
        ]);
        return { value: rawCents - billedCents, why: { rawCents, billedCents } };
      }),
  })
  .withServices({
    subtotal: (deps: LineFields) =>
      field<InvoiceRequest, number>('subtotal', async ctx => {
        const [subscription, billedEventOverage, storage, transfer, eventDiscount, serviceCredit] =
          await Promise.all([
            ctx.read(deps.subscription), ctx.read(deps.billedEventOverage), ctx.read(deps.storage),
            ctx.read(deps.transfer), ctx.read(deps.eventDiscount), ctx.read(deps.serviceCredit),
          ]);
        return {
          value: sumInvoiceLines({ subscription, billedEventOverage, storage, transfer, eventDiscount, serviceCredit }),
          why: { rule: 'Sum charges, discount and credit' },
        };
      }),
    tax: (deps: { subtotal: InvoiceField<number>; invoiceReaders: InvoiceReaders }) =>
      field<InvoiceRequest, number>('tax', async ctx => {
        const subtotalCents = await ctx.read(deps.subtotal);
        const quote = await deps.invoiceReaders.quoteTax(ctx.input, subtotalCents);
        return { value: quote.cents, why: { quoteId: quote.quoteId, subtotalCents } };
      }),
    total: (deps: { subtotal: InvoiceField<number>; tax: InvoiceField<number> }) =>
      field<InvoiceRequest, number>('total', async ctx => {
        const [subtotal, tax] = await Promise.all([ctx.read(deps.subtotal), ctx.read(deps.tax)]);
        return { value: subtotal + tax, why: { rule: 'Subtotal plus quoted tax' } };
      }),
  })
  .withServices({
    invoice: (deps: LineFields & {
      pojo: PojoRuntime;
      subtotal: InvoiceField<number>;
      tax: InvoiceField<number>;
      total: InvoiceField<number>;
      grossEventWaiver: InvoiceField<number>;
    }) => deps.pojo.forInput<InvoiceRequest>().project({
      subscription: () => deps.subscription,
      billedEventOverage: () => deps.billedEventOverage,
      storage: () => deps.storage,
      transfer: () => deps.transfer,
      eventDiscount: () => deps.eventDiscount,
      serviceCredit: () => deps.serviceCredit,
      subtotal: () => deps.subtotal,
      tax: () => deps.tax,
      total: () => deps.total,
      grossEventWaiver: () => deps.grossEventWaiver,
    }),
  })
  .buildModule({ moduleLabel: 'invoice', exportedServiceKeys: ['invoice'] });
