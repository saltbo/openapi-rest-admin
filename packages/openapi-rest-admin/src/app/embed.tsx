import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import type { ConsoleConfig, ConsoleOptions } from '../../console.d.ts';
import type { RuntimeConfig } from '../../index.d.ts';
import { watchPreferences } from '~/features/preferences';
import { readApi } from '~/shared/api';
import { isServiceAddress, readConsoleConfig } from '~/shared/config';
import { type Application, createAdmin, Running } from './Admin';
import { createConsole } from './Console';
import { ConsoleOpening } from './ConsoleOpening';
import styles from './styles.css?inline';
import { Surface } from './Surface';

interface Mounted {
  unmount: () => void;
}

export function createAdminInterface(selector: string, config: RuntimeConfig): Mounted {
  const admin = createAdmin(config);
  const page = mount(selector);
  const stop = run(page.show, admin, config.basename);
  return {
    unmount: () => {
      page.unmount();
      stop();
    },
  };
}

export function createConsoleInterface(selector: string, config: string | ConsoleConfig, options: ConsoleOptions = {}): Mounted {
  const page = mount(selector);
  let isMounted = true;
  let stop = () => {};
  const open = async () => {
    page.show(
      <Surface>
        <ConsoleOpening />
      </Surface>,
    );
    try {
      const checked = readConsoleConfig(typeof config === 'string' ? await loadConfig(config) : config);
      if (isMounted) stop = run(page.show, createConsole(checked, options), options.basename);
    } catch (error) {
      if (!isMounted) return;
      page.show(
        <Surface>
          <ConsoleOpening error={error as Error} onRetry={typeof config === 'string' ? () => void open() : undefined} />
        </Surface>,
      );
    }
  };
  void open();
  return {
    unmount: () => {
      isMounted = false;
      page.unmount();
      stop();
    },
  };
}

function run(show: (content: ReactNode) => void, { auth, routes, dispose }: Application, basename?: string): () => void {
  const router = createBrowserRouter(routes, { basename });
  show(<Running auth={auth} router={router} />);
  return () => {
    router.dispose();
    dispose();
  };
}

function mount(selector: string) {
  const container = document.querySelector(selector);
  if (!container) throw new Error(`Container element "${selector}" not found`);
  const host = document.createElement('div');
  const surface = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  surface.adoptedStyleSheets = [sheet];
  container.replaceChildren(host);
  const root = createRoot(surface);
  return {
    show: (content: ReactNode) => root.render(<StrictMode>{content}</StrictMode>),
    unmount: () => {
      root.unmount();
      host.remove();
    },
  };
}

async function loadConfig(address: string): Promise<string> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address}: ${response.status} ${response.statusText}`.trim());
  return response.text();
}

export { isServiceAddress, readApi, readConsoleConfig, watchPreferences };
export default { createAdminInterface, createConsoleInterface, isServiceAddress, readApi, readConsoleConfig, watchPreferences };
