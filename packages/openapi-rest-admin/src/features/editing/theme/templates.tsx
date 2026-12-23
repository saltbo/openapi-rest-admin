import {
  ADDITIONAL_PROPERTY_FLAG,
  type ArrayFieldItemButtonsTemplateProps,
  type ArrayFieldItemTemplateProps,
  type ArrayFieldTemplateProps,
  type BaseInputTemplateProps,
  canExpand,
  type FieldErrorProps,
  type FieldPathId,
  type FieldTemplateProps,
  getInputProps,
  getTemplate,
  getUiOptions,
  type MultiSchemaFieldTemplateProps,
  type ObjectFieldTemplateProps,
  type OptionalDataControlsTemplateProps,
  type TemplatesType,
  type WrapIfAdditionalTemplateProps,
} from '@rjsf/utils';
import { ArrowDownIcon, ArrowUpIcon, ChevronRightIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { VARIANT } from '../formSchema';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { FIELD_ROW, FIELD_SIDE, HINT } from '~/shared/ui/value-field';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '~/shared/ui/field';
import { Input } from '~/shared/ui/input';
import { Markdown } from '~/shared/ui/markdown';

const describedBy = (id: string) => `${id}__hint`;

const itemNumberOf = ({ path }: FieldPathId) => {
  const last = path.at(-1);
  return typeof last === 'number' ? last + 1 : undefined;
};

const titleIn = (schema: object, title: string): string => (VARIANT in schema ? String(schema[VARIANT]) : title);

function RequiredMark() {
  return (
    <span aria-hidden="true" className="text-destructive">
      *
    </span>
  );
}

function FieldTemplate(props: FieldTemplateProps) {
  const { id, label, children, rawDescription, rawErrors, hidden, required, displayLabel, hideError, registry, readonly } = props;
  const t = useText();
  const Wrap = getTemplate('WrapIfAdditionalTemplate', registry);
  if (hidden) return <div hidden>{children}</div>;
  const problems = hideError ? [] : [...new Set(rawErrors)];
  const itemNumber = itemNumberOf(props.fieldPathId);
  const isAdditional = ADDITIONAL_PROPERTY_FLAG in props.schema;
  const hidesLabel = isAdditional || VARIANT in props.schema;
  if (!displayLabel) {
    return (
      <Wrap {...props}>
        {children}
        {problems.length > 0 && <FieldError className="mt-2">{problems.join(' ')}</FieldError>}
      </Wrap>
    );
  }
  return (
    <Wrap {...props}>
      <Field data-invalid={problems.length > 0 || undefined} className={hidesLabel ? undefined : FIELD_ROW}>
        <div className={hidesLabel ? 'sr-only' : 'flex gap-1 @md/field-group:pt-1.5'}>
          <FieldLabel htmlFor={id} className="wrap-anywhere">
            {itemNumber ? t.item(itemNumber) : label}
          </FieldLabel>
          {required && !itemNumber && <RequiredMark />}
        </div>
        <div className="min-w-0">{children}</div>
        {(rawDescription || readonly || problems.length > 0) && (
          <div id={describedBy(id)} className={hidesLabel ? 'flex flex-col gap-1' : FIELD_SIDE}>
            {rawDescription && <Markdown text={rawDescription} className={HINT} />}
            {readonly && <FieldDescription>{t.identifierFixed}</FieldDescription>}
            {problems.length > 0 && <FieldError>{problems.join(' ')}</FieldError>}
          </div>
        )}
      </Field>
    </Wrap>
  );
}

const MOST_AT_FIRST = 8;

function firstFields(names: string[], required: string[], values: object): Set<string> {
  const needed = names.filter((name) => required.includes(name) || (name in values && (values as Record<string, unknown>)[name] !== undefined));
  const first = new Set([...needed, ...names.filter((name) => !needed.includes(name)).slice(0, Math.max(0, MOST_AT_FIRST - needed.length))]);
  return names.length - first.size > 1 ? first : new Set(names);
}

const hasErrors = (errors: object | undefined): boolean =>
  errors !== undefined && Object.entries(errors).some(([key, inner]) => (key === '__errors' ? inner.length > 0 : hasErrors(inner)));

function ObjectFieldTemplate(props: ObjectFieldTemplateProps) {
  const { title, properties, fieldPathId, onAddProperty, optionalDataControl, required, schema, uiSchema, formData, disabled, readonly, errorSchema } = props;
  const t = useText();
  const isRoot = fieldPathId.path.length === 0;
  const itemNumber = itemNumberOf(fieldPathId);
  const canAdd = canExpand(schema, uiSchema, formData) && !(optionalDataControl && formData === undefined);
  const [startsShown] = useState(() => firstFields(properties.map(({ name }) => name), schema.required ?? [], formData ?? {}));
  const [isOpen, setIsOpen] = useState(false);
  const shown = isRoot ? properties.filter(({ name }) => startsShown.has(name) || !(name in (schema.properties ?? {}))) : properties;
  const folded = properties.filter((property) => !shown.includes(property));
  const hasProblem = folded.some(({ name }) => hasErrors(errorSchema?.[name]));
  const isOnlyChoice = (schema.oneOf || schema.anyOf) && !schema.properties && properties.length === 0;
  if (isOnlyChoice) return null;
  const content = (
    <>
      {shown.map(({ name, content: field }) => (
        <div key={name}>{field}</div>
      ))}
      {folded.length > 0 && (
        <Collapsible open={isOpen || hasProblem} onOpenChange={setIsOpen}>
          <CollapsibleTrigger render={<Button type="button" variant="ghost" size="sm" className="group/trigger -ml-2 text-muted-foreground" />}>
            <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
            {t.moreFields(folded.length)}
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-4">
            <FieldGroup className="gap-4">
              {folded.map(({ name, content: field }) => (
                <div key={name}>{field}</div>
              ))}
            </FieldGroup>
          </CollapsibleContent>
        </Collapsible>
      )}
      {canAdd && (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={onAddProperty} disabled={disabled || readonly}>
          <PlusIcon data-icon="inline-start" />
          {t.addField}
        </Button>
      )}
    </>
  );
  if (isRoot) return <FieldGroup id={fieldPathId.$id} className="gap-4">{content}</FieldGroup>;
  return (
    <FieldSet id={fieldPathId.$id} className="gap-3">
      <GroupTitle title={titleIn(schema, itemNumber ? t.item(itemNumber) : title)} required={required && !itemNumber} description={schema.description} control={optionalDataControl} />
      {(properties.length > 0 || canAdd) && <FieldGroup className="gap-4 pl-4">{content}</FieldGroup>}
    </FieldSet>
  );
}

interface GroupTitleProps {
  title?: string;
  required?: boolean;
  description?: string;
  control?: ObjectFieldTemplateProps['optionalDataControl'];
}

function GroupTitle({ title, required, description, control }: GroupTitleProps) {
  if (!title && !control) return null;
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        {title && (
          <FieldLegend variant="label" className="mb-0 flex gap-1 wrap-anywhere">
            {title}
            {required && <RequiredMark />}
          </FieldLegend>
        )}
        {description && <Markdown text={description} className={HINT} />}
      </div>
      {control}
    </div>
  );
}

