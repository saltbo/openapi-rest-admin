import { type Adapter, createConsoleInterface } from 'openapi-rest-admin';
import { useCallback, useState } from 'react';
import { type Handover, HandoverDialog } from '~/features/handover';
import { type OnNotApplied, simulatedFetch } from '~/features/simulation';
import { adapterOf, documentOf, GROUPS, isLive, loadJson, type Preset, site } from '~/shared/config/site';
import { DICTIONARIES, useText } from '~/shared/lib/language';
import { AdminFrame } from './AdminFrame';

const TITLE = 'OpenAPI REST Admin';

export function ConsolePage({ basename }: { basename: '/' | '/live' }) {
  const t = useText();
  const isReal = basename === '/live';
  const [handover, setHandover] = useState<Handover | Error>();
  const mount = useCallback((selector: string, onNotApplied: OnNotApplied) => showConsole(selector, basename, onNotApplied), [basename]);
  const base = isReal ? basename : '';

  const links = (pathname: string) => {
    const preset = presetAt(pathname.slice(base.length));
    const page = preset ? pathname.slice(base.length) : '/';
    return (
      <>
        {isReal && <a href={page}>{t.useSimulated}</a>}
        {!isReal && (!preset || isLive(preset)) && <a href={`/live${page}`}>{t.useReal}</a>}
        {preset?.own && <a href={`/try?api=${preset.id}`}>{t.connectOwn}</a>}
        {preset && (
          <button type="button" onClick={() => handoverOf(preset).then(setHandover, setHandover)}>
            {t.useInProject}
          </button>
        )}
        <a href="/try">{t.tryYourOwn}</a>
      </>
    );
  };

  const stateOf = (pathname: string) => presetAt(pathname.slice(base.length))?.real;

  return (
    <>
      <AdminFrame isSimulated={!isReal} mount={mount} links={links} stateOf={stateOf} />
      {handover && <HandoverDialog handover={handover} onClose={() => setHandover(undefined)} />}
    </>
  );
}

function presetAt(page: string): Preset | undefined {
  const id = page.match(/^\/s\/([^/]+)/)?.[1];
  return site.presets.find((preset) => preset.id === id);
}

function showConsole(selector: string, basename: '/' | '/live', onNotApplied: OnNotApplied) {
  const isReal = basename === '/live';
  const { en, 'zh-CN': zhCN } = DICTIONARIES;
  const services = site.presets
    .filter((preset) => !isReal || isLive(preset))
    .map(({ id, name, group, server, real }) => {
      const { resources, operations, covered, version, isAdapted } = site.coverage[id];
      const share = Math.floor((100 * covered) / operations);
      return {
        id,
        name,
        group: GROUPS[group],
        description: { en: en.states[real], 'zh-CN': zhCN.states[real] },
        facts: [
          { name: { en: en.facts.version, 'zh-CN': zhCN.facts.version }, value: version },
          { name: { en: en.facts.resources, 'zh-CN': zhCN.facts.resources }, value: resources.toLocaleString('en') },
          { name: { en: en.facts.covered, 'zh-CN': zhCN.facts.covered }, value: `${share}%` },
          { name: { en: en.facts.adapter, 'zh-CN': zhCN.facts.adapter }, value: isAdapted ? { en: en.facts.adapted, 'zh-CN': zhCN.facts.adapted } : { en: en.facts.notNeeded, 'zh-CN': zhCN.facts.notNeeded } },
        ],
        openapiDocUrl: documentOf(id),
        server,
        ...(isAdapted && { adapter: adapterOf(id) }),
      };
    });
  const introduction = isReal ? { en: en.introductionLive, 'zh-CN': zhCN.introductionLive } : { en: en.introduction, 'zh-CN': zhCN.introduction };
  return createConsoleInterface(
    selector,
    { title: TITLE, introduction, services },
    { basename, ...(!isReal && { codeOf: ({ openapiDocUrl, adapter, server }) => ({ fetch: simulatedFetch({ openapiDocUrl, adapter, server, onNotApplied }), asksForCredentials: false }) }) },
  );
}

async function handoverOf({ id, name, server }: Preset): Promise<Handover> {
  const adapter: Adapter | undefined = site.coverage[id].isAdapted ? await loadJson(adapterOf(id)) : undefined;
  return { id, name, documentUrl: location.origin + documentOf(id), server: new URL(server, location.origin).href, adapter };
}
