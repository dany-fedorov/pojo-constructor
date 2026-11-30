import { createInvoiceDiBagContainer } from './invoice.di-bag-container.js';
import { createInvoiceReaders, invoiceRequest } from './invoice-fixture.js';
import { createInvoiceFunctions } from './invoice-plain.js';
import { invoiceKeys } from './invoice-rules.js';

async function main() {
  for (const protectedContract of [false, true]) {
    const readers = createInvoiceReaders(protectedContract);
    const invoiceDiBagContainer = createInvoiceDiBagContainer(readers);
    try {
      const invoice = invoiceDiBagContainer.resolve('invoice');
      const issued = await invoice.select(...invoiceKeys).build({ input: invoiceRequest });
      const finance = await invoice.select('grossEventWaiver').build({ input: invoiceRequest });
      const plain = await createInvoiceFunctions(readers, invoiceRequest).issue();
      console.log(JSON.stringify({
        protectedContract,
        invoice: issued.value,
        finance: finance.value,
        eventDiscountExplanation: issued.explain(['eventDiscount']),
        plainTypeScript: plain,
      }, null, 2));
    } finally {
      await invoiceDiBagContainer.close();
    }
  }
  const readers = createInvoiceReaders(true);
  const supportDiBagContainer = createInvoiceDiBagContainer(readers);
  try {
    const adjustment = await supportDiBagContainer.resolve('invoice')
      .select('billedEventOverage', 'eventDiscount', 'grossEventWaiver')
      .build({ input: invoiceRequest });
    console.log(JSON.stringify({
      support: adjustment.value,
      waiverExplanation: adjustment.explain(['grossEventWaiver']),
      plainTypeScript: await createInvoiceFunctions(readers, invoiceRequest).adjustment(),
    }, null, 2));
  } finally {
    await supportDiBagContainer.close();
  }

  const readersWithTaxOutage = {
    ...createInvoiceReaders(true),
    async quoteTax() { throw new Error('Tax service unavailable'); },
  };
  const previewDiBagContainer = createInvoiceDiBagContainer(readersWithTaxOutage);
  try {
    const preview = await previewDiBagContainer.resolve('invoice')
      .select('subtotal', 'tax', 'total')
      .buildPartial({ input: invoiceRequest });
    const plain = await createInvoiceFunctions(readersWithTaxOutage, invoiceRequest).preview();
    console.log(JSON.stringify({
      preview: preview.value,
      failedFields: preview.failures.map(failure => failure.path),
      plainTypeScript: {
        preview: plain.value,
        failedFields: plain.failures.map(failure => failure.path),
      },
    }, null, 2));
  } finally {
    await previewDiBagContainer.close();
  }
}

void main();
