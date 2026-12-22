# openapi-rest-admin

Generates an admin for a REST API from its OpenAPI document: lists, records, and forms to create, change, and delete them, with no code per resource. It runs in the browser and calls your API directly. Try it at https://openapi-rest-admin.saltbo.workers.dev.

```bash
npm install openapi-rest-admin
```

```js
import { createAdminInterface } from 'openapi-rest-admin';

createAdminInterface('#app', {
  openapiDocUrl: 'https://api.example.com/openapi.json',
  siteTitle: 'My API Admin',
});
```

- [Embedding the admin](https://github.com/saltbo/openapi-rest-admin/blob/master/docs/EMBEDDING.md): the options, signing in, and what the page and the API have to allow.
- [Adapters](https://github.com/saltbo/openapi-rest-admin/blob/master/docs/ADAPTERS.md): connecting an API that departs from the conventions.
- [The console](https://github.com/saltbo/openapi-rest-admin/blob/master/docs/CONSOLE.md): several services in one page, with `createConsoleInterface` or from an image.
