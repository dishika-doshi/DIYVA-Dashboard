# Deployment

## 1. Configuration (build-time)

Vite inlines `VITE_*` variables when you run `npm run build`; set them in the build
environment or in `.env.production`. Missing required values make the app show a
"not configured" screen instead of calling the wrong server.

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | yes | Backend API, including `/api/v1` |
| `VITE_AUTH_API_BASE_URL` | yes | Backend origin used for authentication |
| `VITE_WIND_API_URL` | yes | Backend origin used for wind and purlin/girt calculations |
| `VITE_SOCKET_URL` | recommended | Socket.IO server for live extraction/calculation updates |
| `VITE_FILE_SERVER_URL` | recommended | Public base URL of uploaded files (keep trailing `/`) |
| `VITE_GOOGLE_CLIENT_ID` | optional | Overrides the built-in Google sign-in client IDs |

The current API origin for authentication, wind, and purlin/girt is
`https://backend-xwaz.onrender.com`.

## 2. Auth service requirements

Sign-in and sign-up use `POST /api/v1/auth/signin` and `POST /api/v1/auth/signup` with an
email and password. The backend must allow the frontend origin and the `Content-Type`
header. The app stores the returned access token in `localStorage` for authenticated requests.
## 3. Hosting

Static hosting of `dist/`. Configure a single-page-app fallback so every path serves
`index.html` (Nginx: `try_files $uri /index.html;`).

## 4. Roles

Screens are available to `employee`, `admin` and `superadmin` users of the platform provider.
`employee` users are read-only in verification (they cannot edit or approve). Other roles see a
"No access" page with a sign-out button.

## 5. Backend endpoints used

The current Render OpenAPI schema exposes these routes:

- Auth: `POST /api/v1/auth/signup`, `POST /api/v1/auth/signin`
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
