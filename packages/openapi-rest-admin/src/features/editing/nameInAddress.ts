import type { Resource } from '~/shared/api';

export function nameInAddress({ id, name }: Resource, page: string): string {
  const template = id.split('/');
  const parent = page.split('/').findLast((_, index) => template[index]?.startsWith('{'));
  return parent === undefined ? name : `${decodeURIComponent(parent)}/${name}`;
}
