import { PojoConstructorCacheMapCannotGet } from './errors';

export class PojoConstructorSyncAndAsyncCacheMap<T> {
  private readonly entries = new Map<unknown, Map<unknown, T>>();

  has(fieldName: unknown, inputKey: unknown): boolean {
    return this.entries.get(fieldName)?.has(inputKey) ?? false;
  }

  get(fieldName: unknown, inputKey: unknown): T {
    const inputs = this.entries.get(fieldName);
    if (!inputs?.has(inputKey)) {
      throw new PojoConstructorCacheMapCannotGet(fieldName, inputKey);
    }
    return inputs.get(inputKey) as T;
  }

  set(fieldName: unknown, inputKey: unknown, value: T): void {
    let inputs = this.entries.get(fieldName);
    if (!inputs) {
      inputs = new Map();
      this.entries.set(fieldName, inputs);
    }
    inputs.set(inputKey, value);
  }

  delete(fieldName: unknown, inputKey: unknown): void {
    const inputs = this.entries.get(fieldName);
    if (!inputs) return;
    inputs.delete(inputKey);
    if (!inputs.size) this.entries.delete(fieldName);
  }
}
