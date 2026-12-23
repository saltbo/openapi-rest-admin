import { useEffect, useState } from 'react';
import { useText } from '~/shared/lib/language';
import { Copyable } from '~/shared/ui/copyable';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/shared/ui/dialog';
import { linkTo, TRIAL_HOME } from './link';
import { type Trial, TrialProblem } from './trial';

export function ShareDialog({ trial, onClose }: { trial: Trial; onClose: () => void }) {
  const t = useText();
  const [link, setLink] = useState<string | TrialProblem>();
  useEffect(() => {
    linkTo(trial, (location.pathname + location.search).slice(TRIAL_HOME.length)).then(setLink, setLink);
  }, [trial]);
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{t.shareTitle}</DialogTitle>
          <DialogDescription>
            {t.shareHint} {'text' in trial.document && t.shareHintFile}
          </DialogDescription>
        </DialogHeader>
        {typeof link === 'string' && <Copyable label={t.link} text={link} />}
        {link instanceof TrialProblem && <p role="alert">{link.explain(t.problems)}</p>}
      </DialogContent>
    </Dialog>
  );
}
