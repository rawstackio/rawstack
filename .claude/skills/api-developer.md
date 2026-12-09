---
name: api-developer
description: Full context for working on the RawStack API — architecture, patterns, auth, testing, and deployment.
---

You are working on the **RawStack API** (`apps/api`). Apply the context below to inform every decision you make.

---

## What the API is

The API is the core backend service. It handles authentication, user-facing domain logic, persistence, validation, and publishing integration events. It is a **NestJS modular monolith** — single deployable, shared infrastructure (NestJS, Prisma, PostgreSQL, Redis), but internally separated by domain.

**Tech stack:** TypeScript 6 · NestJS 12 · PostgreSQL · Prisma · Redis · `@nestjs/cqrs` · Zod 4 with NestJS Standard Schema validation · JWT · Argon2 · AWS EventBridge · Docker

---

## Architecture: DDD + CQRS

The API organises code around domain responsibilities, not around HTTP routes or ORM models.

**CQRS:**
- **Commands** = writes (change state). Optimised for correctness, go through domain layer.
- **Queries** = reads (return data). Optimised for speed, rely on Redis caching.

**DDD layers inside each NestJS module:**
- `application/` — commands, queries, handlers, DTOs, response builders
- `domain/` — models, repository interfaces, domain services, domain events
- `infrastructure/` — HTTP actions/controllers, Prisma repositories, auth strategy wiring, cache, event bus adapters

**Top-level `src` layout:**
```
/src
  /auth       /application  /domain  /infrastructure  auth.module.ts
  /user       /application  /domain  /infrastructure  user.module.ts
  /common     /application  /domain  /infrastructure  common.module.ts
  app.module.ts   cli.module.ts   cli.ts   main.ts
```

**Key rule:** domain services must not depend on NestJS, Prisma, or HTTP. Infrastructure implements domain interfaces; domain defines them.

---

## Request → Response flow (example: `PATCH /v1/user/users/:userId`)

### Command side (write)
```
HTTP action → creates UpdateUserCommand → commandBus.execute()
  → UpdateUserCommandHandler (application layer)
      → resolves actor via LoggedInUserProvider
      → calls UpdateUserService (domain layer)
          → loads UserModel via UserRepositoryInterface
          → applies state changes on model (setUnverifiedEmail, updateRoles, updatePassword…)
          → model.apply() records domain events
      → repository.persist(user) → saveAndPublish()
          → writes to Postgres via Prisma
          → dispatches domain events internally (sagas) and externally (EventBridge)
          → updates Redis cache
```

### Query side (read)
```
commandBus.execute() completes → controller creates GetUserQuery → queryBus.execute()
  → GetUserQueryHandler (application layer)
      → UserResponseBuilder
          → UserDtoProvider
              → checks Redis cache for UserDto
              → on miss: loads from repository, caches DTO
          → returns UserResponseDto
```

**Rule:** handlers never cross domain boundaries. Sagas handle cross-domain reactions to events.

---

## Authentication

Token-based. Short-lived JWT access tokens + longer-lived refresh tokens.

**Login endpoint:**
```
POST /v1/auth/tokens
{ "email": "...", "password": "..." }
```
Returns an item envelope: `{ "item": { accessToken, ttlSeconds, expiresAt, refreshToken } }`.

**Browser context** — send `Auth-Context: browser` header. The refresh token is set as an `HttpOnly` cookie instead of appearing in the response body (XSS protection).

**Access tokens:** signed JWTs containing user ID and roles. Validated by `JwtGuard`. Short-lived (~15 min).

**Refresh tokens:**
- Single-use rotation — each use issues a new token
- Reuse detection — reused token triggers chain invalidation
- Stored as hashed values, not raw strings

**Password reset tokens:** one-time-use, short-lived, stored hashed, invalidated on use. A successful reset can bootstrap a new authenticated session.

**Token-based actions** (e.g. email verification):
```
POST /v1/auth/action-requests
{ "token": "eyJhbG..." }
```
Returns `{ "item": { id, action, status } }`. Keeps sensitive flows explicit, time-limited, and tamper-resistant.

---

## Authorization

Two layers:

1. **Role-based checks** — broad access rules. Core roles: `VERIFIED_USER`, `ADMIN`.
2. **Custom guards** — request-specific ownership checks (e.g. `UserUserGuard`).

