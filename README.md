<div align="center">
  <h1>🚀 OpenAPI Admin</h1>
  <p>Automatically generate admin interfaces from OpenAPI specifications</p>
  
  [![React Router](https://img.shields.io/badge/React%20Router-v7-blue.svg)](https://reactrouter.com/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg)](https://www.typescriptlang.org/)
  [![React](https://img.shields.io/badge/React-19.1-blue.svg)](https://reactjs.org/)
  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

  <img src="docs/snapshots/home.png" alt="OpenAPI Admin Dashboard" width="100%" />
</div>

---

OpenAPI REST Admin reads an API's OpenAPI document and gives you an admin for it: tables, forms, and create, read, update, and delete, with no code per resource. It runs in the browser and calls your API directly.

Embed it in one service as that service's admin, or deploy it once as a console over several services. [spec/README.md](spec/README.md) says which APIs it supports and what it leaves out.

## Use it in a page

```html
<!DOCTYPE html>
<html>
  <body style="margin: 0">
    <div id="app"></div>
    <script src="https://cdn.jsdelivr.net/npm/openapi-rest-admin/dist/assets/openapi-rest-admin.js"></script>
    <script>
      OpenAPIRestAdmin.createAdminInterface('#app', {
        openapiDocUrl: 'https://api.example.com/openapi.json',
        siteTitle: 'My API Admin',
      });
    </script>
  </body>
</html>
```

[docs/STANDALONE_USAGE.md](docs/STANDALONE_USAGE.md) covers npm, every option, and signing in through OIDC. A Go service can mount the admin with the handler in [integrations/go](integrations/go).

## Run a console for several services

List the services in a file, and run the image that this repository builds:

```bash
git clone https://github.com/saltbo/openapi-rest-admin.git
cd openapi-rest-admin
docker compose up --build
```

The console at http://localhost:8080 shows the services in [example/console/console.yaml](example/console/console.yaml). [docs/CONSOLE.md](docs/CONSOLE.md) covers the configuration, a shared sign-in, and services that do not allow cross-origin requests.

## Run it from source

You need Node.js 22.19 or later and pnpm.

```bash
git clone https://github.com/saltbo/openapi-rest-admin.git
cd openapi-rest-admin
pnpm install
pnpm dev
```

This serves the site in `apps/site`, an admin for a small read-only bookstore API, at http://localhost:8787, and one for Stripe's customers with simulated data at http://localhost:8787/stripe. To open your own API instead, set `openapiDocUrl` in `apps/site/public/config.json`. The API has to allow cross-origin requests from the site, unless `"simulated": true` beside it answers them from the document.

[example/simple-rest-server](example/simple-rest-server) is an API with full create, read, update, and delete to try the admin against. Its document is at `http://localhost:3000/openapi.json`.

To work on the package itself with hot reload, run `pnpm --filter openapi-rest-admin dev` and add the address of your document to the page as `?document=`.

## 🔧 Supported OpenAPI Features

### Resource Detection

OpenAPI 2.0, 3.0, 3.1, and 3.2 documents, in JSON or YAML. [The conventions](spec/README.md#conventions) say what is recognized as a resource, and an [adapter](docs/ADAPTERS.md) connects an API that departs from them.

### Schema Support

- Basic types (string, number, boolean)
- Complex types (objects, arrays)
- Validation (required fields, formats, enums)
- Example values

## � Troubleshooting

<img src="docs/snapshots/list.png" width="100%" />
<img src="docs/snapshots/detail.png" width="100%" />

### Common Issues

1. **CORS Errors**: Ensure your API allows cross-origin requests, or let a [console](docs/CONSOLE.md#forwarding) forward them
2. **Invalid Schema**: Check that your OpenAPI spec is valid JSON/YAML
3. **No Resources Found**: Compare your spec with [the conventions](spec/README.md#conventions), and describe the differences in an [adapter](docs/ADAPTERS.md)
4. **Config Loading Failed**: Check browser console for errors

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed guidelines.

## License

MIT License - see [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [React Router v7](https://reactrouter.com/) - Routing
- [shadcn/ui](https://ui.shadcn.com/) - UI components
- [react-jsonschema-form](https://github.com/rjsf-team/react-jsonschema-form) - Forms from schemas
- [@scalar/openapi-upgrader](https://github.com/scalar/scalar) - Reading every OpenAPI version

---

**Made with ❤️ for the API development community**
