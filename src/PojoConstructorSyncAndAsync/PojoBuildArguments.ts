/** Build options follow the input. Only inputs that admit undefined may be omitted. */
export type PojoBuildArguments<Input, Options> =
  | [input: Input, options?: Options]
  | (undefined extends Input ? [input?: undefined, options?: Options] : never);
