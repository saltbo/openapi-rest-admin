import { existsSync, readFileSync } from 'node:fs';
import type { Preset } from '../src/shared/config/presets.ts';

const publicFolder = new URL('../public/', import.meta.url);

export const folderOf = (id: string) => new URL(`apis/${id}/`, publicFolder);

export const presets: Preset[] = JSON.parse(readFileSync(new URL('config.json', publicFolder), 'utf8')).presets;

export const isOurs = ({ server }: Preset): boolean => server.startsWith('/');

export function chosenPresets(): Preset[] {
  const ids = process.argv.slice(2);
  const unknown = ids.filter((id) => !presets.some((preset) => preset.id === id));
  if (unknown.length > 0) throw new Error(`There is no preset ${unknown.join(', ')}.`);
  return ids.length > 0 ? presets.filter(({ id }) => ids.includes(id)) : presets;
}

export const readAdapter = (id: string) => {
  const file = new URL('adapter.json', folderOf(id));
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
};
