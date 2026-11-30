import { DiBag } from 'di-bag';
import { pojoModule } from 'pojo-constructor';
import { settingsModule, type PolicyReader } from './di-bag-settings.js';

const feature = DiBag.createBuilder().withInstalledModules([pojoModule, settingsModule]);
// @ts-expect-error The host must satisfy the feature's policy requirement.
feature.verifyGraphAtCompileTime() satisfies void;

export async function checkPublicContract(policy: PolicyReader) {
  const app = feature.withServices({ policy: () => policy }).buildContainer();
  try {
    // @ts-expect-error The feature exports its projection and keeps budget private.
    app.resolve('budget');
    const selected = app.resolve('settings').select('canSend');
    // @ts-expect-error A tenant input must be a string.
    await selected.build({ input: 5 });
    const result = await selected.build({ input: 'acme' });
    const canSend: boolean = result.value.canSend;
    // @ts-expect-error An unselected output is unavailable to consumers.
    result.value.budget;
    return canSend;
  } finally {
    await app.close();
  }
}
