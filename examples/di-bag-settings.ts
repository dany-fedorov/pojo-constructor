import { createSettingsAppDiBagContainer } from './settings-app.di-bag-container.js';

async function main() {
  const settingsAppDiBagContainer = createSettingsAppDiBagContainer({
    read: async id => id === 'acme' ? { budget: 0, revision: '42' } : { revision: '43' },
  });
  try {
    const settings = settingsAppDiBagContainer.resolve('settings').select('canSend');
    for (const tenant of ['acme', 'birch']) {
      const result = await settings.build({ input: tenant });
      const trace = result.explain(['canSend'])!;
      console.log(JSON.stringify({ tenant, settings: result.value, evidence: trace.nodes.map(n => n.why) }));
    }
  } finally {
    await settingsAppDiBagContainer.close();
  }
}

if (require.main === module) void main();
