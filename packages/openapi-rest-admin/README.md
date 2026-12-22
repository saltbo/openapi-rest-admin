# openapi-rest-admin

Generates an admin for your API from its OpenAPI document: tables, forms, and create, read, update, and delete, with no code per resource. It runs in the browser and calls your API directly.

With a bundler:

```bash
npm install openapi-rest-admin
```

```javascript
import { createAdminInterface } from 'openapi-rest-admin';

createAdminInterface('#app', {
  openapiDocUrl: 'https://api.example.com/openapi.json',
  siteTitle: 'My API Admin',
});
```

With a script tag:

```html
<div id="app"></div>
<script src="https://cdn.jsdelivr.net/npm/openapi-rest-admin/dist/assets/openapi-rest-admin.js"></script>
<script>
  OpenAPIRestAdmin.createAdminInterface('#app', {
    openapiDocUrl: 'https://api.example.com/openapi.json',
  });
</script>
```

The options, including signing in through OIDC, are in the [usage guide](https://github.com/saltbo/openapi-rest-admin/blob/master/docs/STANDALONE_USAGE.md). An API without conventional lists or operations is connected with an [adapter](https://github.com/saltbo/openapi-rest-admin/blob/master/docs/ADAPTERS.md). `createConsoleInterface` shows several services in one page, and the [console](https://github.com/saltbo/openapi-rest-admin/blob/master/docs/CONSOLE.md) does so from an image and a configuration file.
