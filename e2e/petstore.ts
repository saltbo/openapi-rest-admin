import { readFileSync } from 'node:fs';
import type { Page, Route } from '@playwright/test';

interface Pet {
  id: number;
  name: string;
  status: string;
  photoUrls: string[];
}

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const origin = 'https://petstore.example.test';
const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

export async function usePetstore(page: Page) {
  const pets: Pet[] = [
    { id: 1, name: 'Biscuit', status: 'available', photoUrls: ['biscuit.png'] },
    { id: 2, name: 'Pepper', status: 'sold', photoUrls: ['pepper.png'] },
  ];
  await page.route('**/config.json', (route) =>
    route.fulfill({
      json: {
        openapiDocUrl: `${origin}/api/v3/openapi.json`,
        siteTitle: 'Petstore',
        adapter: JSON.parse(read('../example/adapters/petstore3.json')),
      },
    }),
  );
  await page.route(`${origin}/**`, (route) => answer(route, pets));
}

function answer(route: Route, pets: Pet[]) {
  const request = route.request();
  const { pathname, searchParams } = new URL(request.url());
  const call = `${request.method()} ${pathname.replace('/api/v3', '')}`;
  const respond = (json: unknown, status = 200) => route.fulfill({ status, headers, json });

  if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  if (call === 'GET /openapi.json') {
    return route.fulfill({ headers, body: read('../packages/openapi-rest-admin/src/shared/api/openapi/__tests__/fixtures/petstore3.json') });
  }
  if (call === 'GET /pet/findByStatus') {
    const status = searchParams.get('status');
    return status ? respond(pets.filter((pet) => pet.status === status)) : respond({ message: 'No status provided' }, 400);
  }
  if (call === 'POST /pet') {
    const pet: Pet = request.postDataJSON();
    if (!pet.id) return respond({ message: 'There was an error processing your request' }, 500);
    pets.push(pet);
    return respond(pet);
  }
  if (call === 'PUT /pet') {
    const changed: Pet = request.postDataJSON();
    const pet = pets.find(({ id }) => id === changed.id);
    return pet ? respond(Object.assign(pet, changed)) : respond({ message: 'Pet not found' }, 404);
  }
  const index = pets.findIndex(({ id }) => pathname === `/api/v3/pet/${id}`);
  if (index < 0) return respond({ message: `Nothing answers ${call}` }, 404);
  if (request.method() === 'DELETE') {
    pets.splice(index, 1);
    return route.fulfill({ headers, contentType: 'application/json', body: 'Pet deleted' });
  }
  return respond(pets[index]);
}
