# Deployment

## 1. Configuration (build-time)

Vite inlines `VITE_*` variables when you run `npm run build`; set them in the build
environment or in `.env.production`. Missing required values make the app show a
"not configured" screen instead of calling the wrong server.

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | yes | Main API, including prefix, e.g. `https://backend.diyprefab.com/api/v1` |
| `VITE_AUTH_API_BASE_URL` | yes | Auth service origin; `/v1` is appended automatically |
| `VITE_SOCKET_URL` | recommended | Socket.IO server for live extraction/calculation updates |
| `VITE_FILE_SERVER_URL` | recommended | Public base URL of uploaded files (keep trailing `/`) |
| `VITE_GOOGLE_CLIENT_ID` | optional | Overrides the built-in Google sign-in client IDs |

Current `.env` points the auth service at `https://17p5cddp-8001.inc1.devtunnels.ms`.
That is a VS Code dev tunnel: it only works while the tunnel is running and signed in.
Before real production use, point `VITE_AUTH_API_BASE_URL` at a permanent hostname and rebuild.

## 2. Auth service requirements

The app signs in through `POST /v1/auth/login` (with `GET /v1/auth/csrf` first) and keeps the
access token in `localStorage`. On any `401` from the main API it calls `POST /v1/auth/refresh`
once and retries; if refresh fails the user is returned to sign-in. For this to work:

- CORS on the auth service must allow the frontend origin **with credentials**
  (`Access-Control-Allow-Origin: <exact origin>`, `Access-Control-Allow-Credentials: true`,
  allow header `X-CSRF-Token`). A wildcard origin will not work.
- The refresh cookie must be sent cross-site: `SameSite=None; Secure` when the frontend and
  auth service are on different registrable domains (a dev tunnel always is).
- The main API must accept the same access token (`Authorization: Bearer …`) and allow the
  frontend origin in its CORS settings, including the `Authorization` header.

## 3. Hosting

Static hosting of `dist/`. Configure a single-page-app fallback so every path serves
`index.html` (Nginx: `try_files $uri /index.html;`).

## 4. Roles

Screens are available to `employee`, `admin` and `superadmin` users of the platform provider.
`employee` users are read-only in verification (they cannot edit or approve). Other roles see a
"No access" page with a sign-out button.

## 5. Backend endpoints used

Generated from the source; confirm methods against your API docs.

Auth service (`/v1`): `auth/csrf`, `auth/login`, `auth/refresh`, `auth/logout`, registration,
password reset, memberships/tenants.

Main API (`VITE_API_BASE_URL`):

**Projects & extraction** — `GET /project/get-projects`, `GET /project/get-projects/:id`,
`GET /project/:id/processed-docs`, `POST /project/process-files/:id`,
`POST /project/update-process-file`, `POST /project/approve-process-file/:id/:id`,
`POST /project/process-file/re-generate-qrf`, `DELETE /project/:id/processed-docs/:id`,
`DELETE /project/:id/processed-docs/error-timeout`, `GET /project/:id/companies`,
`GET /project/:id/partners`

**Wind / purlin / DES** — `POST /boq/calculate-v2`, `GET /boq/calculation/process/:processId`,
`GET /boq/calculation/:runId`, `…/status`, `…/section/:id`, `POST …/terrain-override`,
`DELETE /boq/calculation/:runId`, `POST /boq/calculate-purlin-girt-design`,
`GET /boq/purlin-girt-design/project/:projectId`, `GET|DELETE /boq/purlin-girt-design/:id`,
`POST /boq/purlin-girt-design/:id/override`, `DELETE /boq/process/:id/all`,
`POST /des/calculate`, `GET /des/project/:projectId`, `GET|DELETE /des/calculation/:id`

**STAAD** — `POST /staad/submit`, `GET /staad/status/:id`, `GET /staad/download/:id`,
`POST /staad/cancel/:id`

**Users, departments, stages** — `/users/*`, `/dept/*`, `/stages/*`, `/rbac/get-permissions`

**Messaging (department step chat)** — `/project/send-message`, `/get-message/:id`,
`/get-conversations`, `/project/get-chats-department`, `/project/get-chats-partner`

## 6. Not built yet

Main Frame, Elevations and Seismic Loads screens are intentionally absent (no backend contract
in this repository). The sidebar shows them as "Soon".