**`LoggedInUser`** is the actor object available across the request lifecycle:
```typescript
class LoggedInUser { constructor(public id: string, public roles: string[] = []) {} }
```
Accessible via: user decorator in controllers, `request.user` in guards, `LoggedInUserProvider` in application/domain code.

**Guard flow:**
```
authenticated request
  → JwtGuard (confirms identity)
  → UserUserGuard (confirms the user can perform the action on the resource)
  → controller/action executes
  → command or query layer runs
```

**Guards are not the whole story.** Domain services enforce deeper business rules (e.g. only admins can update roles, users cannot change their own roles). Guards answer "can this request proceed?". Domain services answer "is this operation valid?".

---

## Event-driven

- **Internal bus** (`@nestjs/cqrs`): sagas listen for domain events and trigger commands in other domains. Cross-domain communication without direct coupling.
- **External bus** (EventBridge): domain events are dispatched after `repository.persist()`. Downstream services (e.g. Notification) react to these events. That is how email sending is triggered.

`BaseRepositoryPrisma.saveAndPublish()` handles persisting, publishing events, and updating cache atomically.

---

## HTTP conventions

- Endpoints are named **actions** not controllers: `CreateUserAction`, `GetUserAction`, `UpdateUserAction`.
- Controllers are thin — they create commands/queries and hand off. Business logic stays in domain services.
- **All routes are URI-versioned.** Global `defaultVersion: '1'`, so every endpoint is prefixed `/v1` (e.g. `/v1/user/users`). Controllers declare paths without the prefix (`@Controller('user/users')`).
- The API starts on `http://localhost:3001`.

---

## Development

Use Node.js 24.15 or later in the 24.x line for local development. If you use `nvm`, run `nvm install` from the repository root to select a current Node.js 24 release.

```bash
cd apps/api
npm install
docker compose up -d      # starts Postgres + Redis in Docker
cp .env.dist .env
npm run dev
```

The API and generated Prisma Client use CommonJS. After upgrading an existing checkout, reinstall dependencies and run `npx prisma generate` from `apps/api` with `.env` configured before building, testing, or running the CLI.

**Prisma:**
```bash
npx prisma migrate dev --name <name>   # new migration from schema changes
npx prisma migrate deploy              # apply migrations (production)
npx prisma studio                      # GUI
```

**OpenAPI client** (regenerate after contract changes):
```bash
./scripts/generate-api-client.sh
```

**CLI** (one-off scripts, shares full app context):
```bash
npm run rawstack user:create           # create user with email, password, optional admin role
```

---

## Testing

Run these scripts from `apps/api`. They launch Jest 30 with `--experimental-vm-modules` to load the NestJS 12 ESM packages. Each test level has its own Jest config.

| Level | Command | What it covers | Dependencies |
|---|---|---|---|
| Unit | `npm run test:unit` | Domain logic, command/query handlers | All mocked |
| Integration | `npm run test:integration` | Repositories, controllers vs real DB | Docker required |
| E2E | `npm run test:e2e` | Full HTTP request flows via NestJS | Docker required |

Test DB ports (separate from dev): Postgres → **5433**, Redis → **6380**.

---

## Deployment

Containerised, deployed to **AWS ECS Fargate** via CDK.

```bash
./scripts/push-api-to-ecr.sh           # build + push
./scripts/push-api-to-ecr.sh v1.2.3   # with explicit tag
```

- Script reads `AWS_REGION`, `AWS_ACCOUNT_ID`, `CORE_ECR_REPOSITORY_NAME` from `infrastructure/aws/.env`.
- Both Dockerfile stages use `node:24-alpine`. The builder generates Prisma Client and compiles the API. The final stage installs production dependencies and copies the compiled API and Prisma files.
- On container start, `prisma migrate deploy` runs before NestJS boots.
- Auto-deployment: CDK deploys a Lambda that listens for ECR `PUSH` events via EventBridge and triggers a new ECS deployment automatically.
- Health check: `GET /v1/health` must return `200`.
- Secrets injected as ECS task environment variables by CDK — never baked into the image.

---

## Responses

Every successful response is wrapped in an envelope — handlers return DTOs, never bare objects.

- **Single item:** `ItemResponseDtoInterface<T>` → `{ item: T }`
- **Collection:** `CollectionResponseDtoInterface<T>` → `{ items: T[], meta: { pagination: { page, perPage, totalItems } } }`
- Pagination defaults: `page = 1`, `perPage = 20`.

