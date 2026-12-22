import { type Adapter, createConsoleInterface } from 'openapi-rest-admin';
import { useCallback, useState } from 'react';
import { type Handover, HandoverDialog } from '~/features/handover';
import { simulatedFetch } from '~/features/simulation';
import { adapterOf, documentOf, GROUPS, loadJson, type Preset, site } from '~/shared/config/site';
import { DICTIONARIES, useText } from '~/shared/lib/language';
import { AdminFrame } from './AdminFrame';

const TITLE = 'OpenAPI REST Admin';

export function ConsolePage({ basename }: { basename: '/' | '/live' }) {
  const t = useText();
  const isLive = basename === '/live';
  const [handover, setHandover] = useState<Handover | Error>();
  const mount = useCallback((selector: string) => showConsole(selector, basename), [basename]);
  const base = isLive ? basename : '';

  const links = (pathname: string) => {
    const id = pathname.slice(base.length).match(/^\/s\/([^/]+)/)?.[1];
    const preset = site.presets.find((candidate) => candidate.id === id);
    const page = preset ? pathname.slice(base.length) : '/';
    return (
      <>
        {isLive && <a href={page}>{t.useSimulated}</a>}
        {!isLive && (!preset || preset.live) && <a href={`/live${page}`}>{t.useReal}</a>}
        {preset && (
          <button type="button" onClick={() => handoverOf(preset).then(setHandover, setHandover)}>
            {t.useInProject}
          </button>
        )}
        <a href="/try">{t.tryYourOwn}</a>
      </>
    );
  };

  return (
    <>
      <AdminFrame isSimulated={!isLive} mount={mount} links={links} />
      {handover && <HandoverDialog handover={handover} onClose={() => setHandover(undefined)} />}
    </>
  );
}

function showConsole(selector: string, basename: '/' | '/live') {
  const isLive = basename === '/live';
  const { en, 'zh-CN': zhCN } = DICTIONARIES;
  const services = site.presets
    .filter(({ live }) => live || !isLive)
    .map(({ id, name, group, server, live = false }) => {
      const { resources, operations, covered, version, isAdapted } = site.coverage[id];
      const share = Math.floor((100 * covered) / operations);
      const data = isLive ? 'dataReal' : live ? 'dataBoth' : 'dataSimulated';
      return {
        id,
        name,
        group: GROUPS[group],
        description: { en: en.service(resources, share, version, isAdapted, en[data]), 'zh-CN': zhCN.service(resources, share, version, isAdapted, zhCN[data]) },
        openapiDocUrl: documentOf(id),
        server,
        ...(isAdapted && { adapter: adapterOf(id) }),
      };
    });
  const introduction = isLive ? { en: en.introductionLive, 'zh-CN': zhCN.introductionLive } : { en: en.introduction, 'zh-CN': zhCN.introduction };
  return createConsoleInterface(
    selector,
    { title: TITLE, introduction, services },
    { basename, ...(!isLive && { codeOf: ({ openapiDocUrl, adapter, server }) => ({ fetch: simulatedFetch(openapiDocUrl, adapter, server) }) }) },
  );
}

async function handoverOf({ id, name, server }: Preset): Promise<Handover> {
  const adapter: Adapter | undefined = site.coverage[id].isAdapted ? await loadJson(adapterOf(id)) : undefined;
  return { id, name, documentUrl: location.origin + documentOf(id), server: new URL(server, location.origin).href, adapter };
}
