# OpenAPI REST Admin

## Positioning

OpenAPI REST Admin generates an admin for an API from its OpenAPI document. It is for people who run services with a REST API and need to browse and change the data behind it without building an interface for each resource.

It is used in two forms:

- **Embedded.** A service carries the admin inside itself, as the admin of that one service.
- **Console.** One deployment covers several backend services, and people enter each service's admin from the same place.

### Which APIs it supports

It promises to work for APIs that follow its conventions: resources are collections with a list operation and records addressed by an identifier under it, and the document describes the shape of what they return. An API that departs from the conventions is connected through adapter configuration that says how it differs. The admin does not guess.

### What it does not do

- It is not a reader for API documentation, as Swagger UI and Scalar are.
- It is not a hosted service. Whoever uses it runs it.
- It has no account system. People sign in through the identity provider of the service they administer.
- It does not keep API credentials on anyone's behalf.

## Records

Scenarios are in [features/](features/), the project's own lint rules in [rules/](rules/), and the architecture decisions in [docs/adr/](../docs/adr/).
