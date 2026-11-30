/** Build options follow the input. Only inputs that admit undefined may be omitted. */
export type PojoBuildArguments<Input, Options> =
  | [input: Input, options?: Options]
  | (undefined extends Input ? [input?: undefined, options?: Options] : never);

/** A dependency read either inherits the current field input or supplies an override. */
export type FieldReadArguments<Input> = [] | [input: Input];

/** The input and configuration for one constructor build. */
export type PojoBuildRequest<Input, Options> = Readonly<
  { options?: Options } & (undefined extends Input
    ? { input?: Input }
    : { input: Input })
>;

export type PojoBuildRequestArguments<Input, Options> =
  | [request: PojoBuildRequest<Input, Options>]
  | (undefined extends Input ? [] : never);

export function toBuildRequest<Input, Options>([
  input,
  options,
]: PojoBuildArguments<Input, Options>): [
  request: PojoBuildRequest<Input, Options>,
] {
  return [
    (options === undefined
      ? { input }
      : { input, options }) as PojoBuildRequest<Input, Options>,
  ];
}
