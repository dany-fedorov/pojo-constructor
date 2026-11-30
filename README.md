# POJO Constructor

**Why does this field have this value?** POJO Constructor builds plain objects and lets you trace each field back to the rules and sources that produced it.

## An invoice that explains itself

**“You capped my overage. Why did my discount get smaller?”** Support sees the discount fall from **$12 to $9** and needs to explain which charge the discount used. The invoice’s recorded calculation gives them the answer. The plan’s 10% discount applied to the **$90 billed charge**. The original **$120 charge** came from 600 extra events at $0.20, using contract revision C-17 and usage snapshot U-91.

The billing job needs every invoice line. Support wants just the billed overage, discount, and amount waived, with the evidence behind each. Both can use the same field rules. The caller chooses which fields to build and which ones to explain.

### 1. Build the invoice and explain the discount

Install with `npm install pojo-constructor di-bag`. The example below builds the invoice, then prints the discount’s evidence and the fields it read. The application can save that explanation with the invoice so support can see the original calculation later. Monetary outputs are in integer cents. [Invoice fixture](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/invoice-fixture.ts)

```typescript
import { createInvoiceDiBagContainer } from './invoice.di-bag-container.js';
import { createInvoiceReaders, invoiceRequest } from './invoice-fixture.js';
import { invoiceKeys } from './invoice-rules.js';

async function main() {
  const invoiceDiBagContainer = createInvoiceDiBagContainer(createInvoiceReaders(true));
  try {
    const invoice = await invoiceDiBagContainer.resolve('invoice')
      .select(...invoiceKeys)
      .build({ input: invoiceRequest });

    console.log(JSON.stringify({ totalCents: invoice.value.total }));
    const explanation = invoice.explain(['eventDiscount'])!;
    for (const node of explanation.nodes) {
      const reads = node.reads.map(id => explanation.nodes.find(entry => entry.id === id)!.label);
      console.log(JSON.stringify({ field: node.label, why: node.why, reads }));
    }
  } finally {
    await invoiceDiBagContainer.close();
  }
}

void main();
```

```text
{"totalCents":116856}
{"field":"eventDiscount","why":{"discountBasisPoints":1000,"billedEventOverageCents":9000},"reads":["billedEventOverage","contract"]}
{"field":"billedEventOverage","why":{"rawCents":12000,"capCents":9000,"capApplied":true},"reads":["rawEventOverage","contract"]}
{"field":"rawEventOverage","why":{"events":10600,"includedEvents":10000,"centsPerEvent":20},"reads":["contract","usage"]}
{"field":"contract","why":{"source":"contract","revision":"C-17"},"reads":[]}
{"field":"usage","why":{"source":"usage ledger","snapshotId":"U-91"},"reads":[]}
```

The discount read the capped amount. The capped amount read the raw event charge, which used contract revision `C-17` and usage snapshot `U-91`. The rules supply the `why` details. POJO Constructor records the `reads` as those rules run.

### 2. Follow the pricing rules

The customer’s $1,000 subscription includes an allowance for each of three meters. Each meter counts and charges usage differently.

| Meter | November usage and pricing | Charge before the cap |
| --- | --- | ---: |
| Processed events | 10,600 events. The first 10,000 are included, then $0.20 per event. | $120.00 |
| Stored data | Daily storage samples average 140 GiB over the month. The first 100 GiB are included, then $0.50 per GiB. | $20.00 |
| Outbound transfer | 170 GiB. The first 50 GiB are included, the next 100 cost $0.10 per GiB, and the last 20 cost $0.05 per GiB. | $11.00 |

For protected contracts, cap the event charge at **$90** before applying the **10% event discount**. Then apply the $30 service credit and, for this fixture, tax the resulting subtotal at 8%. The discount uses the billed event charge. The subtotal and tax use the updated charge and discount.

| Invoice line | Before cap | With cap |
| --- | ---: | ---: |
| Billed event overage | $120.00 | $90.00 |
| Event discount | −$12.00 | −$9.00 |
| Subtotal after discount and credit | $1,109.00 | $1,082.00 |
| Tax | $88.72 | $86.56 |
| **Total due** | **$1,197.72** | **$1,168.56** |

The cap waived **$30.00** in gross charges. The customer pays **$29.16 less** because the discount and tax changed too.

#### Map billing rules to fields

A field is a named step in the calculation. Some fields fetch inputs, some compute amounts, and some add up the results. When a rule uses another field’s value, it calls `ctx.read`. That call both supplies the input to the rule and records the dependency in the explanation.

