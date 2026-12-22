import { useRef } from 'react';
import { useText } from '~/shared/lib/language';
import { FileAnswer, TextAnswer } from '~/shared/ui/answer';
import { Button } from '~/shared/ui/button';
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
          <FileAnswer file={answer} />
        ) : (
          <TextAnswer text={typeof answer === 'string' ? answer : JSON.stringify(answer, null, 2)} />
        )}
        <Button onClick={finish}>{t.done}</Button>
      </div>
      <LeaveGuard hasChanges={isWarning} question={t.leaveGivenQuestion} hint={t.leaveGivenHint} leave={t.close} stay={t.cancel} />
    </Panel>
  );
}
