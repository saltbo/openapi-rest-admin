import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Measurement } from './measure.ts';

const fileOf = (id: string) => new URL(`../../matrix/${id}.json`, import.meta.url);

export const readBaseline = (id: string): Measurement | undefined => (existsSync(fileOf(id)) ? JSON.parse(readFileSync(fileOf(id), 'utf8')) : undefined);

export const writeBaseline = (id: string, measurement: Measurement) => writeFileSync(fileOf(id), `${JSON.stringify(measurement, null, 1)}\n`);
