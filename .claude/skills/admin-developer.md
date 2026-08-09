---
name: admin-developer
description: Full context for working on the RawStack Admin app — React SPA, auth, data flow, testing, and deployment.
---

You are working on the **RawStack Admin app** (`apps/admin`). Apply the context below to inform every decision you make.

---

## What the Admin app is

The internal operator dashboard — a **React 19 + Vite SPA** (single-page application, no SSR). It communicates with the core API directly from the browser using `@rawstack/api-client`. Deployed as a static build to **S3 behind CloudFront**.

**Tech stack:** TypeScript · React 19 · Vite 8 · React Router v7 · TanStack React Query v5 · TanStack React Table v8 · `@rawstack/api-client` · `dnd-kit` · Radix UI (via shadcn/ui) · Tabler Icons + Lucide · React Hook Form · Zod v4 · Tailwind CSS v4

---

## Architecture

The Admin is a pure SPA — no server-side rendering, no Next.js. React Router handles client-side navigation. All API calls go directly from the browser via `@rawstack/api-client`. TanStack React Query manages server state, caching, and refetching.

**State management is minimal by design.** React context for lightweight shared state; React Query for server state. No Zustand, Redux, or similar until clearly needed.

**UI:** shadcn/ui for shared components. TanStack React Table for sortable/filterable/paginated lists. `dnd-kit` for drag-and-drop. React Hook Form + Zod for form validation.

---

## Data flow

The Admin keeps API concerns out of the component layer via a three-layer pattern:

| Layer | Responsibility |
|---|---|
| **API hooks** | Call `@rawstack/api-client`, transform to UI models via React Query |
| **UI models** | Domain concepts shaped for the UI — isolate from API contract changes |
| **Components** | Consume UI models only, never raw API types |

### UI model example
```ts
export default class UserModel {
  get isAdmin() { return this.roles.includes('ADMIN'); }
  get isVerified() { return this.roles.includes('VERIFIED_USER'); }
  static createFromApiUser(user: User): UserModel { ... }
}
```

### Hook example
```ts
export function useGetUser({ userId }: UseGetUserParams) {
  const { data, isPending } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => Api.user.getUser(userId),
    select: (data) => UserModel.createFromApiUser(data.data.item),
    enabled: !!userId,
  });
  return { user: data, isBusy: isPending };
}
```

### Component example
```tsx
export function UserSummary({ userId }: UserSummaryProps) {
  const { user, isBusy } = useGetUser({ userId });
  if (isBusy) return <p>Loading user...</p>;
  if (!user) return <p>User not found.</p>;
  return <div><p>{user.email}</p></div>;
}
```

Components stay focused on rendering. They have no knowledge of API client types, React Query, or fetch internals.

---

## Authentication

The Admin is a browser SPA so it uses the API's **browser context** — different from the Web BFF approach.

**Sign-in flow:**
1. User submits credentials.
2. Admin calls `POST v1/auth/tokens`. The `Auth-Context: browser` header is set globally on the axios instance, so it's on every request.
3. API returns `accessToken` in the response body; sets `refreshToken` as an `HttpOnly` cookie scoped to `v1/auth/tokens`.
4. Admin stores `accessToken` in **application memory** only (the `Api` singleton / auth context) — never in `localStorage` or `sessionStorage`.
5. Subsequent API requests attach the in-memory access token as `Authorization: Bearer <token>`.

**What *is* persisted to localStorage:** only non-secret restore metadata — the user's email and token `expiresAt` (plus the cached user model). This is what enables silent restore after a page reload. The access token and refresh token are never persisted.

**Refresh token cookie properties:**
- `HttpOnly` — JavaScript cannot read it.
- Scoped to `v1/auth/tokens` — only sent to the token endpoint, never with regular API requests.

**Silent refresh on page load** (because the in-memory token is lost on reload):
1. Page loads, in-memory token is empty; the app reads the saved `userEmail` from localStorage.
2. Admin re-calls `POST v1/auth/tokens` with just `{ email }` — the browser auto-sends the `refresh-token` cookie. There is **no** dedicated `/refresh` endpoint; refreshing means calling the tokens endpoint again and relying on the cookie.
3. If the cookie is valid, the API returns a new access token and rotates the cookie.
4. Admin stores the new access token in memory. User is restored without a login screen.
5. If the cookie is missing/expired, the call fails → redirect to sign-in.

