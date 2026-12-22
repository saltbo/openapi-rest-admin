# The admin of an API in its Go service

`ora.New` returns an `http.Handler` that serves the admin which [OpenAPI REST Admin](https://github.com/saltbo/openapi-rest-admin) generates from an OpenAPI document. Its [README](https://github.com/saltbo/openapi-rest-admin#with-go) has a complete program. The fields of `ora.Config` are named as the [options of the admin](https://github.com/saltbo/openapi-rest-admin/blob/master/docs/EMBEDDING.md#options).
