import { useEffect, useState } from 'react';
import { type Trial, keepTrial, keptTrial } from '~/features/trial';
import { ConsolePage } from '~/routes/ConsolePage';
import { SourcesPage } from '~/routes/SourcesPage';
import { TrialAdminPage } from '~/routes/TrialAdminPage';
import { TryPage } from '~/routes/TryPage';

const LIVE = '/live';

export function App() {
  const [segment, setSegment] = useState(segmentOf);
  const [trial, setTrial] = useState(keptTrial);
  useEffect(() => {
    const follow = () => setSegment(segmentOf());
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, []);

  const open = (chosen: Trial, page: string) => {
    keepTrial(chosen);
    setTrial(chosen);
    history.pushState(null, '', page);
    setSegment(segmentOf());
  };

  if (segment === 'sources') return <SourcesPage />;
  if (segment === 'try' || (segment === 'own' && !trial)) return <TryPage isGone={segment === 'own'} onOpen={open} />;
  if (segment === 'own') return <TrialAdminPage trial={trial!} />;
  return <ConsolePage key={segment} basename={segment === 'live' ? LIVE : '/'} />;
}

function segmentOf(): string {
  const [, segment] = location.pathname.split('/');
  return ['sources', 'try', 'own', 'live'].includes(segment) ? segment : '';
}
