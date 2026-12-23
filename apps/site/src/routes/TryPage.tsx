import { useEffect, useState } from 'react';
import { openDocument, type OpenedDocument, readLink, ServerForm, SharedTrial, type Trial, TRIAL_HOME, TrialForm } from '~/features/trial';
import { adapterOf, documentOf, loadJson, type Preset, site } from '~/shared/config/site';
import { useText } from '~/shared/lib/language';
import { SitePage } from './SitePage';

const presetOf = (search: string) => site.presets.find(({ id, own }) => own && id === new URLSearchParams(search).get('api'));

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

  const own = presetOf(location.search);
  if (hash.length > 1 && !shared) return null;
  if (shared && shared !== 'broken') {
    return (
      <SitePage title={t.sharedTitle} hint={t.sharedHint}>
        <SharedTrial trial={shared.trial} onOpen={() => onOpen(shared.trial, shared.page)} />
      </SitePage>
    );
  }
  if (own && !shared && !isGone) {
    return (
      <SitePage title={t.ownTitle(own.name)} hint={t.ownHint}>
        <OwnServer preset={own} onOpen={(trial) => onOpen(trial, TRIAL_HOME)} />
      </SitePage>
    );
  }
  return (
    <SitePage title={t.tryTitle} hint={t.tryHint}>
      {(isGone || shared === 'broken') && (
        <p role="alert" className="mb-6 rounded-xl bg-wash px-4 py-3 text-wash-foreground">
          {isGone ? t.trialGone : t.linkBroken}
        </p>
      )}
      <TrialForm onOpen={(trial) => onOpen(trial, TRIAL_HOME)} />
    </SitePage>
  );
}

function OwnServer({ preset: { id }, onOpen }: { preset: Preset; onOpen: (trial: Trial) => void }) {
  const t = useText();
  const [opened, setOpened] = useState<OpenedDocument>();
  const [problem, setProblem] = useState<Error>();
  useEffect(() => {
    const read = async () => {
      const document = { url: location.origin + documentOf(id) };
      const adapter = await loadJson(adapterOf(id));
      return { document, adapter, api: await openDocument(document, adapter) };
    };
    read().then(setOpened, setProblem);
  }, [id]);
  if (problem) return <p role="alert">{t.notLoaded}</p>;
  if (!opened) return <p role="status">{t.reading}</p>;
  return <ServerForm opened={opened} hint={t.ownServer[id](location.origin)} onOpen={onOpen} />;
}
