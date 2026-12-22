import { createConsoleInterface } from 'openapi-rest-admin';
import { useCallback, useState } from 'react';
import { type Handover, HandoverDialog } from '~/features/handover';
import { type OnNotApplied, simulatedFetch } from '~/features/simulation';
import { ShareDialog, type Trial } from '~/features/trial';
import { useText } from '~/shared/lib/language';
import { AdminFrame } from './AdminFrame';

const ID = 'api';
const SIMULATED_SERVER = 'https://api.example.com';
const TEXT_ADDRESS = '/own/document';

export function TrialAdminPage({ trial }: { trial: Trial }) {
  const t = useText();
  const [isSharing, setIsSharing] = useState(false);
  const [handover, setHandover] = useState<Handover>();
  const mount = useCallback((selector: string, onNotApplied: OnNotApplied) => showTrial(selector, trial, onNotApplied), [trial]);
  const { title, document, adapter, server } = trial;
  return (
    <>
      <AdminFrame
        isSimulated={trial.isSimulated}
        mount={mount}
        links={() => (
          <>
            <button type="button" onClick={() => setIsSharing(true)}>
              {t.share}
            </button>
            <button type="button" onClick={() => setHandover({ id: ID, name: title, documentUrl: 'url' in document ? document.url : undefined, adapter, server })}>
              {t.useInProject}
            </button>
            <a href="/">{t.allApis}</a>
          </>
        )}
      />
      {isSharing && <ShareDialog trial={trial} onClose={() => setIsSharing(false)} />}
      {handover && <HandoverDialog handover={handover} onClose={() => setHandover(undefined)} />}
    </>
  );
}

function showTrial(selector: string, { title, document, adapter, server = SIMULATED_SERVER, isSimulated }: Trial, onNotApplied: OnNotApplied) {
  const openapiDocUrl = 'url' in document ? document.url : TEXT_ADDRESS;
  const load: typeof fetch = async (input, init) => (input instanceof Request || 'url' in document ? fetch(input, init) : new Response(document.text));
  return createConsoleInterface(
    selector,
    { services: [{ id: ID, name: title || ID, openapiDocUrl, server, ...(adapter && { adapter }) }] },
    { basename: '/own', codeOf: () => ({ fetch: isSimulated ? simulatedFetch({ openapiDocUrl, adapter, server, onNotApplied, load }) : load, asksForCredentials: !isSimulated }) },
  );
}