| POJO field | Billing rule or source | Reads |
| --- | --- | --- |
| `contract` and `usage` | Load the terms and metered usage for the account and period. Record the contract revision and ledger snapshot ID. | The host’s contract and usage readers |
| `subscription` | Charge the fixed monthly price. | `contract` |
| `rawEventOverage` | Multiply the 600 events above the allowance by $0.20. | `contract`, `usage` |
| `storage` | Charge 40 GiB above the included monthly average at $0.50 per GiB. | `contract`, `usage` |
| `transfer` | Apply the two rates to the first 100 and the remaining 20 billable GiB. | `contract`, `usage` |
| `billedEventOverage` | Apply the contract’s cap to the $120 raw event charge. | `rawEventOverage`, `contract` |
| `eventDiscount` | Take 10% off the $90 billed event charge. | `billedEventOverage`, `contract` |
| `grossEventWaiver` | Subtract the billed event charge from the raw charge. | `rawEventOverage`, `billedEventOverage` |
| `serviceCredit` | Deduct the approved $30 credit. | The host’s credit reader |
| `subtotal` | Sum the subscription and billed usage, then apply the discount and credit. | The six charge, discount, and credit fields |
| `tax` and `total` | Request tax on the subtotal, then add the two amounts. | `tax` reads `subtotal` and calls the tax reader. `total` reads `subtotal` and `tax`. |

The prices and rounding live in ordinary TypeScript functions. POJO Constructor shares reads of the contract and ledger within a build, even when several rules use them. The projection exposes the invoice lines and waiver to callers. The raw charge and its sources stay available inside the calculation and appear in explanations when a selected field reads them. [Billing formulas and contracts](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/invoice-rules.ts)

#### See the cap rule in code

The DI Bag provider supplies handles for the raw charge and contract. The field rule reads them for the current invoice, calls the pricing function, and returns the amount and its evidence.

```ts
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
```

In this build, the two reads give the cap rule a raw charge of `12000` cents and a contract cap of `9000` cents. The rule returns `9000` as its `value` and records both figures in `why`. The discount reads that billed value and returns `-900`. The waiver reads both the raw and billed amounts and returns `3000`. Those same reads appear in the explanation, so support can reconstruct which amount each rule used.

Changing the cap changes the billed charge, and the existing discount, subtotal, and tax rules pick up the new value through their reads. To add another meter, define its charge field and include it in the subtotal and any views that need it. [Invoice field rules](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/invoice.di-bag-module.ts)

### 3. Give each caller the fields it needs

The DI Bag module exports the `invoice` projection. The container supplies contract, usage, credit, and tax readers. The invoice job can use live services, and a support tool can supply historical records to the same rules for a replay. [Application container](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/invoice.di-bag-container.ts)

```ts
const invoice = invoiceDiBagContainer.resolve('invoice');

const finance = await invoice.select('grossEventWaiver').build({ input: invoiceRequest });
// { grossEventWaiver: 3000 }

const preview = await invoice.select('subtotal', 'tax', 'total')
  .buildPartial({ input: invoiceRequest });
// If the tax quote fails, value is { subtotal: 108200 }.
// failures identifies both tax and total.
```

Finance can explain the waiver without reading credits or requesting tax. Preview asks for tax and retains the subtotal during a tax outage. The issuance path uses `build`, which rejects when a selected field fails.

### 4. Add a support view in both versions

Support asks to see **billed overage, event discount, and gross waiver** together. In POJO Constructor, the caller can select the three existing fields and explain any of them.

```ts
const adjustment = await invoice
  .select('billedEventOverage', 'eventDiscount', 'grossEventWaiver')
  .build({ input: invoiceRequest });

console.log(adjustment.value);
// { billedEventOverage: 9000, eventDiscount: -900, grossEventWaiver: 3000 }
console.log(adjustment.explain(['grossEventWaiver']));
```

The waiver explanation shows the $120 raw charge and the $90 billed charge, with recorded reads leading to the contract and usage snapshot. This view reads the contract and usage once each. It skips evaluating the storage and transfer charges, and it skips the credit and tax lookups.

The plain TypeScript version uses the same formulas and also reads the contract and usage only once. It adds this small `adjustment()` function to reuse the memoized pricing calculation and explicitly return the evidence it prepared.

```ts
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
```