function ArrayFieldTemplate(props: ArrayFieldTemplateProps) {
  const { title, schema, items, canAdd, onAddClick, required, optionalDataControl, disabled, readonly, fieldPathId } = props;
  const t = useText();
  return (
    <FieldSet id={fieldPathId.$id} className="gap-3">
      <GroupTitle title={titleIn(schema, title)} required={required} description={schema.description} control={optionalDataControl} />
      {items.length > 0 && <ol className="flex flex-col gap-3 pl-4">{items}</ol>}
      {canAdd && (
        <Button type="button" variant="outline" size="sm" className="ml-4 self-start" onClick={onAddClick} disabled={disabled || readonly}>
          <PlusIcon data-icon="inline-start" />
          {t.addItem}
        </Button>
      )}
    </FieldSet>
  );
}

function ArrayFieldItemTemplate({ children, buttonsProps, hasToolbar, registry }: ArrayFieldItemTemplateProps) {
  const Buttons = getTemplate('ArrayFieldItemButtonsTemplate', registry);
  return (
    <li className="flex items-start gap-2">
      <div className="min-w-0 flex-1">{children}</div>
      {hasToolbar && <Buttons {...buttonsProps} />}
    </li>
  );
}

function ArrayFieldItemButtonsTemplate(props: ArrayFieldItemButtonsTemplateProps) {
  const { index, hasMoveUp, hasMoveDown, hasRemove, onMoveUpItem, onMoveDownItem, onRemoveItem, disabled, readonly } = props;
  const t = useText();
  const isFixed = disabled || readonly;
  const nameOf = (action: string) => `${action}: ${t.item(index + 1)}`;
  return (
    <div className="flex">
      {(hasMoveUp || hasMoveDown) && (
        <>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={nameOf(t.moveUp)} disabled={isFixed || !hasMoveUp} onClick={onMoveUpItem}>
            <ArrowUpIcon />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={nameOf(t.moveDown)} disabled={isFixed || !hasMoveDown} onClick={onMoveDownItem}>
            <ArrowDownIcon />
          </Button>
        </>
      )}
      {hasRemove && (
        <Button type="button" variant="ghost" size="icon-sm" aria-label={nameOf(t.removeItem)} disabled={isFixed} onClick={onRemoveItem}>
          <Trash2Icon />
        </Button>
      )}
    </div>
  );
}

