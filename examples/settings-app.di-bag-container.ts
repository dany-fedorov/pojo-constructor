import { DiBag } from 'di-bag';
import { pojoDiBagModule } from '../src/index.js';
import { settingsDiBagModule, type PolicyReader } from './settings.di-bag-module.js';

export function createSettingsAppDiBagContainer(policyReader: PolicyReader) {
  return DiBag.createBuilder()
    .withInstalledModules([pojoDiBagModule, settingsDiBagModule])
    .withServices({ policy: () => policyReader })
    .buildContainer();
}
