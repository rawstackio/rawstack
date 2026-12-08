---
name: openapi-spec
description: Context for editing the RawStack OpenAPI spec (apps/api/docs/openapi-spec) — structure, conventions, and regenerating the typed API client. Trigger when adding, changing, or reviewing endpoints, request/response schemas, or the generated client.
---

You are editing the **RawStack OpenAPI spec** (`apps/api/docs/openapi-spec`). This is the source of truth for the HTTP contract and the input for the generated TypeScript client consumed by every frontend app. Apply the context below.

---

## What this is

The spec is a **multi-file OpenAPI 3.0.0 document**, split with `$ref` for maintainability. It is hand-authored (not generated from code), so it must be kept in sync with the actual API (`apps/api/src`) by hand. Frontends never call the API directly — they use the generated `@rawstack/api-client`, so the spec **is** the contract.

**Root spec:** `apps/api/docs/openapi-spec/v1/open-api.yml`

---

## Layout

```
apps/api/docs/openapi-spec/
  v1/
    open-api.yml                     # root: info, servers, securitySchemes, paths (all $ref)
    components/
      paths/
        <domain>/<resource>.yml      # one file per resource/route (auth/, user/)
      schemas/
        <domain>/<entity>/request.yml
        <domain>/<entity>/response.yml
        common/response.yml          # shared: Error, ConflictError, Pagination
  typescript/
    build.sh                         # generates + builds + distributes the client
    package.json  tsconfig.json  openapitools.json
```

- **`open-api.yml`** wires everything: each path key `$ref`s a file under `components/paths/`.
- **Path files** define HTTP operations (`get`, `post`, `patch`, `delete`) for one resource. `{param}` in the path key (e.g. `users-id.yml` → `/user/users/{id}`).
- **Schema files** group `request` and `response` object definitions per entity, referenced by anchor (e.g. `#/UserPostRequest`).

---

## Conventions

**Paths in the spec are unversioned** — the root `open-api.yml` uses `/auth/tokens`, `/user/users`. The live API serves these under `/v1` (global URI versioning), so `v1/` in the folder path *is* the version.

**Each operation must include:**
- `summary` (and `description` where it adds clarity)
- `tags: [ <domain> ]` — groups operations (`auth`, `user`)
- `operationId` — camelCase, **drives the generated client method name** (e.g. `listUsers` → `api.listUsers()`). Keep stable; renaming is a breaking change for consumers.
- `security: - BearerToken: []` on authenticated endpoints (omit for public ones like create-user / login)
- `responses` including the success code, relevant error codes, and a `default` → `common/response.yml#/Error`

**`$ref` paths are relative to the current file.** From a path file, schemas are `../../schemas/...`. Always ref by anchor: `../../schemas/user/response.yml#/UserResponse`.

**Reuse shared schemas** in `common/response.yml`:
- `Error` — standard `{ message, error, statusCode }` envelope for the `default` response
- `ConflictError` — 409 body
- `Pagination` — `{ page, perPage, totalItems }` for list `meta`

**Enums** must mirror the API exactly — roles are `[ADMIN, VERIFIED_USER]`.

---

## Keeping in sync with the API

Because the spec is hand-written, verify against `apps/api/src` when editing:
- **Route & method** → the `*.action.ts` controller (`@Controller`, `@Get/@Post/@Patch`).
- **Request body** → the Zod `*.request.ts` DTO (mirror required fields, types, formats, enums).
- **Response shape** → the `*.response-dto.ts` / `*.response-builder.ts`. Remember responses are enveloped: single = `{ item: {...} }`, collection = `{ items: [...], meta: { pagination } }`.
- **Auth** → guards on the action (`JwtGuard` ⇒ `security: BearerToken`; `AdminGuard`/ownership guards ⇒ note in `description`).
- **Error codes** → the domain exceptions the handler/service can throw (see `GlobalHttpExceptionFilter`: 401/403/404/409/422).

---

## Adding or changing an endpoint (checklist)

1. **Schema** — add/update the request and/or response object in `components/schemas/<domain>/<entity>/`. Reuse `common` schemas where possible.
2. **Path** — add the operation to the resource file in `components/paths/<domain>/`, or create a new `<resource>.yml`. Include `summary`, `tags`, `operationId`, `security`, and `responses`.
3. **Register** — if it's a new path/resource file, add the route + `$ref` under `paths:` in `open-api.yml`.
4. **Cross-check** the API source (routes, DTOs, response envelope, guards, error codes) so the contract matches reality.
5. **Regenerate the client** (see below) and confirm it builds.
6. **Bump `info.version`** in `open-api.yml` (and the client `package.json`) for contract changes following the existing `v0.1.0-beta.x` scheme.

---

## Regenerating the client

After any spec change, regenerate the typed client:

```bash
./scripts/generate-api-client.sh
```

This wraps `apps/api/docs/openapi-spec/typescript/build.sh`, which:
- runs `openapitools/openapi-generator-cli` (Docker) with generator `typescript-axios`,
- writes to `packages/api-client/src` and runs `npm install` to build the shared package,
- refreshes the generated source and build output in any frontend with the client already installed.

**Requires Docker running.** The output package is `@rawstack/api-client`.

---

## Gotchas

- Change the spec and regenerate instead of hand-editing the generated files in `packages/api-client/src`.
- Renaming an `operationId` or changing a schema's required fields/types is a **breaking change** for every frontend — call it out.
- Keep `servers.url` as-is; it's only used for docs/tooling, not by the generated axios client.
- Validate YAML and `$ref` targets before regenerating — a bad ref fails the Docker generation with a terse error.
