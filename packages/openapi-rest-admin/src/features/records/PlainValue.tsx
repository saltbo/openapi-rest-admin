import { CheckIcon, MinusIcon } from 'lucide-react';
import type { Schema } from '~/shared/api';
import { useLanguage, useText } from '~/shared/lib/language';
import { ValueChip } from './ValueChip';
import { kindOf } from './valueKind';

const LINK = 'text-foreground underline decoration-input/60 underline-offset-3 hover:text-primary hover:decoration-primary';

export function PlainValue({ name = '', value, schema }: { name?: string; value: unknown; schema: Schema }) {
  const t = useText();
  const text = String(value);
  switch (kindOf(name, value, schema)) {
    case 'empty':
      return <Nothing />;
    case 'yes-no':
      return (
        <span className={`inline-flex items-center gap-1 align-top ${value ? '' : 'text-muted-foreground'}`}>
          {value ? <CheckIcon aria-hidden="true" className="size-3.5" /> : <MinusIcon aria-hidden="true" className="size-3.5" />}
          {value ? t.yes : t.no}
        </span>
      );
    case 'time':
      return <Time value={typeof value === 'number' ? new Date(value * 1000) : new Date(text)} raw={text} />;
    case 'number':
      return <span className="tabular-nums">{text}</span>;
    case 'identifier':
      return <span className="font-mono text-xs">{text}</span>;
    case 'state':
      return <ValueChip value={text} schema={schema} isState />;
    case 'choice':
      return <ValueChip value={text} schema={schema} />;
    case 'link':
      return (
        <a href={text} target="_blank" rel="noreferrer noopener" className={LINK}>
          {text}
        </a>
      );
    case 'email':
      return (
        <a href={`mailto:${text}`} className={LINK}>
          {text}
        </a>
      );
    default:
      return <span className="whitespace-pre-wrap">{text}</span>;
  }
}

function Time({ value, raw }: { value: Date; raw: string }) {
  const language = useLanguage();
  return (
    <time dateTime={value.toISOString()} title={raw} className="tabular-nums">
      {value.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}
    </time>
  );
}

export function Nothing() {
  const t = useText();
  return (
    <span className="text-muted-foreground">
      <span aria-hidden="true">—</span>
      <span className="sr-only">{t.empty}</span>
    </span>
  );
}
