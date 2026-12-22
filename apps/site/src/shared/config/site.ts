import type { Coverage, Preset, RealState } from './presets';

export type { Coverage, Preset, RealState };
export { GROUPS, isLive } from './presets';

export interface Site {
  retrieved: string;
  presets: Preset[];
  coverage: Record<string, Coverage>;
}

export const documentOf = (id: string) => `/apis/${id}/openapi.json`;
export const adapterOf = (id: string) => `/apis/${id}/adapter.json`;

export let site: Site;

export async function loadSite(): Promise<void> {
  const [config, coverage] = await Promise.all(['/config.json', '/coverage.json'].map(loadJson));
  site = { ...config, coverage };
}

export async function loadJson(address: string): Promise<any> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address}: ${response.status}`);
  return response.json();
}
