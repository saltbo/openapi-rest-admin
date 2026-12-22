import { render, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { answers, listOf, person } from '~/shared/api/openapi/__tests__/sampleApi';
import { type Application, createAdmin, Running } from '../Admin';

export const paging = [
  { name: 'page', in: 'query', schema: { type: 'integer' } },
  { name: 'limit', in: 'query', schema: { type: 'integer' } },
];

export function serve(name: string, count = 1, extra: Partial<Parameters<typeof createAdmin>[0]> = {}, parameters: object[] = paging, operation: object = {}, more: object = {}) {
  const origin = `https://${name}.example.com`;
  const document = {
    openapi: '3.0.3',
    info: { title: name, version: '1' },
    servers: [{ url: origin }],
    paths: { '/people': { get: listOf(person, { parameters, ...operation }) }, '/people/{id}': { get: answers(person) }, ...more },
    components: { securitySchemes: { key: { type: 'apiKey', in: 'header', name: 'X-Key' } } },
  };
  const received: Request[] = [];
  const service = createAdmin({
    openapiDocUrl: '/openapi.json',
    siteTitle: name,
    ...extra,
    fetch: async (target) => {
      if (!(target instanceof Request)) return Response.json(document);
      received.push(target);
      const page = Number(new URL(target.url).searchParams.get('page') ?? 1);
      return Response.json(Array.from({ length: page * 10 <= count ? 10 : Math.max(0, count - (page - 1) * 10) }, (_, index) => ({ id: index + 1, name: `${name} ${index + 1}` })));
    },
  });
  return { service, received };
}

export const show = ({ auth, routes }: Application, at = '/r/people') => {
  const { container } = render(<Running auth={auth} router={createMemoryRouter(routes, { initialEntries: [at] })} />);
  return within(container);
};
