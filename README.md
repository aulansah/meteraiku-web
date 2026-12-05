# MeteraiKu Web

Web client for **MeteraiKu** — a document stamping platform where every stamped PDF carries a
QR code that anyone can scan to verify the stamping record. One Vue app serves two audiences:

- **Users** — register, verify phone (OTP) and identity, set a transaction PIN, buy stamp credits,
  upload a PDF, place the stamp visually on the page, stamp with PIN, download the result.
- **Admins** — dashboard, identity review (approve / reject with reason), user management
  (suspend / reactivate), orders and stamping history.

> The stamp is an original MeteraiKu design. It is **not** an official Indonesian e-Meterai and
> the QR verifies MeteraiKu's own record only.

Part of a three-repo portfolio project:

| Repo | Stack |
| --- | --- |
| [`meteraiku-api`](https://github.com/aulansah/meteraiku-api) | Go 1.22 · chi · pgx · PostgreSQL · Redis · S3/MinIO · OpenAPI/Swagger |
| [`meteraiku-app`](https://github.com/aulansah/meteraiku-app) | Flutter mobile app |
| **`meteraiku-web`** | Vue 3 · TypeScript · Vite · Pinia · Vue Router · pdf.js |

## Screens

| Area | Routes |
| --- | --- |
| Auth | `/masuk`, `/daftar`, `/lupa-kata-sandi`, `/verifikasi-otp` |
| Onboarding | `/verifikasi-identitas`, `/buat-pin` |
| User | `/`, `/beli`, `/pembayaran/:id`, `/dokumen`, `/dokumen/:id`, `/dokumen/:id/bubuhkan`, `/riwayat`, `/notifikasi`, `/akun` |
| Admin | `/admin`, `/admin/verifikasi`, `/admin/pengguna`, `/admin/pesanan`, `/admin/pembubuhan` |

UI copy is formal Indonesian (the product's audience); code, comments on architecture and docs are English.

## Getting started

Requirements: Node.js 20+, and the API running on `http://localhost:8080`
(see `meteraiku-api` → `docker compose up -d` then `go run ./cmd/api`).

```bash
npm install
npm run dev          # http://localhost:5173
```

Vite proxies `/api`, `/v/` (public verification page), `/docs` and `/openapi.yaml` to the API, so
there is no CORS setup in development. Point it elsewhere with `API_PROXY_TARGET=http://host:port npm run dev`.

Local admin account (created by the API in `ENVIRONMENT=local`): `080000000000` / `admin12345`.

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with HMR |
| `npm run type-check` | `vue-tsc` strict type check |
| `npm run build` | Type-check + production build to `dist/` |
| `npm run preview` | Serve `dist/` locally (also proxied to the API) |
| `npm run test:e2e` | Browser end-to-end test (see below) |

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | API base URL baked into the build |
| `VITE_DEV_TOOLS` | `false` | Show the payment simulator outside `npm run dev` (only works against a `local` API) |
| `API_PROXY_TARGET` | `http://localhost:8080` | Dev/preview proxy target |

## Architecture

```
src/
├── api/          client.ts (fetch wrapper, envelope, token refresh), types.ts
├── stores/       auth.ts (Pinia: profile, role, next onboarding step)
├── router/       routes + guard (guest / onboarding step / admin)
├── layouts/      AuthLayout, UserLayout, AdminLayout
├── views/        auth/, onboarding/, user/, admin/
├── components/   StampMark, PinPad, StatusBadge, ListPager, ...
├── utils/        format.ts (Rupiah, dates, status labels), stamp.ts (geometry shared with the API)
└── styles/       base.css (design tokens shared with Figma and the Flutter app)
```

Key decisions:

- **Single API client.** Unwraps `{ data }`, maps `{ error }` to `ApiError`. On `401` it exchanges the
  refresh token once and retries. Refresh tokens rotate server-side, so concurrent 401s share one
  in-flight refresh (single-flight) instead of racing and logging the user out.
- **Idempotency keys per intent.** Orders and stamping send `Idempotency-Key`. The key is kept when the
  outcome is unknown (timeout / network) so a retry can never charge twice, and renewed after a definite
  answer.
- **Route guard mirrors account state.** `unverified → OTP`, `pending/rejected → identity`,
  `verified without PIN → PIN setup`, admins land in `/admin`. The role is re-read from `/me`; the API
  enforces it again on every admin request.
- **Stamp placement in normalized coordinates.** pdf.js renders the page; the stamp is dragged with
  pointer events (or arrow keys) and sent as `x, y, width, height ∈ [0, 1]`, top-left origin — the same
  geometry and signature-zone rule the API validates.
- **Admin images via authenticated blobs.** Identity photos are fetched with the bearer token and shown
  through `URL.createObjectURL`, never as public URLs.

## End-to-end test

`tests/e2e_web.py` drives Chromium through the full flow against the real API: register → OTP →
identity upload → **admin approves** → PIN → buy + simulated payment → upload PDF → drag stamp (signature
zone blocked) → wrong PIN rejected → stamp → decode the QR on screen and in the downloaded PDF → compare
SHA-256 with the public verification record → admin sees the stamp → admin suspends the user → the user's
session ends immediately.

```bash
pip install -r tests/requirements.txt && playwright install chromium
# API with manual identity review:
IDENTITY_AUTO_APPROVE=false go run ./cmd/api      # in meteraiku-api
npm run dev                                       # in this repo
npm run test:e2e
```

## CI

GitHub Actions runs `npm ci`, `npm run type-check` and `npm run build` on every push and pull request
to `master`, `qa` and `dev`.

## Git workflow

`master` (releases, tagged) · `qa` (testing) · `dev` (integration) · one `feature/<name>` branch per feature from `dev`,
merged back with `--no-ff` · [Conventional Commits](https://www.conventionalcommits.org/).
