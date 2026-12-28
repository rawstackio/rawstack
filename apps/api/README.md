# 🛠️ RawStack API Core

**RawStack API Core** is the open-source backend foundation of the [RawStack](https://rawstack.io) platform — a modular, self-hosted application stack for building modern, scalable software systems.

The RawStack API is designed for **scalability, maintainability, and performance**.  
It follows **REST principles** and embraces concepts from **Domain-Driven Design (DDD)** and **Command Query Responsibility Segregation (CQRS)** to promote clear separation of concerns and well-structured business logic.

Built with [NestJS](https://nestjs.com), [Prisma](https://www.prisma.io/), and [Zod](https://zod.dev/), it provides a production-ready foundation for authentication, domain logic, and modular API design.

---

## 🧩 Architectural Principles

### CQRS (Command Query Responsibility Segregation)

**CQRS** separates **read** and **write** operations into distinct models.  
Instead of using the same data structures and logic for both retrieving and updating data, CQRS allows each side to be optimized independently — improving clarity, scalability, and performance.

In RawStack:

- **Commands** handle **writes** — creating, updating, or deleting data.
- **Queries** handle **reads** — fetching data without side effects.

This separation makes it easier to reason about system behavior, optimize for read-heavy or write-heavy workloads, and prepare for future extensions such as event sourcing.

### Domain-Driven Design (DDD)

**Domain-Driven Design** focuses on modeling software around the **core business domain** rather than technical details.  
It encourages a shared **Ubiquitous Language** between developers and domain experts, ensuring that software reflects real-world business processes and terminology.

Within RawStack, DDD principles guide how modules, aggregates, and services are structured — keeping business logic isolated, expressive, and easy to evolve.

---

## 🚀 Features

- ⚙️ **NestJS + Prisma** architecture — typed, modular, and extensible
- 🔐 **JWT-based authentication** with Argon2 password hashing
- 🧩 **CQRS pattern** for clean domain logic separation
- 🕒 **Day.js** utilities for date handling
- 🗄️ **Redis integration** for caching and pub/sub
- ✅ **Zod-based validation** for reliable schema enforcement
- 🧰 **CLI via Nest Commander** for migrations and admin tasks
- 🧪 **Jest test setup** ready out of the box

---

## 📦 Getting Started

### 1️⃣ Clone the repository

```bash
git clone https://github.com/rawstackiorawstack-api-core.git
cd rawstack-api-core
```

### 2️⃣ Install dependencies
```bash
npm install
```

### 3️⃣ Configure environment

Copy the example environment file and update variables as needed:
```bash
cp .env.example .env
```

Update values for your database, Redis, and JWT secret.

### 4️⃣ Generate Prisma client
```bash
npm run prisma:generate
```

### 5️⃣ Apply migrations
```bash
npm run prisma:migrate
```

### 6️⃣ Start development server
```bash
npm run start:dev
```

The API will be available at:
➡️ http://localhost:3000

### 🧪 Run Tests

Before running tests, ensure test database and Redis are running:
```bash
docker compose up -d db_test redis_test
```

Run different test suites:
```bash
npm run test:unit         # Unit tests
npm run test:integration  # Integration tests
npm run test:e2e          # End-to-end tests
```

## 📄 License

This project is licensed under the [MIT License](./LICENSE).  
It includes open-source dependencies such as [NestJS](https://nestjs.com), [React](https://react.dev), and [Prisma](https://www.prisma.io/).

For more information, visit [rawstack.io](https://rawstack.io).

## Media

Core runs without Media. Authenticated requests to `/v1/media/*` return HTTP 503
until storage is configured. On AWS, [deploy Media separately and configure
Core](../../infrastructure/aws/README.md#media-stack-media). Media provisions an S3 bucket and a public
CloudFront endpoint for processed images, documents, audio, and video.
CloudFront sends image requests through the image processor, even when no
dimensions are specified. Uploading, registering, listing, editing, and deleting
media still require API authentication.

Send your API bearer token to the API routes below. The shared TypeScript client
exposes these operations through `MediaApi`. Set its base URL to your API URL
with the `/v1` prefix, such as `http://localhost:3001/v1`.

1. Send `POST /v1/media/file-access` with
   `{"access":"upload","path":"photo.png","mimeType":"image/png","fileSize":512}`.
   Use the actual size in bytes. Uploads are limited to 10 MiB.
2. PUT the raw file to `item.url` using the headers in `item.headers`. Use a
   browser `File` or `Blob` so the browser supplies the matching content length.
   The PUT URL expires in five minutes.
3. Send `POST /v1/media/media` with the returned `item.path`, a `title`, and
   the same `mimeType` and `fileSize`. The API checks the uploaded object and
   records dimensions for supported images. Build public links with
   `<CDN base>/<asset path>` using each asset's `path`.
4. List your records at `GET /v1/media/media`. Use
   `GET`, `PATCH`, or `DELETE /v1/media/media/{id}` for a single record. To
   download an original as an attachment, request
   `{"access":"download","path":"<asset path>"}` at `POST /v1/media/file-access`.
5. For a processed image, add `"transform":{"width":640,"format":"webp"}` to the
   download request or use `<CDN base>/<asset path>?w=640&format=webp` directly.
   A bare CDN path or `"transform":{}` returns a re-encoded image that fits
   within 4000 × 4000 pixels, preserving aspect ratio without enlarging it.
   Use `w`, `h`, `fit`, `q`, and `format` to set the width, height, fit, quality,
   and output format. Width and height can be up to 4000 pixels.

Deleting media marks the record or selected asset as deleted and removes it from
API results and new download-link requests. The original stays in storage.
Existing public CDN paths continue to serve processed images and other media.

For local or self-hosted storage, set `MEDIA_BUCKET_NAME` and `MEDIA_S3_REGION`
and supply AWS SDK credentials with `s3:GetObject`, `s3:PutObject`,
and `s3:ListBucket` access on that bucket. For S3-compatible
storage, set `MEDIA_S3_ENDPOINT` to an address the API and upload clients can reach.
Set `MEDIA_PUBLIC_URL` to the public CDN base URL to enable image transform
requests. Signed uploads and original downloads work without a configured CDN.
The API starts without a configured storage bucket.

To set a profile avatar, register the uploaded image through
`POST /v1/media/media`, then send `{"mediaId":"<media id>"}` to
`PATCH /v1/user/users/{id}`. The media must be an active image owned by the user.
Both single-user and user-list responses include a dictionary of active avatar
media keyed by media ID. Look up `response.included.media[user.mediaId]` for
asset paths and metadata. Each page includes only its users’
avatar media. When no avatars are present, `included.media` is `{}` and users
without an avatar have `mediaId: null`.
Send `{"mediaId":null}` to clear the avatar.

Set the media base URL before building each client. Use the same CDN base as
`MEDIA_PUBLIC_URL` for `VITE_MEDIA_URL` (admin), `NEXT_PUBLIC_MEDIA_URL` (web),
and `MEDIA_URL` (mobile). Each client builds a 128×128 preview URL from the
first asset's path. An empty base URL disables avatar previews.

Administrators can list registered uploads with `GET /v1/media/media?scope=all`
and remove a file with `DELETE /v1/media/media/{id}?assetId=<file id>`.
List users with a profile photo through `GET /v1/user/users?hasAvatar=true`.