Both approaches produce the same numbers. Plain TypeScript is a good fit when the views are few and stable. The projection pays off when callers keep asking for new combinations. They can select existing fields directly, and each field’s explanation follows what that build actually read. [Plain TypeScript implementation](https://github.com/dany-fedorov/pojo-constructor/blob/main/examples/invoice-plain.ts)

Run both implementations from a repository checkout with `npm ci` and `npm run example -- invoice`.

## Read the explanation

A field supplies a plain JSON object in `why`. Record the source, revision, rule, or fallback reason where the code makes the decision. The runtime records each field read that actually happens. It can show that a rule consulted two fields, while the rule itself can explain which one it chose.

- `result.explain(['eventDiscount'])` returns a graph with `rootId` and `nodes`. Each node has a build-local ID, field label, status, and an ordered list of IDs in `reads`. Successful and intentionally omitted field outcomes carry their authored evidence. An unselected field can appear as a dependency inside a selected field’s explanation.
- An unknown output path returns `undefined`. A selected optional field can be absent from `result.value` and still explain its omission. Returning `{ value: undefined, why }` creates an own property with that value.
- A rule can return a nested projection with `ctx.build(projection, { input })`. An explanation for a nested path then leads to the inner field. For a plain record or array returned by one rule, nested own properties share that rule’s evidence. The build snapshots property names and links, including cycles, so later edits to the value leave the historical paths intact. Accessors, functions, class instances and objects that deny reflection are leaves.
- The result holds a detached explanation. Looking up the same path again reuses the recorded evidence and performs no I/O. Raw input, private field values, and service references stay outside the explanation. Only put details you intend readers to see in `why`.

## API reference

The generated reference includes the full TypeScript signatures and exported types. [Browse the API reference](https://dany-fedorov.github.io/pojo-constructor/modules.html)

### Setup and field rules

| Operation | Behavior |
| --- | --- |
| `pojoDiBagModule` | Install this DI Bag module to make the `pojo` service available. The service implements `PojoRuntime`. The previous export, `pojoModule`, is a deprecated alias. |
| `field<Input, Value>(label, resolve)` | Returns a reusable handle. The rule returns `{ value, why }` immediately or through a promise. Two handles can have the same label and retain separate identities. |
| `optionalField<Input, Value>(label, resolve)` | Also accepts `{ omitted: true, why }`. |
| `ctx.input` | The input for the current field evaluation. |
| `ctx.read(field, input?)` | Reads a value, inheriting the rule’s input. Pass a second argument to override it. An omitted value causes the read to fail. A promise-valued field is awaited here. `inspect` preserves the original payload. |
| `ctx.inspect(field, input?)` | Returns a presence check, either `{ present: true, value }` or `{ present: false }`, so the rule can handle omission. |
| `ctx.readFresh(field, input?)` | Runs a new evaluation and records its own ID. Ordinary reads share successful results and pending work by field and input key. A later read can retry a failure. |
| `ctx.build(projection, { input })` | Builds a nested projection in the current evaluation. Return its outcome from a field rule to preserve explanations for the nested paths. |

### Projections and builds

| Operation | Behavior |
| --- | --- |
| `pojo.forInput<Input>()` | Returns an `InputProjector<Input>` for fields that use this input type. |
| `projector.project(getters, options?)` | Defines the public output names. Each getter supplies a field handle when that output is requested. |
| `projection.select(...keys)` | Returns a projection of those keys. Selection order determines output assembly order. An empty selection builds an empty object. |
| `await projection.build({ input, concurrency? })` | Builds all selected fields and returns their plain object and explanations. A failed selected field rejects the build. |
| `await projection.buildPartial({ input, concurrency? })` | Returns successful output and ordered failures with their paths and original errors. Selected failed fields can still be explained. |

The second argument to `project` accepts `cacheKey(input)` and `concurrency`. By default, the cache uses input identity and all selected fields can start at once. Concurrency accepts a positive safe integer or `Infinity`. A build can override the projection’s concurrency.

### Results and errors

| Member | Behavior |
| --- | --- |
| `BuildResult.value` | The output object. An explicitly omitted optional field has no own property. |
| `BuildResult.explain(path)` | Returns an `Explanation` for a path such as `['eventDiscount']`, or `undefined` if the path has no recorded evaluation. |
| `Explanation` | Contains `rootId` and the reachable `nodes`. Each `ProvenanceNode` has an `id`, `label`, `status`, ordered `reads`, and optional `why` evidence. |
| `PartialBuildResult.failures` | Contains the failed output paths in selection order. Each `FieldFailure` gives the `path` and original `error`. Successful fields remain in `value`. |
| `PojoBuildError` | A strict build rejects with this error when any selected field fails. Inspect its `failures` to find the underlying errors. |
| `FieldDependencyCycleError` | The resolver encountered a dependency cycle. Its `fields` array gives the cycle’s field labels. |
| `FieldOmittedError` | A value-only read encountered an omitted field. Its `label` identifies the field. Use `ctx.inspect` to handle omission explicitly. |

## Requirements

v11 requires DI Bag 0.5.2 or a compatible 0.5.x release and supports strict TypeScript 6.0.3 or newer.