**Proactive refresh:** an axios request interceptor also refreshes the token *before* expiry (when it's within ~3s of `expiresAt`), guarded by a mutex so concurrent requests don't trigger multiple refreshes.

**Sign-out:**
- Clear the in-memory access token and stored auth metadata.
- Call `DELETE v1/auth/refresh-token-cookies` (`Api.auth.deleteRefreshTokenCookies()`) → API invalidates the refresh token and clears the cookie.
- Local logout proceeds even if the server call fails.

**How Admin differs from other clients:**
- Admin (SPA) → `Auth-Context: browser`; access token in memory, refresh token as an `HttpOnly` API cookie
- Web (BFF) → no `Auth-Context` header; both tokens stored server-side in an encrypted iron-session cookie
- Mobile (App) → no `Auth-Context` header; both tokens in the response body, persisted in AsyncStorage (unencrypted)

---

## Directory structure

```
apps/admin/
  src/
    main.tsx         application entry point
    App.tsx          root component + shared providers
    index.css        Tailwind v4 entry (config lives here, not a JS file)
    pages/           route-level components
    components/      shared UI components (incl. shadcn/ui)
    hooks/           feature API hooks (user/, password/, ui/)
    lib/             api/ (client wrapper + errors), context/ (auth, app),
                     model/ (UI models), storage/, hooks/, utils
    assets/          bundled images and assets
  public/            static files copied directly to dist
  vite.config.ts
  index.html
```

- `@/*` is aliased to `src/` in both `vite.config.ts` and `tsconfig.app.json`.
- Tailwind v4 has **no** `tailwind.config.ts` — it's wired via the `@tailwindcss/vite` plugin and configured in `src/index.css`.
- `npm install` copies and builds `@rawstack/api-client` from the shared `packages/api-client` directory.

---

## Development

```bash
cd apps/admin
npm install
cp .env.dist .env
npm run dev        # starts on http://localhost:5173 (Vite)
```

**Environment:**
```bash
VITE_API_URL=http://localhost:3001/v1    # must be VITE_ prefixed to reach the browser bundle
```

**Scripts:**
- `npm run dev` — Vite dev server with HMR
- `npm run dev:full` — starts Vite with a fresh dependency cache after client changes
- `npm run build` — `tsc -b` type-check + production build → `dist/`
- `npm run preview` — preview production build locally
- `npm run lint` — ESLint
- `npm run test` — Vitest watch mode
- `npm run test:ui` — Vitest UI
- `npm run test:e2e` / `test:e2e:ui` — Playwright

---

## Testing

| Level | Command | What it covers |
|---|---|---|
| Unit | `npm run test` / `npm run test:run` | Components, hooks, utilities (Vitest) |
| E2E | `npm run test:e2e` | Full browser flows (Playwright) |

E2E tests require both the Vite dev server and API running. Coverage: `npm run test:coverage`.

---

## Deployment

Static SPA — no container. Build output deployed to **S3 behind CloudFront**.

```bash
# 1. Build
cd apps/admin && npm run build          # output → apps/admin/dist/

# 2. Deploy via CDK (stack id is "admin")
cd infrastructure/aws && npm run cdk deploy admin
```

- Set `ADMIN_BUILD_PATH` in `infrastructure/aws/.env` if the build output path differs from default.

**CloudFront configuration:**
- Returns `index.html` for unknown paths so client-side routing works for deep links.
- Static assets cached aggressively. CDK creates a CloudFront invalidation on each new deploy.

**Custom domain** (`infrastructure/aws/.env`):
```bash
ADMIN_DOMAIN_ENABLED=true
ADMIN_DOMAIN_NAME=admin.example.com
DOMAIN_HOSTED_ZONE_NAME=example.com
```
CDK provisions an ACM certificate and associates it with the CloudFront distribution.
