import { useEffect, useRef, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Button, buttonVariants } from '~/shared/ui/button';
import { Panel } from '~/shared/ui/panel';
import { GivenValues } from './GivenOnce';
import { LeaveGuard } from './LeaveGuard';
import type { GivenValue } from './valuesGivenOnce';

interface AnswerPanelProps {
  title: string;
  answer: unknown;
  given?: GivenValue[];
  onClose: () => void;
}

export const isEmptyAnswer = (body: unknown) => body === undefined || body === null || body === '';

export function AnswerPanel({ title, answer, given = [], onClose }: AnswerPanelProps) {
  const t = useText();
  const isWarning = useRef(given.length > 0);
  const finish = () => {
    isWarning.current = false;
    onClose();
  };
  return (
    <Panel title={title} isOpen onClose={onClose}>
      <div className="flex flex-col items-start gap-4">
        {given.length > 0 && (
          <>
            <p>{t.givenByAction}</p>
            <GivenValues values={given} />
          </>
        )}
        <h3 className="font-medium">{t.answerOfAction}</h3>
        {answer instanceof File ? (
          <Download file={answer} />
        ) : (
          <pre className="w-full overflow-x-auto whitespace-pre-wrap wrap-anywhere rounded-lg border bg-muted p-3 font-mono text-xs">
            {typeof answer === 'string' ? answer : JSON.stringify(answer, null, 2)}
          </pre>
        )}
        <Button onClick={finish}>{t.done}</Button>
      </div>
      <LeaveGuard hasChanges={isWarning} question={t.leaveGivenQuestion} hint={t.leaveGivenHint} leave={t.close} stay={t.cancel} />
    </Panel>
  );
}

function Download({ file }: { file: File }) {
  const t = useText();
  const [address, setAddress] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(new Blob([file], { type: 'application/octet-stream' }));
    setAddress(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <a href={address} download={file.name} className={buttonVariants({ variant: 'outline' })}>
      {t.saveFile(file.name)}
    </a>
  );
}
