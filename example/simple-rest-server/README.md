# A small API to try the admin against

It has authors, books, and notes with every operation, and keeps them in memory until it stops.

```bash
npm install
npm start
```

The document is at http://localhost:3000/openapi.json, and `PORT` moves the server. Give that address as `openapiDocUrl` to the page in the [README](../../README.md#with-a-script-tag), without `server`, because the document names it.
