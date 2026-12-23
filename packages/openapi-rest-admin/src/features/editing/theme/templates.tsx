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
import { cn } from 'cn';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { ReactNode } from 'react';
import { VARIANT } from '../formSchema';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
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

const BESIDE = 'group/hinted gap-1 @md/field-group:grid @md/field-group:items-start @md/field-group:grid-cols-[10rem_minmax(0,1fr)] @md/field-group:gap-x-4';

function Hint({ text }: { text: string }) {
  return <Markdown text={text} className="line-clamp-1 text-xs text-muted-foreground group-focus-within/hinted:line-clamp-none group-hover/hinted:line-clamp-none [&>p]:inline" />;
}

function FieldTemplate(props: FieldTemplateProps) {
  const { id, label, children, rawDescription, rawErrors, hidden, required, displayLabel, hideError, registry, readonly } = props;
  const t = useText();
  const Wrap = getTemplate('WrapIfAdditionalTemplate', registry);
  if (hidden) return <div hidden>{children}</div>;
  const problems = hideError ? [] : [...new Set(rawErrors)];
  const itemNumber = itemNumberOf(props.fieldPathId);
  const hasLabel = !(ADDITIONAL_PROPERTY_FLAG in props.schema || VARIANT in props.schema);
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
      <Field data-invalid={problems.length > 0 || undefined} className={hasLabel ? BESIDE : 'gap-1'}>
        <div className={hasLabel ? 'flex items-start gap-1 @md/field-group:pt-1.5' : 'sr-only'}>
          <FieldLabel htmlFor={id} className="wrap-anywhere">
            {itemNumber ? t.item(itemNumber) : label}
          </FieldLabel>
          {required && !itemNumber && <RequiredMark />}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
        {children}
        {(rawDescription || readonly || problems.length > 0) && (
          <div id={describedBy(id)} className="flex flex-col gap-1">
            {rawDescription && <Hint text={rawDescription} />}
            {readonly && <FieldDescription>{t.identifierFixed}</FieldDescription>}
            {problems.length > 0 && <FieldError>{problems.join(' ')}</FieldError>}
          </div>
        )}
        </div>
      </Field>
    </Wrap>
  );
}

function ObjectFieldTemplate(props: ObjectFieldTemplateProps) {
  const { title, properties, fieldPathId, onAddProperty, optionalDataControl, required, schema, uiSchema, formData, disabled, readonly } = props;
  const t = useText();
  const isRoot = fieldPathId.path.length === 0;
  const itemNumber = itemNumberOf(fieldPathId);
  const canAdd = canExpand(schema, uiSchema, formData) && !(optionalDataControl && formData === undefined);
  const isOnlyChoice = (schema.oneOf || schema.anyOf) && !schema.properties && properties.length === 0;
  if (isOnlyChoice) return null;
  const needed = properties.filter(({ name }) => schema.required?.includes(name));
  const optional = properties.filter((property) => !needed.includes(property));
  const isDivided = isRoot && needed.length > 0 && optional.length > 1;
  const show = (shown: typeof properties) => shown.map(({ name, content: field }) => <div key={name}>{field}</div>);
  const content = (
    <>
      {isDivided && <Divider title={t.requiredFields} count={needed.length} />}
      {show(isDivided ? needed : properties)}
      {isDivided && <Divider title={t.optionalFields} count={optional.length} />}
      {isDivided && show(optional)}
      {canAdd && (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={onAddProperty} disabled={disabled || readonly}>
          <PlusIcon data-icon="inline-start" />
          {t.addField}
        </Button>
      )}
    </>
  );
  if (isRoot) return <FieldGroup id={fieldPathId.$id} className="gap-3">{content}</FieldGroup>;
  return (
    <FieldSet id={fieldPathId.$id} className="group/hinted gap-3">
      <GroupTitle hasContent={properties.length > 0} title={titleIn(schema, itemNumber ? t.item(itemNumber) : title)} required={required && !itemNumber} description={schema.description} control={optionalDataControl} />
      {(properties.length > 0 || canAdd) && <FieldGroup className={`gap-3 ${title ? INSIDE : ''}`}>{content}</FieldGroup>}
    </FieldSet>
  );
}

const INSIDE = 'border-l border-input pl-4';

function Divider({ title, count }: { title: string; count: number }) {
  return (
    <h3 className="flex items-baseline gap-2 border-b-2 border-foreground pt-2 pb-1 font-semibold first:pt-0">
      {title}
      <span className="text-xs font-normal text-muted-foreground tabular-nums">{count}</span>
    </h3>
  );
}

interface GroupTitleProps {
  hasContent: boolean;
  title?: string;
  required?: boolean;
  description?: string;
  control?: ReactNode;
}

function GroupTitle({ hasContent, title, required, description, control }: GroupTitleProps) {
  if (!title && !control) return null;
  return (
    <div className={cn('flex items-start justify-between gap-4', title && 'border border-border px-2 py-1.5', title && hasContent && 'border-transparent bg-muted')}>
      <div className="min-w-0">
        {title && (
          <FieldLegend variant="label" className="mb-0 flex gap-1 leading-7 wrap-anywhere">
            {title}
            {required && <RequiredMark />}
          </FieldLegend>
        )}
        {description && <Hint text={description} />}
      </div>
      {control}
    </div>
  );
}

function ArrayFieldTemplate(props: ArrayFieldTemplateProps) {
  const { title, schema, items, canAdd, onAddClick, required, optionalDataControl, disabled, readonly, fieldPathId } = props;
  const t = useText();
  const adding = canAdd && (
    <Button type="button" variant="outline" size="sm" className="self-start" onClick={onAddClick} disabled={disabled || readonly}>
      <PlusIcon data-icon="inline-start" />
      {t.addItem}
    </Button>
  );
  return (
    <FieldSet id={fieldPathId.$id} className="group/hinted gap-3">
      <GroupTitle hasContent={items.length > 0} title={titleIn(schema, title)} required={required} description={schema.description} control={optionalDataControl ?? (items.length === 0 && adding)} />
      {items.length > 0 && <ol className={`flex flex-col gap-3 ${INSIDE}`}>{items}</ol>}
      {(items.length > 0 || optionalDataControl) && adding}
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
    <div className="flex flex-col gap-2">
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
