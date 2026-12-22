import { createAdminInterface, type RuntimeConfig } from 'openapi-rest-admin';
import 'openapi-rest-admin/dist/assets/openapi-rest-admin.css';
import { type Destination, showDataSource } from './features/data-source';

interface AdminConfig extends RuntimeConfig {
  openapiDocUrl: string;
  siteTitle: string;
  simulated?: boolean;
}

interface SiteConfig extends AdminConfig {
  samples?: Record<string, AdminConfig>;
}

const response = await fetch('/config.json');
const { samples = {}, ...home }: SiteConfig = await response.json();
const [, segment] = location.pathname.split('/');
const opened = Object.hasOwn(samples, segment) ? segment : '';
const { simulated = false, ...options }: AdminConfig = opened ? { ...samples[opened], basename: `/${opened}` } : home;

const destinations: Destination[] = Object.entries({ '': home, ...samples }).map(([name, { siteTitle }]) => ({
  path: `/${name}`,
  title: siteTitle,
  isCurrent: name === opened,
}));
showDataSource(document.querySelector('#data-source')!, simulated, destinations);

if (simulated) {
  const { simulatedFetch } = await import('./features/simulation');
  options.fetch = simulatedFetch(options.openapiDocUrl, options.adapter);
}
createAdminInterface('#app', options);
