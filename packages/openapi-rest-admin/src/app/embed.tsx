import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { RuntimeConfig } from '../../index.d.ts';
import { readApi } from '~/shared/api';
import { Admin, createAdminRouter } from './Admin';
import { createService } from './service';
import styles from './styles.css?inline';

export function createAdminInterface(selector: string, config: RuntimeConfig): { unmount: () => void } {
  const container = document.querySelector(selector);
  if (!container) throw new Error(`Container element "${selector}" not found`);

  const host = document.createElement('div');
  const surface = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  surface.adoptedStyleSheets = [sheet];
  container.replaceChildren(host);

  const service = createService(config);
  const router = createAdminRouter(service, config.basename);
  const root = createRoot(surface);
  root.render(
    <StrictMode>
      <Admin router={router} />
    </StrictMode>,
  );
  return {
    unmount: () => {
      root.unmount();
      router.dispose();
      host.remove();
      void service.auth.dispose();
      service.queries.clear();
    },
  };
}

export { readApi };
export default { createAdminInterface, readApi };
