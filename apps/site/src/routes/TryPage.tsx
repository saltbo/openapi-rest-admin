import { useEffect, useState } from 'react';
import { readLink, SharedTrial, type Trial, TRIAL_HOME, TrialForm } from '~/features/trial';
import { useText } from '~/shared/lib/language';
import { SitePage } from './SitePage';

type Shared = Awaited<ReturnType<typeof readLink>>;

export function TryPage({ isGone, onOpen }: { isGone: boolean; onOpen: (trial: Trial, page: string) => void }) {
  const t = useText();
  const [hash, setHash] = useState(location.hash);
  const [shared, setShared] = useState<Shared | 'broken'>();
  useEffect(() => {
    const follow = () => setHash(location.hash);
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  useEffect(() => {
    setShared(undefined);
    if (hash.length <= 1) return;
    let isCurrent = true;
    readLink(hash).then(
      (read) => isCurrent && setShared(read),
      () => isCurrent && setShared('broken'),
    );
    return () => {
      isCurrent = false;
    };
  }, [hash]);

  if (hash.length > 1 && !shared) return null;
  if (shared && shared !== 'broken') {
    return (
      <SitePage title={t.sharedTitle} hint={t.sharedHint}>
        <SharedTrial trial={shared.trial} onOpen={() => onOpen(shared.trial, shared.page)} />
      </SitePage>
    );
  }
  return (
    <SitePage title={t.tryTitle} hint={t.tryHint}>
      {(isGone || shared === 'broken') && (
        <p role="alert" className="border-l-2 border-primary pl-3">
          {isGone ? t.trialGone : t.linkBroken}
        </p>
      )}
      <TrialForm onOpen={(trial) => onOpen(trial, TRIAL_HOME)} />
    </SitePage>
  );
}
