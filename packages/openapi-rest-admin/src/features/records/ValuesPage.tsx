import { cn } from 'cn';
import { Link, useNavigate } from 'react-router';
import { hasList, missingValuesOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { buttonVariants } from '~/shared/ui/button';
import { ValueForm } from '~/shared/ui/value-form';
import { Heading } from './Heading';

export function ValuesPage({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const navigate = useNavigate();
  const { pageOf, knownValues } = useApi();
  const title = resource.title;
  const { parent } = resource;
  const names = missingValuesOf(resource.id, address);
  const placeOf = (name: string) => resource.id.slice(0, resource.id.indexOf(`{${name}}`) + name.length + 2);
  const declared = Object.values(resource.operations)
    .flatMap(({ parameters }) => parameters)
    .filter((parameter) => parameter.in === 'path');
  return (
    <div className="flex flex-col gap-5">
      <Heading resource={resource} address={resource.id} title={title} />
      <section className="flex max-w-2xl flex-col gap-5 rounded-2xl bg-background p-4 shadow-sheet @4xl/admin:p-7">
        <div>
          <h2 className="text-lg font-semibold">{t.valuesNeeded(title)}</h2>
          <p className="text-muted-foreground">{!parent ? t.valuesNeededHint : hasList(parent) ? t.valuesFromParent(parent.title) : t.valuesOfRecord(parent.title)}</p>
        </div>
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
          {parent && hasList(parent) && (
            <Link to={pageOf(PathParamResolver.buildPath(parent.id, PathParamResolver.extractPathParams(address, parent.id)))} className={cn(buttonVariants({ variant: 'outline' }))}>
              {t.chooseIn(parent.title)}
            </Link>
          )}
        </ValueForm>
      </section>
    </div>
  );
}