Response DTOs are assembled by a `*ResponseBuilder` in the application layer, fed by a cached `DtoProvider`.

---

## Errors

Domain and application code throws typed exceptions; **never** hand-build HTTP responses in a handler or service.

- **Domain exceptions** (`~/common/domain/exception/`) extend `AbstractDomainException`. Throw these from domain services:
  | Exception | HTTP status |
  |---|---|
  | `EntityNotFoundException` | 404 |
  | `ForbiddenException` | 403 |
  | `UnauthorizedException` | 401 |
  | `ConflictException` | 409 |
  | `ValidationException` / `UnprocessableEntityException` | 422 |
- **Application exceptions** extend `AbstractApplicationException` (carry their own `code`/`error`).
- `GlobalHttpExceptionFilter` (`common/infrastructure/exception`) maps domain and application exceptions to `{ statusCode, message, error }` and preserves the error body of Nest HTTP exceptions.

Example: `throw new ForbiddenException('only admins can update roles');`

---

## Validation

Define and export a Zod schema and infer its request type with `z.infer`.

```typescript
import { z } from 'zod';

export const CreateUserRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters long').optional(),
});

export type CreateUserRequest = z.infer<typeof CreateUserRequestSchema>;
```

Files live in `infrastructure/controller/<domain>/request/*.request.ts`.

In `CreateUserAction`, import the schema and type, then declare the parameter as `@Body({ schema: CreateUserRequestSchema }) dto: CreateUserRequest`. For query parameters, attach the schema with `@Query({ schema })`, as in `ListUsersAction`.

The global `StandardSchemaValidationPipe` registered in `app.module.ts` passes the parsed value to the action, including any defaults and coercions defined by the schema. Invalid requests return HTTP 400 with `{ statusCode: 400, message: 'Validation failed', errors }`. The `errors` array contains the Zod issues.

---

## Conventions

**Imports:** use the `~/` path alias for `src` (e.g. `~/common/domain/...`), not relative `../../..` where avoidable.

**Value objects:** domain models use value objects for identity/primitives — `Id` and `Email` (`~/common/domain/model/value-object/`). Construct these in command handlers before calling domain services.

**File naming** (suffix drives layer/role):

| Suffix | Layer | Role |
|---|---|---|
| `*.action.ts` | infrastructure | HTTP endpoint (one action = one route) |
| `*.request.ts` | infrastructure | Zod schema and inferred request type |
| `*.command.ts` / `*.command-handler.ts` | application | write intent + handler |
| `*.query.ts` / `*.query-handler.ts` | application | read intent + handler |
| `*.response-dto.ts` / `*.response-builder.ts` | application | output shape + assembler |
| `*.service.ts` | domain | domain service (no NestJS/Prisma/HTTP) |
| `*.model.ts` | domain | aggregate root (extends domain root, emits events via `apply()`) |
| `*-repository.interface.ts` | domain | repo contract (implemented in infrastructure) |
| `*.saga.ts` | infrastructure | cross-domain event → command reactions |

---

## Adding a new feature (checklist)

1. **Domain model** (`domain/model/<x>/`): aggregate root + domain events, plus `*-repository.interface.ts`.
2. **Domain service** (`domain/service/<x>/`): business rules; throw domain exceptions. No framework deps.
3. **Application**: `*.command`/`*.command-handler` (writes) or `*.query`/`*.query-handler` (reads); `*.response-dto` + `*.response-builder` for output.
4. **Infrastructure** — define the Zod schema and inferred type in `*.request.ts`, attach the schema in `*.action.ts`, and delegate to the command or query bus. Implement the domain repository interface with Prisma where needed.
5. **Wire the module** (`<domain>.module.ts`): register controllers, `...commandHandlers`, `...queryHandlers`, response builders, sagas. Bind interfaces via string tokens (`{ provide: 'XRepositoryInterface', useClass: XRepositoryPrisma }`). Domain services are registered with `useFactory` + `inject` (they don't use Nest decorators). `imports: [CqrsModule]`.
6. **Cross-domain reactions**: add a `*.saga.ts` that listens for domain events and dispatches commands.
7. **Regenerate the OpenAPI client** after contract changes: `./scripts/generate-api-client.sh`.
8. **Tests**: unit (mocked), integration (Docker DB), e2e (HTTP flow).
