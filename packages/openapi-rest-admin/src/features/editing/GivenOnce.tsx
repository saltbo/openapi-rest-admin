import { useRef, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Panel } from '~/shared/ui/panel';
import type { GivenValue } from './valuesGivenOnce';
import { LeaveGuard } from './LeaveGuard';

interface GivenOnceProps {
  title: string;
  values: GivenValue[];
  onClose: () => void;
}

export function GivenOnce({ title, values, onClose }: GivenOnceProps) {
  const t = useText();
  const isWarning = useRef(true);
  const finish = () => {
    isWarning.current = false;
    onClose();
  };
  return (
    <Panel title={title} isOpen onClose={onClose}>
      <div className="flex flex-col items-start gap-6">
        <p>{t.givenOnce}</p>
        <GivenValues values={values} />
        <Button onClick={finish}>{t.done}</Button>
      </div>
      <LeaveGuard hasChanges={isWarning} question={t.leaveGivenQuestion} hint={t.leaveGivenHint} leave={t.close} stay={t.cancel} />
    </Panel>
  );
}

export function GivenValues({ values }: { values: GivenValue[] }) {
  const t = useText();
  const [copied, setCopied] = useState<string>();
  return (
    <>
      <dl className="flex w-full flex-col gap-4">
        {values.map(({ name, text }) => (
          <div key={name} className="flex flex-col gap-1.5">
            <dt className="font-medium wrap-anywhere">{name}</dt>
            <dd className="flex items-start gap-2">
              <code className="min-w-0 flex-1 select-all whitespace-pre-wrap wrap-anywhere rounded-lg border bg-muted p-3 font-mono text-xs">{text}</code>
              {navigator.clipboard && (
                <Button variant="outline" aria-label={`${t.copy}: ${name}`} onClick={() => void navigator.clipboard.writeText(text).then(
                      () => setCopied(name),
                      () => setCopied(undefined),
                    )}>
                  {copied === name ? t.copied : t.copy}
                </Button>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p role="status" className="sr-only">
        {copied && `${t.copied}: ${copied}`}
      </p>
    </>
  );
}
