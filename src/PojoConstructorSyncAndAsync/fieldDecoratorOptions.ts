import type { PojoBuildRequestArguments } from './PojoBuildArguments';

type FieldDecorator<Fields> = (fields: Fields) => Fields;
type FieldDecoratorOptions<Fields> = {
  fieldDecorators?: readonly FieldDecorator<Fields>[];
};
type MappedOptions<Options, Fields> = Omit<Options, 'fieldDecorators'> &
  FieldDecoratorOptions<Fields>;

export function applyFieldDecorators<Fields extends object>(
  fields: Fields,
  decorators?: readonly FieldDecorator<Fields>[],
): Fields {
  return (
    decorators?.reduce((current, decorate) => decorate(current), fields) ??
    fields
  );
}

export function mapFieldDecoratorOptions<
  Source extends object,
  Target extends object,
  Options extends FieldDecoratorOptions<Source>,
>(
  options: Options | undefined,
  source: Source,
  adapt: (fields: Source) => Target,
): MappedOptions<Options, Target> | undefined {
  if (!options) return undefined;
  const { fieldDecorators, ...rest } = options;
  return fieldDecorators === undefined
    ? rest
    : {
        ...rest,
        fieldDecorators: [
          () => adapt(applyFieldDecorators(source, fieldDecorators)),
        ],
      };
}

export function mapFieldDecoratorRequest<
  Input,
  Source extends object,
  Target extends object,
  Options extends FieldDecoratorOptions<Source>,
>(
  args: PojoBuildRequestArguments<Input, Options>,
  source: Source,
  adapt: (fields: Source) => Target,
): PojoBuildRequestArguments<Input, MappedOptions<Options, Target>> {
  const [request] = args;
  if (!request)
    return [] as unknown as PojoBuildRequestArguments<
      Input,
      MappedOptions<Options, Target>
    >;
  const { options, ...rest } = request;
  const mapped = mapFieldDecoratorOptions(options, source, adapt);
  return [
    mapped ? { ...rest, options: mapped } : rest,
  ] as unknown as PojoBuildRequestArguments<
    Input,
    MappedOptions<Options, Target>
  >;
}
