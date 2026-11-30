import assert from 'node:assert/strict';
import test from 'node:test';
import { createInvoiceDiBagContainer } from '../examples/invoice.di-bag-container.js';
import { createInvoiceReaders, invoiceRequest } from '../examples/invoice-fixture.js';
import { createInvoiceFunctions } from '../examples/invoice-plain.js';
import { invoiceKeys } from '../examples/invoice-rules.js';

test('both invoice implementations agree on all lines before and after the cap', async () => {
  for (const [protectedContract, expectedTotal] of [[false, 119772], [true, 116856]] as const) {
    const readers = createInvoiceReaders(protectedContract);
    const container = createInvoiceDiBagContainer(readers);
    try {
      const invoice = await container.resolve('invoice').select(...invoiceKeys).build({ input: invoiceRequest });
      const plain = createInvoiceFunctions(readers, invoiceRequest);
      const plainInvoice = await plain.issue();
      assert.deepEqual(invoice.value, plainInvoice.value);
      assert.equal(plainInvoice.eventDiscountExplanation.usageSnapshotId, 'U-91');
      assert.equal(plainInvoice.eventDiscountExplanation.capCents, protectedContract ? 9000 : null);
      assert.equal(invoice.value.total, expectedTotal);
      assert.equal(invoice.value.storage, 2000);
      assert.equal(invoice.value.transfer, 1100);
      assert.equal(invoice.value.eventDiscount, protectedContract ? -900 : -1200);
      const trace = invoice.explain(['eventDiscount'])!;
      assert.deepEqual(trace.nodes[0]?.why, { discountBasisPoints: 1000, billedEventOverageCents: protectedContract ? 9000 : 12000 });
      assert.equal(trace.nodes.find(node => node.label === 'contract')?.why?.revision, protectedContract ? 'C-17' : 'C-16');
      assert.equal(trace.nodes.find(node => node.label === 'usage')?.why?.snapshotId, 'U-91');
      const cap = trace.nodes.find(node => node.label === 'billedEventOverage')!;
      assert.ok(trace.nodes[0]?.reads.includes(cap.id));
      assert.deepEqual(cap.why, {
        rawCents: 12000, capCents: protectedContract ? 9000 : null, capApplied: protectedContract,
      });
    } finally {
      await container.close();
    }
  }
});

test('finance can explain the waiver without tax and preview retains its subtotal on a tax failure', async () => {
  const readers = createInvoiceReaders(true);
  let contractReads = 0;
  let usageReads = 0;
  let creditReads = 0;
  let taxReads = 0;
  const taxError = new Error('Tax service unavailable');
  const counted = {
    ...readers,
    async readContract(...args: Parameters<typeof readers.readContract>) {
      contractReads++;
      return readers.readContract(...args);
    },
    async readUsage(...args: Parameters<typeof readers.readUsage>) {
      usageReads++;
      return readers.readUsage(...args);
    },
    async readCredit(...args: Parameters<typeof readers.readCredit>) {
      creditReads++;
      return readers.readCredit(...args);
    },
    async quoteTax() {
      taxReads++;
      throw taxError;
    },
  };
  const container = createInvoiceDiBagContainer(counted);
  try {
    const invoice = container.resolve('invoice');
    const waiver = await invoice.select('grossEventWaiver').build({ input: invoiceRequest });
    assert.deepEqual(waiver.value, { grossEventWaiver: 3000 });
    assert.deepEqual(waiver.value, await createInvoiceFunctions(counted, invoiceRequest).finance());
    assert.deepEqual([creditReads, taxReads], [0, 0]);
    assert.equal(waiver.explain(['grossEventWaiver'])?.nodes.filter(n => n.label === 'rawEventOverage').length, 1);
    contractReads = usageReads = 0;
    const adjustment = await invoice
      .select('billedEventOverage', 'eventDiscount', 'grossEventWaiver')
      .build({ input: invoiceRequest });
    assert.deepEqual(adjustment.value, {
      billedEventOverage: 9000, eventDiscount: -900, grossEventWaiver: 3000,
    });
    assert.deepEqual([contractReads, usageReads, creditReads, taxReads], [1, 1, 0, 0]);
    assert.deepEqual(adjustment.explain(['grossEventWaiver'])?.nodes[0]?.why, {
      rawCents: 12000, billedCents: 9000,
    });
    const plainAdjustment = await createInvoiceFunctions(counted, invoiceRequest).adjustment();
    assert.deepEqual(plainAdjustment.value, adjustment.value);
    assert.equal(plainAdjustment.evidence.contractRevision, 'C-17');
    assert.equal(plainAdjustment.evidence.usageSnapshotId, 'U-91');
    assert.deepEqual([contractReads, usageReads, creditReads, taxReads], [2, 2, 0, 0]);

    contractReads = usageReads = 0;
    const preview = await invoice.select('subtotal', 'tax', 'total').buildPartial({ input: invoiceRequest });
    assert.deepEqual(preview.value, { subtotal: 108200 });
    assert.deepEqual(preview.failures.map(f => f.path), [['tax'], ['total']]);
    assert.ok(preview.failures.every(f => f.error === taxError));
    assert.deepEqual([contractReads, usageReads, taxReads], [1, 1, 1]);
    const plainPreview = await createInvoiceFunctions(counted, invoiceRequest).preview();
    assert.deepEqual(plainPreview.value, preview.value);
    assert.deepEqual(plainPreview.failures, preview.failures);
    await assert.rejects(invoice.select(...invoiceKeys).build({ input: invoiceRequest }));
    await assert.rejects(createInvoiceFunctions(counted, invoiceRequest).issue(), error => error === taxError);
  } finally {
    await container.close();
  }
});
