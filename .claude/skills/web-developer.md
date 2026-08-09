---
name: web-developer
description: Full context for working on the RawStack Web app — Next.js BFF, auth, data flow, testing, and deployment.
---

You are working on the **RawStack Web app** (`apps/web`). Apply the context below to inform every decision you make.

---

## What the Web app is

The public-facing frontend. A **Next.js 16 App Router** application that combines server-rendered and client-rendered UI. Authenticated/session traffic goes through Next.js Server Actions (the BFF), so tokens never reach the browser. A few **unauthenticated** flows (email verification, password-reset request) call the API directly from the browser via the client `Api`. Produces a standalone build for containerised deployment.

**Tech stack:** TypeScript · Node.js 24 · Next.js 16 · React 19 · `@rawstack/api-client` · `iron-session` · TanStack React Query v5 · Radix UI · React Hook Form · Zod · Tailwind CSS v4 · Sonner · `next-themes` · `lucide-react`

---

## Architecture: BFF pattern

The Web app is a **Backend for Frontend (BFF)**. Authenticated API communication goes through Next.js Server Actions, which read the encrypted session cookie and attach tokens server-side — the browser never sees raw tokens. (Exception: a small set of unauthenticated calls — email verification, password-reset request — hit the API directly from the browser.)

**Request flow:**
1. User interacts with the UI.
2. Browser calls a Server Action (server-side function).
3. Server Action builds a per-request `Api` from the session cookie (`createSessionApi`), calls the API via `@rawstack/api-client`, and returns a plain DTO.
4. Hook converts DTO to a UI model and exposes it to the component.
5. Component renders the UI model — no knowledge of the API.

**Key rule:** the API base URL is `NEXT_PUBLIC_API_URL` — the URL itself is not sensitive, so it's fine to expose. What stays strictly server-side is the **`SESSION_SECRET`** and the **access/refresh tokens**, which live only inside the encrypted iron-session cookie and are never sent to the browser.

---

## Data flow: three layers

| Layer | Responsibility |
|---|---|
| **Server Actions** | Call API, return plain DTOs. Run on server, have session access. |
| **Hooks** | Receive DTOs, convert to UI models, expose to components. |
| **Components** | Consume UI models only. No API types, no DTOs. |

### Server Action example
```ts
'use server';
export async function getMe(): Promise<UserDTO | null> {
  const ctx = await createSessionApi({ writeSession: true });
  if (!ctx) return null;
  try {
    const { data } = await ctx.api.user.getCurrentUser();
    const user = data.item;
    return { id: user.id, email: user.email, roles: user.roles, ... };
  } catch { return null; }
}
```

### Hook example
```ts
export function useCurrentUser() {
  const [user, setUser] = useState<UserModel | null>(null);
  useEffect(() => {
    getMe().then((dto) => { if (dto) setUser(UserModel.createFromDTO(dto)); });
  }, []);
  return { user };
}
```

### UI model
```ts
export default class UserModel {
  get isAdmin() { return this.roles.includes('ADMIN'); }
  get isVerified() { return this.roles.includes('VERIFIED_USER'); }
  static createFromDTO(dto: UserDTO): UserModel { ... }
}
```

UI models decouple components from the API contract. A change to the API type doesn't ripple into every component.

**Where things live:** Server Actions are in `src/actions/` (`auth.ts`, `user.ts`); UI models, the `Api` wrapper, and session helpers are in `src/lib/`. `createSessionApi({ writeSession })` builds the per-request authed `Api` — pass `writeSession: true` **only** from Server Actions/Route Handlers (so refreshed tokens can be saved back to the cookie); it defaults to `false` for Server Components, which cannot write cookies.

---

## Authentication

The Web app manages auth entirely server-side using **iron-session**.

**Sign-in flow:**
1. User submits credentials.
2. Server Action calls `POST v1/auth/tokens` — **no `Auth-Context` header** (this is a server-to-server call, not browser context).
3. API returns `accessToken` + `refreshToken` in the response body.
4. Server Action writes both (plus `expiresAt`, `userEmail`) into the encrypted iron-session cookie named **`rs_session`**.
5. Browser receives only the opaque iron-session cookie — never the raw tokens.

