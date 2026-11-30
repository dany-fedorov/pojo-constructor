import { DiBag } from 'di-bag';
import { pojoDiBagModule } from '../src/index.js';
import { invoiceDiBagModule } from './invoice.di-bag-module.js';
import type { InvoiceReaders } from './invoice-rules.js';

export function createInvoiceDiBagContainer(readers: InvoiceReaders) {
  return DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule, invoiceDiBagModule])
    .withServices({ invoiceReaders: () => readers })
    .buildContainer();
}
