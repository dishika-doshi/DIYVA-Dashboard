# Deployment

## 1. Configuration (build-time)

Vite inlines `VITE_*` variables when you run `npm run build`; set them in the build
environment or in `.env.production`. Missing required values make the app show a
"not configured" screen instead of calling the wrong server.

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | yes | Backend API, including `/api/v1` |
| `VITE_AUTH_API_BASE_URL` | yes | Auth Service origin that `/auth-api` is proxied to |
| `VITE_WIND_API_URL` | yes | Backend origin used for wind calculations only; purlin/girt uses `VITE_API_BASE_URL` |
| `VITE_SOCKET_URL` | recommended | Socket.IO server for live extraction/calculation updates |
| `VITE_FILE_SERVER_URL` | recommended | Public base URL of uploaded files (keep trailing `/`) |
| `VITE_GOOGLE_SIGN_IN` | optional | `true` switches the Google buttons on. Needs the route in section 2 |
| `VITE_GOOGLE_CLIENT_ID` | optional | Overrides the built-in Google sign-in client IDs |

Wind and purlin/girt use `https://backend-xwaz.onrender.com`. Sign-in and organizations use the
Auth Service at `https://148-113-35-251.sslip.io` (API reference: `/docs`).

## 2. Auth service requirements

- The browser calls the Auth Service directly at `VITE_AUTH_API_BASE_URL` (for example,
  `https://148-113-35-251.sslip.io/v1/auth/login`). The service must allow each dashboard origin
  and return credentialed CORS headers. Because the dashboard and this Auth Service are on
  different sites, cookie-based login also requires cross-site cookies (`SameSite=None; Secure`)
  and a browser that permits them. When the Auth Service moves, update `VITE_AUTH_API_BASE_URL`.
- **The dashboard's origin must be in the service's `allowed_origins`.** Otherwise login, refresh and
  logout answer 400 `request_rejected`. On 2026-12-22 `http://localhost:3000` was accepted (the dev
  port), while `http://localhost:5173` and `https://dashboard.diyprefab.com` were not.
- Emails must link to `/verify-email#token=...`, `/reset-password#token=...` and
  `/invitations/accept#token=...` (`?token=` also works).
- The engineering API must accept the Auth Service's access tokens (`/.well-known/jwks.json`).

### Google sign-in (not on the Auth Service yet)

The buttons are built and wait for one route. To switch them on:

1. Auth Service: add `POST /v1/auth/google` with the body `{ "code", "remember_me" }` and the usual `X-CSRF-Token`.
   Exchange the code with Google using the client secret and `redirect_uri=postmessage`. Verify the ID token (`aud`, `iss`,
   `exp`, `email_verified`), then find or create the account and answer exactly like `POST /v1/auth/login`, refresh cookie
   included. Don't attach Google to an existing password account unless its email address is verified.
2. Google Cloud console: add every address the app runs on (`http://localhost:3000`, `https://dashboard.diyprefab.com`) to
   the client's authorised JavaScript origins. The client ID and the secret on the service must belong together.
3. Build with `VITE_GOOGLE_SIGN_IN=true`.

## 3. Hosting

Static hosting of `dist/`. Configure a single-page-app fallback so every path serves
`index.html` (Nginx: `try_files $uri /index.html;`), and proxy `/auth-api/` to the Auth Service.

## 4. Roles

Screens are available to `employee`, `admin` and `superadmin` users of the platform provider.
Organization owners get `superadmin`; employee and provider members get `employee`; partners and
customers keep those roles (`appAccessFor` in `src/Services/organizationAccess.js`).
`employee` users are read-only in verification (they cannot edit or approve). Other roles see a
"No access" page with a sign-out button.

## 5. Backend endpoints used

The current Render OpenAPI schema exposes these routes:

- Auth Service: registrations, login / refresh / logout, password, `/v1/me`, memberships, tenant
  selection, tenants, invitations and roles (see `src/Services/authApi.js`)
- Wind: `POST /api/v1/wind/calculate`, `GET /api/v1/wind/runs`,
  `GET /api/v1/wind/status/:run_id`, `GET /api/v1/wind/results/:run_id`,
  `DELETE /api/v1/wind/runs/:run_id`, `GET /api/v1/wind/terrain-tile`
- Purlin/girt: `POST /api/v1/purlin-girt/calculate`,
  `GET /api/v1/purlin-girt/project/:project_id`, `GET|DELETE /api/v1/purlin-girt/:design_run_id`,
  `POST /api/v1/purlin-girt/:design_run_id/override`,
  `DELETE /api/v1/purlin-girt/project/:project_id`

Project, user, extraction and QRF routes are not present in the current schema. Project and
processed-document data therefore remains on the existing local adapter until those endpoints
are available. The documented API currently returns 404 for those routes.
## 6. Not built yet

Main Frame, Elevations and Seismic Loads screens are intentionally absent (no backend contract
in this repository). The sidebar shows them as "Soon".
