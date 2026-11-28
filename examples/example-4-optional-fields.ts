import { PojoConstructorSyncBoxed } from '../src';

type AppCfg = {
  dev_option?: string;
  prod_option: string | undefined;
};

type Env = 'dev' | 'staging' | 'production';

type Input = { env: Env; prodOption?: string };

const appCfgCtor = new PojoConstructorSyncBoxed<AppCfg, Input>({
  dev_option({ env }) {
    if (env === 'dev') {
      return { value: 'this-option-is-only-set-in-dev' };
    }
    return {};
  },

  prod_option({ prodOption }) {
    return {
      value: prodOption,
    };
  },
});

console.log('- dev:');
const { value: configDev } = appCfgCtor.pojo({ env: 'dev' as Env });
console.log(configDev);

console.log();
console.log('- staging:');
const { value: configStaging } = appCfgCtor.pojo({ env: 'staging' as Env });
console.log(configStaging);

console.log();
console.log('- production:');
const { value: configProduction } = appCfgCtor.pojo({
  env: 'production' as Env,
  prodOption: 'prodOption value',
});
console.log(configProduction);
