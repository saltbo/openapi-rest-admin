import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Panel } from '~/shared/ui/panel';

interface AnswerPanelProps {
  title: string;
  answer: unknown;
  onClose: () => void;
}

export const isEmptyAnswer = (body: unknown) => body === undefined || body === null || body === '';

export function AnswerPanel({ title, answer, onClose }: AnswerPanelProps) {
  const t = useText();
  return (
    <Panel title={title} isOpen onClose={onClose}>
      <div className="flex flex-col items-start gap-4">
        <h3 className="font-medium">{t.answerOfAction}</h3>
        <pre className="w-full overflow-x-auto whitespace-pre-wrap rounded-lg border bg-muted p-3 font-mono text-xs">{typeof answer === 'string' ? answer : JSON.stringify(answer, null, 2)}</pre>
        <Button onClick={onClose}>{t.done}</Button>
      </div>
    </Panel>
  );
}
