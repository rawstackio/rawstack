# RawStack Infrastructure

The main CDK app deploys Core, Web and Admin. A separate CDK app deploys optional media storage and delivery.

## Structure

- `bin/app.ts` - Entry point for Core, Web and Admin
- `bin/media.ts` - Entry point for Media
- `lib/core-stack.ts` - Core infrastructure (VPC, RDS, Redis, API)
- `lib/media-stack.ts` - S3 storage and public CloudFront delivery for API media
- `lib/web-stack.ts` - Web application infrastructure (Next.js on ECS)
- `lib/admin-stack.ts` - Admin dashboard infrastructure (S3 + CloudFront)

## Shared configuration

Core, Web and Admin share a CDK app with the following benefits.

1. **Easier cross-stack references** - Stacks can directly reference resources from other stacks
2. **Simplified dependency management** - Single `package.json` and `node_modules`
3. **Unified configuration** - Single `cdk.json` and `tsconfig.json`
4. **Better deployment orchestration** - Deploy Core, Web and Admin with a single command
5. **Shared context** - All stacks share the same CDK context

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
```bash
cp .env.dist .env
# Edit .env with your configuration
```

3. Build the project. The main CDK app reads the Admin build when it synthesizes the stacks, even for a Core deployment. With the Admin dependencies installed, run these commands from `infrastructure/aws`.

```bash
npm --prefix ../../apps/admin run build
npm run build
```

## Usage

### Deploy Core, Web and Admin
```bash
npm run cdk -- deploy --all
```

### Deploy a specific stack
```bash
npm run cdk -- deploy core
npm run cdk -- deploy web
npm run cdk -- deploy admin
```

### Synthesize Core, Web and Admin
```bash
npm run cdk synth
```

### Synth a specific stack
```bash
npm run cdk synth core
```

### Destroy Core, Web and Admin
```bash
npm run cdk -- destroy --all
```

## Stack Details

### Core Stack (`core`)
- VPC with public and private subnets
- RDS PostgreSQL database
- ElastiCache Redis cluster
- ECS Fargate cluster with API service
- Application Load Balancer

### Web Stack (`web`)
- ECS Fargate cluster for Next.js app
- Application Load Balancer
- CloudFront distribution
- Can import VPC from core-stack for shared networking

### Media Stack (`media`)

Core deploys independently. Leave `CORE_MEDIA_BUCKET_NAME` and `CORE_MEDIA_PUBLIC_URL` blank to run without Media. Authenticated requests to `/v1/media/*` then return HTTP 503. The main app's `--all` commands exclude Media.

To enable uploads, downloads and profile photos, run these commands from `infrastructure/aws` in the same account and region as Core.

1. Set any optional `MEDIA_UPLOAD_CORS_ORIGINS` or `MEDIA_BUCKET_NAME` overrides in `.env` before creating the bucket.
2. Run `npm run cdk:media -- deploy`. You can preview the template with `npm run cdk:media -- synth`.
3. Copy the stack outputs into `.env`. Use `MediaBucketName` for `CORE_MEDIA_BUCKET_NAME` and `MediaPublicUrl` for `CORE_MEDIA_PUBLIC_URL`.
4. Run `npm run cdk -- deploy core`. Repeat this step if either output changes.
5. Set `VITE_MEDIA_URL` (Admin), `NEXT_PUBLIC_MEDIA_URL` (Web) and `MEDIA_URL` (mobile) to `MediaPublicUrl` before building the clients you use.

**Upgrading from a linked deployment** — Copy the existing Media outputs and deploy Core first to remove its old CloudFormation imports. Then update Media separately.

**Disabling Media** — Clear both `CORE_MEDIA_*` settings and redeploy Core. This leaves the bucket and public URLs in place. To remove the separate stack, run `npm run cdk:media -- destroy` only after checking the retention setting. With deletion protection off, destroying Media deletes the stored files.

#### Storage and delivery

- CloudFront routes image requests directly to the Sharp Lambda at `/<asset path>`. It caches variants by `w`, `h`, `fit`, `q`, and `format`. Without dimensions, the Lambda re-encodes the image to fit within 4000 × 4000 pixels without enlarging it.
- The bucket blocks direct public access. Only PDF, MP3, MPEG, MP4, and WebM paths route to the S3 origin. Owners can download original images using a signed S3 URL from the API.
- When upgrading an existing distribution, invalidate `/*` after the new behaviors deploy to clear any previously cached originals.
- CDK passes the bucket name, region, and public CDN endpoint to the API and scopes its task role to that bucket.
- To synthesize the stack, install dependencies with npm. The resize Lambda bundles Sharp for Linux x64 with glibc.
- Set `MEDIA_UPLOAD_CORS_ORIGINS` to the allowed browser origins for deployments that use direct browser uploads.
- Set the shared `ENABLE_DELETION_PROTECTION=true` to retain and version media objects if the stack is removed.

### Admin Stack (`admin`)
- S3 bucket for static hosting
- CloudFront distribution with OAC
- Automatic deployment from build artifacts

## Development

Watch mode for continuous compilation:
```bash
npm run watch
```
