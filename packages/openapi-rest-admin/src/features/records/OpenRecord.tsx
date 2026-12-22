import { useNavigate } from 'react-router';
import { recordPageOf, recordParametersOf, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { ValueForm } from '~/shared/ui/value-form';

export function OpenRecord({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const navigate = useNavigate();
  const { pageOf } = useApi();
  const [name] = recordParametersOf(resource.id, resource.recordAddress!);
  const parameter = resource.operations.read!.parameters.find((candidate) => candidate.in === 'path' && candidate.name === name);
  return (
    <ValueForm
      asked={[{ name, required: true, description: parameter?.description, schema: parameter?.schema ?? {} }]}
      submit={t.openResource}
      onSubmit={(values) => void navigate(pageOf(recordPageOf(resource, address, String(values[name]).trim())))}
    />
  );
}
