import { DiBag } from 'di-bag';
import { pojoDiBagModule } from '../src/index.js';
import {
  exportDecisionDiBagModule,
  type PolicyReader,
  type UsageReader,
} from './export-decision.di-bag-module.js';

export function createExportAppDiBagContainer(readers: {
  policyReader: PolicyReader;
  usageReader: UsageReader;
}) {
  return DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule, exportDecisionDiBagModule])
    .withServices({
      policyReader: () => readers.policyReader,
      usageReader: () => readers.usageReader,
    })
    .buildContainer();
}
