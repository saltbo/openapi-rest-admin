import { cn } from 'cn';
import { Link, useNavigate } from 'react-router';
import { missingValuesOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOf } from '~/shared/lib/names';
import { buttonVariants } from '~/shared/ui/button';
import { ValueForm } from '~/shared/ui/value-form';
import { Heading } from './Heading';

export function ValuesPage({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const navigate = useNavigate();
  const { pageOf, knownValues } = useApi();
  const title = titleOf(resource.name);
  const { parent } = resource;
  const parentTitle = parent && titleOf(parent.name);
  const names = missingValuesOf(resource.id, address);
  const placeOf = (name: string) => resource.id.slice(0, resource.id.indexOf(`{${name}}`) + name.length + 2);
  const declared = resource.operations.list.parameters.filter((parameter) => parameter.in === 'path');
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <Heading resource={resource} address={resource.id} title={title} detail={resource.id} />
      <h2 className="text-base font-medium">{t.valuesNeeded(title)}</h2>
      <p className="-mt-4 text-muted-foreground">{parentTitle ? t.valuesFromParent(parentTitle) : t.valuesNeededHint}</p>
      <ValueForm
        asked={names.map((name) => {
          const parameter = declared.find((candidate) => candidate.name === name);
          return { name, required: true, description: parameter?.description, schema: parameter?.schema ?? {} };
        })}
        initial={Object.fromEntries(names.map((name) => [name, knownValues.get(placeOf(name))]))}
        submit={t.openResource}
        onSubmit={(texts) => {
          const values = Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, String(text).trim()]));
          for (const [name, value] of Object.entries(values)) knownValues.set(placeOf(name), value);
          void navigate(pageOf(PathParamResolver.buildPath(resource.id, { ...PathParamResolver.extractPathParams(address, resource.id), ...values })));
        }}
      >
        {parent && parentTitle && (
          <Link to={pageOf(PathParamResolver.buildPath(parent.id, PathParamResolver.extractPathParams(address, parent.id)))} className={cn(buttonVariants({ variant: 'outline' }))}>
            {t.chooseIn(parentTitle)}
          </Link>
        )}
      </ValueForm>
    </div>
  );
}