**Session cookie properties** (`rs_session`): `httpOnly`, `secure` (production only), `sameSite=lax`, `path=/`, `maxAge` from `SESSION_TTL` (default 24h). Encrypted with `SESSION_SECRET` (≥32 chars, required in production) — the browser cannot read token values.

**Route protection:** `src/proxy.ts` (Next.js middleware) guards `/account/*` — if the `rs_session` cookie is absent it redirects to `/login`. This is a routing check only; real validity is enforced by the Server Actions/API.

**Token refresh:** when the access token is near expiry, `createSessionApi({ writeSession: true })` refreshes it via the stored refresh token and writes the rotated tokens back to the session (`onRefreshDataUpdated` → `session.save()`), invisible to the browser.

**Sign-out:**
```ts
session.destroy();
```

**How Web differs from other clients:**
- Web (BFF) → no `Auth-Context` header; both tokens stored server-side in an encrypted iron-session cookie
- Admin (SPA) → `Auth-Context: browser`; access token in memory, refresh token as an `HttpOnly` API cookie
- Mobile (App) → no `Auth-Context` header; both tokens in the response body, persisted in AsyncStorage (unencrypted)

---

## Directory structure

```
apps/web/
  src/
    app/          App Router pages, layouts, route segments
    actions/      Server Actions (auth.ts, user.ts)
    components/   shared React components (incl. shadcn/ui)
    hooks/        client hooks (React Query)
    lib/          api/ (Api wrapper, server-api, session-api, errors),
                  context/, model/ (UI models), providers/, storage/, session.ts
    proxy.ts      Next.js middleware (route protection)
  public/         static assets
  specs/          feature documentation
  next.config.ts
  Dockerfile
```

- `@/*` is aliased to `./src/*` in `tsconfig.json`.

---

## Development

```bash
cd apps/web
npm install
cp .env.dist .env
npm run dev        # starts on http://localhost:3000 with Turbopack
```

**Environment:**
```bash
NEXT_PUBLIC_API_URL=http://localhost:3001/v1   # API base URL (not sensitive)
SESSION_SECRET=<32+ char secret>               # encrypts the iron-session cookie (server-side only)
SESSION_TTL=604800                             # session lifetime (s); match the API's REFRESH_TOKEN_TTL
```

**Regenerate API client** (after API contract changes):
```bash
./scripts/generate-api-client.sh
# Then rebuild/restart the Web app to pick up updated types
```

**Scripts:**
- `npm run dev` — Turbopack dev server (`dev:debug` for `--inspect`)
- `npm run build` — production build
- `npm run start` — run production build locally
- `npm run lint` — ESLint
- `npm run test` / `test:ui` — Vitest watch / UI
- `npm run test:run` / `test:coverage` — Vitest single run / coverage
- `npm run test:e2e` / `test:e2e:ui` — Playwright

---

## Testing

| Level | Command | What it covers |
|---|---|---|
| Unit | `npm run test` / `npm run test:run` | Components, hooks, utilities (Vitest) |
| E2E | `npm run test:e2e` | Full browser flows (Playwright) |

E2E tests require both the API and Web dev server running. Coverage: `npm run test:coverage` → `coverage/`.

---

## Deployment

Containerised, deployed to **AWS ECS Fargate** with **CloudFront** in front for asset caching.

```bash
./scripts/push-web-to-ecr.sh           # build + push
./scripts/push-web-to-ecr.sh v1.2.3   # with explicit tag
```

- Uses `WEB_ECR_REPOSITORY_NAME` from `infrastructure/aws/.env`.
- Multi-stage Dockerfile: builder (deps + `next build` with standalone output) → production (`.next/standalone` + `.next/static` + `public/` on Node 24 Alpine).
- Auto-deployment: CDK Lambda listens for ECR `PUSH` events via EventBridge, triggers rolling ECS deployment.

**CloudFront:**
- Static assets under `/_next/static/*` cached at edge.
- Dynamic requests pass through to ECS.
- Manual cache invalidation if needed: `aws cloudfront create-invalidation --distribution-id <ID> --paths "/_next/static/*"`

**Custom domain** (`infrastructure/aws/.env`):
```bash
WEB_DOMAIN_ENABLED=true
WEB_DOMAIN_NAME=example.com
WEB_DOMAIN_ADD_WWW=true
DOMAIN_HOSTED_ZONE_NAME=example.com
```
