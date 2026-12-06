# meteraiku-web

Web app for **MeteraiKu**, in Vue 3. One app with two faces:

- **Pengguna**: register with OTP, identity verification, transaction PIN, buy stamp credits, upload a PDF, place the
  stamp on the page, stamp with a PIN, download the result and share its verification link.
- **Panel admin** (role `admin`): dashboard, identity review with KTP and selfie photos, user search with
  suspend / activate, all orders and all stampings.

It talks to [meteraiku-api](https://github.com/aulansah/meteraiku-api), the same backend as the Flutter app
[meteraiku-app](https://github.com/aulansah/meteraiku-app). An account works in both.

![CI](https://github.com/aulansah/meteraiku-web/actions/workflows/ci.yml/badge.svg)

| Beranda | Beli e-Meterai | Pembayaran |
| --- | --- | --- |
| ![Beranda](docs/screenshots/beranda.jpg) | ![Beli](docs/screenshots/beli.jpg) | ![Pembayaran](docs/screenshots/pembayaran.jpg) |

| Bubuhkan stempel | Bukti pembubuhan | Verifikasi publik (pindai QR) |
| --- | --- | --- |
| ![Bubuhkan](docs/screenshots/bubuhkan.jpg) | ![Bukti](docs/screenshots/bukti-pembubuhan.jpg) | ![Verifikasi](docs/screenshots/verifikasi-publik.jpg) |

| Admin: dasbor | Admin: tinjau identitas | Admin: pengguna |
| --- | --- | --- |
| ![Dasbor](docs/screenshots/admin-dasbor.jpg) | ![Verifikasi identitas](docs/screenshots/admin-verifikasi.jpg) | ![Pengguna](docs/screenshots/admin-pengguna.jpg) |

| Masuk | Dokumen | Admin: pembubuhan | Ponsel |
| --- | --- | --- | --- |
| ![Masuk](docs/screenshots/masuk.jpg) | ![Dokumen](docs/screenshots/dokumen.jpg) | ![Pembubuhan](docs/screenshots/admin-pembubuhan.jpg) | ![Ponsel](docs/screenshots/beranda-ponsel.jpg) |

The identity photos in the screenshots are generated samples marked *CONTOH*, not real documents.

## Run it

You need Node 20+ and a running meteraiku-api.

```bash
# 1. Backend, in the meteraiku-api folder
docker compose up -d
go run ./cmd/api                     # or: IDENTITY_AUTO_APPROVE=false go run ./cmd/api (admin reviews identities)

# 2. Web, in this folder
npm install
npm run dev                          # http://localhost:5173
```

Sign in as admin with `080000000000` / `admin12345`, or register a user account (the OTP is shown on screen in local
mode).

Vite proxies `/api`, `/v/` (public verification page), `/docs` and `/openapi.yaml` to `http://localhost:8080`, so there
is no CORS setup in development. Point it elsewhere with `API_PROXY_TARGET=http://host:port npm run dev`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run type-check` | Type-check `.ts` and `.vue` files (`vue-tsc`) |
| `npm run build` | Type-check, then build to `dist/` |
| `npm run preview` | Serve `dist/` locally, proxied to the API |
| `npm run test:e2e` | Browser end-to-end test (see below) |

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | API base URL baked into the build |
| `VITE_DEV_TOOLS` | `false` | Show the payment simulator outside `npm run dev` (works only against a `local` API) |
| `API_PROXY_TARGET` | `http://localhost:8080` | Dev and preview proxy target |

## How it is built

| Part | Choice |
| --- | --- |
| Framework | Vue 3.5 (`<script setup>`, TypeScript 5.7), Vite 6 |
| State | Pinia: `auth` (profile, role, next onboarding step) |
| Routing | vue-router 4; `meta.guest`, `meta.step` and `meta.admin` guard pages; admin lands on `/admin` |
| HTTP | Small `fetch` wrapper in `src/api/client.ts` |
| PDF | pdf.js (`pdfjs-dist`) renders the page to a canvas for stamp placement |
| QR | `qrcode` draws the verification QR on the proof page |
| Style | Plain CSS with the MeteraiKu tokens (same names and values as the Figma file and the Flutter theme) |
| Tests | Playwright (Python) against the real API |
| CI | GitHub Actions: type-check and build |

Things worth noting:

- **One token refresh for many requests.** When several requests get 401 at once, they wait on a single
  `/auth/refresh` call and then retry. The API rotates refresh tokens, so refreshing twice would log the user out.
- **Stamping never charges twice.** Orders and stamping send an `Idempotency-Key`. The key is kept when the outcome is
  unknown (timeout, network error), so a retry returns the same result; it is renewed only after a definite answer.
- **Stamp placement matches the server.** The stamp is dragged with pointer events (mouse, touch, pen) or moved with the
  arrow keys, and sent as `x, y, width, height` between 0 and 1 from the top-left — the same geometry and signature-zone
  rule the API validates. The signature zone is drawn on the page and the button is disabled while the stamp overlaps it.
- **The route guard follows the account state.** `unverified` → OTP, `pending_verification` → identity,
  verified without PIN → PIN setup; admins land in `/admin`. The API checks the role again on every admin request.
- **Identity photos stay private.** The admin page fetches them with the bearer token and shows them through
  `URL.createObjectURL`; there is no public URL.
- **Suspension takes effect at once.** After an admin suspends an account, the user's next request returns 401 and the
  app sends them to the login page.
- **User-facing text is formal Indonesian** ("Anda"); code and docs are English.

```
src/
├── api/           client.ts (fetch + single-flight refresh), types.ts
├── stores/        auth
├── router/        routes + guard
├── layouts/       AuthLayout, UserLayout (top bar + mobile bottom nav), AdminLayout (sidebar)
├── views/
│   ├── auth/      Login, Register, Otp, ForgotPassword
│   ├── onboarding/ Identity, PinSetup
│   ├── user/      Home, Purchase, Payment, Documents, DocumentDetail, Stamp, History, Notifications, Profile
│   └── admin/     Dashboard, Verifications, Users, Orders, Stamps
├── components/    StampMark, PinPad, StatusBadge, ListPager, PageHeader, EmptyState, BrandLogo
├── utils/         format (Rupiah, dates, labels), stamp (geometry shared with the API)
└── styles/        base.css (design tokens)
```

Payments are simulated: *Simulasikan pembayaran berhasil* calls the API's local-only simulate endpoint, and no money
moves.

## End-to-end test

`tests/e2e_web.py` drives Chromium through both faces against the real API: register → OTP → identity upload →
**admin approves** → PIN → buy and pay → upload a PDF → drag the stamp (signature zone blocked) → wrong PIN rejected →
stamp → decode the QR on screen and in the downloaded PDF → compare its SHA-256 with the public record → admin sees the
stamp → admin suspends the user → the user's session ends.

```bash
pip install -r tests/requirements.txt && playwright install chromium
IDENTITY_AUTO_APPROVE=false go run ./cmd/api    # in meteraiku-api
npm run dev                                     # in this folder
npm run test:e2e
```

## Git workflow

`master` (releases, tagged) · `qa` (testing) · `dev` (integration) · one `feature/<name>` branch per feature from `dev`,
merged back with `--no-ff` · [Conventional Commits](https://www.conventionalcommits.org/).
