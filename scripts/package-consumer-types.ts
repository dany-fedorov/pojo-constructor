import { DiBag } from 'di-bag';
import { pojoDiBagModule } from 'pojo-constructor';
import { settingsDiBagModule, type PolicyReader } from './settings.di-bag-module.js';

const feature = DiBag.createBuilder().withInstalledModules([pojoDiBagModule, settingsDiBagModule]);
// @ts-expect-error The host must satisfy the feature's policy requirement.
feature.verifyGraphAtCompileTime() satisfies void;

export async function checkPublicContract(policy: PolicyReader) {
  const appDiBagContainer = feature.withServices({ policy: () => policy }).buildContainer();
  try {
    // @ts-expect-error The feature exports its projection and keeps budget private.
    appDiBagContainer.resolve('budget');
    const selected = appDiBagContainer.resolve('settings').select('canSend');
    // @ts-expect-error A tenant input must be a string.
    await selected.build({ input: 5 });
    const result = await selected.build({ input: 'acme' });
    const canSend: boolean = result.value.canSend;
    // @ts-expect-error An unselected output is unavailable to consumers.
    result.value.budget;
    return canSend;
  } finally {
    await appDiBagContainer.close();
  }
}
