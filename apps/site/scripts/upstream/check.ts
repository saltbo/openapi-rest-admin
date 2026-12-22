import type { Adapter } from 'openapi-rest-admin';
import { compare } from '../matrix/compare.ts';
import { type Measurement, measure } from '../matrix/measure.ts';
import type { CheckedApi } from './report.ts';

export interface Latest {
  id: string;
  address: string;
  baseline: Measurement;
  adapter?: Adapter;
  read: () => string;
}

export async function check({ id, address, baseline, adapter, read }: Latest): Promise<CheckedApi> {
  const found = { id, address, kept: baseline.version };
  try {
    const measurement = await measure(read(), adapter);
    return { ...found, latest: measurement.version, differences: compare(baseline, measurement) };
  } catch (error) {
    return { ...found, differences: [{ kind: 'lost', text: `The admin no longer opens it. ${(error as Error).message}` }] };
  }
}
