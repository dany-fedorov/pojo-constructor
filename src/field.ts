import type { Projection } from './projection.js';

/** A source record can have optional keys. Each supplied property is validated as JSON. */
export type EvidenceInput = {
  readonly [key: string]: JsonInput | undefined;
};

/** A JSON-compatible input value, including records with optional keys. */
export type JsonInput =
  | string
  | number
  | boolean
  | null
  | EvidenceInput
  | readonly JsonInput[];

/** A present field, including one whose value is explicitly undefined. */
export interface Present<Value> {
  readonly value: Value;
  readonly omitted?: never;
  readonly why: EvidenceInput;
}

/** An optional field's recorded decision to omit the property. */
export interface Omitted {
  readonly omitted: true;
  readonly value?: never;
  readonly why: EvidenceInput;
}

/** Presence as observed by a rule through `ctx.inspect`. */
export type Inspection<Value> =
  | { readonly present: true; readonly value: Value }
  | { readonly present: false };

/** Inputs and dependency reads available during a single resolver invocation. */
export interface FieldContext<Input> {
  readonly input: Input;
  readonly read: <Value>(
    field: Field<Input, Value, boolean>,
    ...input: [] | [Input]
  ) => Promise<Awaited<Value>>;
  readonly inspect: <Value>(
    field: Field<Input, Value, boolean>,
    ...input: [] | [Input]
  ) => Promise<Inspection<Value>>;
  readonly readFresh: <Value>(
    field: Field<Input, Value, boolean>,
    ...input: [] | [Input]
  ) => Promise<Awaited<Value>>;
  build<I, O extends object>(
    projection: Projection<I, O>,
    options: { input: I },
  ): Promise<Present<O>>;
}

type Resolver<Input, Value, Optional extends boolean> = (
  ctx: FieldContext<Input>,
) => Outcome<Value, Optional> | PromiseLike<Outcome<Value, Optional>>;

type Outcome<Value, Optional extends boolean> =
  | Present<Value>
  | (Optional extends true ? Omitted : never);

/** A stable evaluation identity. Separate handles may share a display label. */
export interface Field<Input, Value, Optional extends boolean = false> {
  readonly label: string;
  readonly optional: Optional;
  readonly resolve: Resolver<Input, Value, Optional>;
}

/** Define a required field whose resolver supplies a value and its evidence. */
export function field<Input, Value>(
  label: string,
  resolve: Resolver<Input, Value, false>,
): Field<Input, Value> {
  return Object.freeze({ label, optional: false, resolve });
}

/** Define a field that can return an explicitly omitted outcome. */
export function optionalField<Input, Value>(
  label: string,
  resolve: Resolver<Input, Value, true>,
): Field<Input, Value, true> {
  return Object.freeze({ label, optional: true, resolve });
}