function WrapIfAdditionalTemplate(props: WrapIfAdditionalTemplateProps & Partial<FieldTemplateProps>) {
  const { schema, children, id, label = '', onKeyRenameBlur, onRemoveProperty, disabled, readonly } = props;
  const t = useText();
  if (!(ADDITIONAL_PROPERTY_FLAG in schema)) return <>{children}</>;
  return (
    <div className="flex items-start gap-2">
      <Input id={`${id}-key`} aria-label={t.fieldName} defaultValue={label} key={label} onBlur={onKeyRenameBlur} disabled={disabled || readonly} className="flex-1" />
      <div className="min-w-0 flex-[2]">{children}</div>
      <Button type="button" variant="ghost" size="icon" aria-label={`${t.removeItem}: ${label}`} disabled={disabled || readonly} onClick={onRemoveProperty}>
        <Trash2Icon />
      </Button>
    </div>
  );
}

function OptionalDataControlsTemplate({ id, onAddClick, onRemoveClick }: OptionalDataControlsTemplateProps) {
  const t = useText();
  const onClick = onAddClick ?? onRemoveClick;
  if (!onClick) return null;
  return (
    <Button id={id} type="button" variant="outline" size="sm" onClick={onClick}>
      {onAddClick ? t.addGroup : t.removeGroup}
    </Button>
  );
}

function MultiSchemaFieldTemplate({ selector, optionSchemaField }: MultiSchemaFieldTemplateProps) {
  return (
    <div className="flex flex-col gap-3">
      {selector}
      {optionSchemaField}
    </div>
  );
}

function BaseInputTemplate(props: BaseInputTemplateProps) {
  const { id, htmlName, value, type, schema, options, required, disabled, readonly, rawErrors = [], onChange, onChangeOverride, onBlur, onFocus, placeholder } = props;
  const { step: _, ...input } = getInputProps(schema, type, options);
  return (
    <Input
      {...input}
      id={id}
      name={htmlName ?? id}
      value={value ?? ''}
      step={input.type === 'number' ? 'any' : undefined}
      placeholder={placeholder}
      disabled={disabled || readonly}
      autoComplete="off"
      aria-required={required || undefined}
      aria-invalid={rawErrors.length > 0 || undefined}
      aria-describedby={describedBy(id)}
      onChange={onChangeOverride ?? ((event) => onChange(event.target.value === '' ? options.emptyValue : event.target.value))}
      onBlur={(event) => onBlur(id, event.target.value)}
      onFocus={(event) => onFocus(id, event.target.value)}
    />
  );
}

function FieldErrorTemplate(_: FieldErrorProps) {
  return null;
}

export const templates: Partial<Omit<TemplatesType, 'ButtonTemplates'>> = {
  ArrayFieldItemButtonsTemplate,
  ArrayFieldItemTemplate,
  ArrayFieldTemplate,
  BaseInputTemplate,
  FieldErrorTemplate,
  FieldTemplate,
  MultiSchemaFieldTemplate,
  ObjectFieldTemplate,
  OptionalDataControlsTemplate,
  WrapIfAdditionalTemplate,
};
