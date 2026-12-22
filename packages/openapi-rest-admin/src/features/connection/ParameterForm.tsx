import { type ApiOperation, requiredParametersOf, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { readFieldText } from '~/shared/ui/value-field';
import { ValueForm } from '~/shared/ui/value-form';

interface ParameterFormProps {
  operation: ApiOperation;
  preset?: Record<string, unknown>;
  onGiven: () => void;
}

export function ParameterForm({ operation, preset = {}, onGiven }: ParameterFormProps) {
  const t = useText();
  const { connection } = useApi();
  const parameters = requiredParametersOf(operation);
  if (parameters.length === 0) return null;
  const defaults = Object.fromEntries(parameters.map(({ name, schema }) => [name, schema.default]));

  return (
    <ValueForm
      asked={parameters}
      initial={{ ...defaults, ...preset, ...connection.parametersOf(operation) }}
      submit={t.apply}
      onSubmit={(texts) => {
        const values = parameters.map(({ name, schema }) => [name, readFieldText(schema, texts[name])]);
        connection.giveParameters(operation, Object.fromEntries(values));
        onGiven();
      }}
    />
  );
}
