# DIY-VA Frontend — Agent Guide

> This file is for AI coding agents. It describes the actual structure, conventions, and runtime behavior of this project. Do not assume standard React/Vite defaults without checking here first.

## Project Overview

This is the **DIY-VA** frontend — a React-based admin/dashboard panel for the diyprefab platform. It provides a centralized interface for managing employees, projects, tasks, deals, departments, contacts, grievances, partnerships, file-processing workflows (QRF / STAAD / BOQ / Proposal), real-time chat, and notifications. The app is role-aware and supports multiple account types: `customer`, `partner`, `employee`, `admin`, and `superadmin`.

Production URL: `https://dashboard.diyprefab.com`  
Backend API base: `https://backend-xwaz.onrender.com/api/v1`  
Socket server: `https://socket.diyprefab.com`

## Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | React 18 (JSX) |
| Build Tool | Vite 6 |
| Router | React Router DOM v7 (`BrowserRouter`) |
| State Management | Recoil + `recoil-nexus` |
| Styling | Tailwind CSS v3 with `tw-` prefix |
| HTTP Client | Native `fetch` (Axios is in `package.json` but not used consistently) |
| Real-time | Socket.IO client |
| Auth | JWT (localStorage) + Google OAuth (`@react-oauth/google`) |
| Notifications | `react-toastify` |
| Icons | `lucide-react`, `@heroicons/react` |
| Charts | `recharts` |
| Animations | `framer-motion` |
| Markdown | `react-markdown` + `rehype-katex` + `remark-gfm` |
| File/Excel/PDF | `xlsx`, `pdfjs-dist`, `mammoth`, `papaparse`, `file-saver` |
| Date utilities | `date-fns` |

## Build, Dev & Deploy Commands

All commands run from the project root:

```bash
# Install dependencies
npm install

# Start the Vite dev server (HMR enabled)
npm run dev

# Production build (outputs to dist/)
npm run build

# Preview the production build locally on port 3000
npm run prod

# Lint the entire codebase with ESLint
npm run lint
```

`npm test` runs the Vitest suites (config: `src/Config/vitest.config.js`).

## Project Structure

```
src/
  App.jsx              # Root router, auth gate, user bootstrap, socket init
  main.jsx             # Entry point: React root, RecoilRoot, BrowserRouter, ToastContainer
  index.css            # Tailwind directives, custom scrollbars, keyframe animations

  Common/              # Shared chrome: Header, Footer, Sidebar
  Components/          # Reusable UI pieces, grouped by domain
    Auth/              # Verification modal
    Chat/              # Chatbot, IntegratedChat
    Dashboard/         # RecentDeals, RecentProjects
    Departments/       # Audits, Icons
    Employee/          # Add/edit modals
    Errors/            # UnauthorizedPage
    FileUploader/      # Popup, Uploader component
    Forms/             # BOQForm, DynamicForm, HumanVerification, QRFForm
    Partnership/       # PartnerToggle
    Shared/            # Loading, Pagination, TagsInput, ViewChanges, flash messages, etc.
    TaskManagement/    # TaskForm, Gantt/List/Grid views, ViewMode
    Uploader/          # BOMForm, BOQForm, CADForm, Modal, ProposalForm, QRF

  Config/
    routeConfig.js     # Single source of truth for routes, roles, permissions, sidebar visibility, sequence

  DB/                  # Static/mock data files (Department, Employee, Project, QRF, chat, city_state, contact, dashboard, processData, tasks)

  hooks/               # Custom hooks + non-hook JSX helpers
    ErrorBoundary.jsx
    OutsideClickHandler.jsx
    useBodyScrollLock.js
    useTaskManagement.js
    useTimer.js

  Layouts/
    AuthLayout.jsx     # Sidebar + Header + Footer + chatbot + flash-message popups for logged-in users
    UnAuthLayout.jsx   # Minimal layout for sign-in/sign-up flows

  Pages/               # Top-level route components, grouped by feature
    Auth/              # Signin, Signup, ForgotPassword, ResetPassword, VerifyEmail, AccountStatusPage
    ChatTranscript/    # Chat, ChatTranscript, ChatTranscriptViewer
    Contacts/          # Contacts, ContactPage, ContactsTimeline, PartnerContact
    Dashboard/         # Dashboard (role-dispatches to AdminDashboardV2 / PartnerDashboardV2 / CustomerDashboard), AdminDashboard, etc.
    Deals/             # Deals, DealDetails, DealDetailsTest, FileUploader
    Departments/       # Departments, DepartmentDetails, DepartmentFunction
    Employees/         # Employees, EmployeeManagement, EmployeeAudits, EmployeePage, OnboardingPage
    Grievance/         # Grievance
    Profile/           # Profile, ChangePasswordModal
    Projects/          # Projects, ProjectDetails/ProjectDetails, DepartmentStepsPage, StepDetailsPage, QRFPage, etc.
    QuestionForn/      # QuestionCard, ResultModal, ScoreDisplay, ScoringForm
    TaskManagement/    # TaskManagement, TaskDetailsPage, AdminTaskView, EmployeeTaskView
    Test/              # AutoLinkText, SocketClient
    Uploader/          # BOQ, FileUploader, FileUploaderTest, QRF

  Services/            # API call functions per domain (native fetch)
    SocketService.js   # Socket.IO init, chat context, notification event handlers
    chatApi.js
    dashboardApi.js
    departmentsApi.js
    grievanceApi.js
    notificationApi.js
    process.js
    projectApi.js

  State/               # Recoil atoms (one file per domain)
    Auth.js            # token + isLogedIn (reads localStorage on init)
    User.js            # userDetails, userRole, userAccount, userPermissions, userType, userId
    Notifications.js
    Socket.js
    PartnershipAtom.js
    chat.js / chatMessages.js / chatbotMessages.js
    contact.js
    departmentAtom.js
    employee.js
    projects.js

  Utils/
    constant.js        # backendUrl, socketUrl, n8n webhooks, google_client_id, FILE_WORKFLOWS, STATUS_CONFIG, PIPELINES, etc.
    permissions.js     # permissionMap, hasPermission, filterRoutesByPermissions, canPerform, canAccessRoute, getAccessibleRoutes
    role.js
    company.js

  Wrapper/
    PermissionWrapper.jsx   # Hides children if user lacks required permission
```

## Key Conventions

### File Naming & Extensions
- All React components use `.jsx` (even if they contain no JSX-specific syntax).
- Hooks and utility files use `.js`.

### Tailwind Prefix
**All** Tailwind utility classes must use the `tw-` prefix (configured in `tailwind.config.js`). Examples from the codebase:
```jsx
<div className="tw-h-screen tw-w-full tw-flex tw-items-center tw-justify-center">
```

### API / Service Pattern
Services are plain async functions that use **native `fetch`** (not Axios), wrapped in `try/catch`, and often call `toast.error(...)` on failure.

Typical shape:
```js
export const someApiCall = async (arg, token) => {
  try {
    const res = await fetch(`${backendUrl}/some-endpoint`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ... }),
    });
    if (!res.ok) { ... }
    const data = await res.json();
    return data;
  } catch (error) {
    console.error("...", error);
    toast.error(error.message || "An unexpected error occurred.");
    throw error;
  }
};
```

### State Management (Recoil)
- Each domain has its own file in `src/State/` exporting one or more `atom()` objects.
- `AuthenticateState` bootstraps from `localStorage.getItem("token")`.
- `recoil-nexus` is used to read/write Recoil state outside React (e.g., inside Socket.IO event handlers in `SocketService.js`).

### Routing & RBAC
- `src/Config/routeConfig.js` is the **single source of truth** for all routes. Each route object includes:
  - `path`, `name`, `element` (component reference)
  - `roles`: array of allowed roles
  - `permissions`: array of required permission codes (empty = no permission check)
  - `showInSidebar`: boolean
  - `sequence`: sidebar ordering
- `App.jsx` filters routes at runtime via `getAccessibleRoutes(userAccountDetails, userRole, userPermissions)`.
- Permission codes follow the pattern `{resource}.{action}` (e.g., `deal.view`, `user.create`, `department.update`, `partner.approve`).
- `superadmin` bypasses all permission checks.
- `PermissionWrapper.jsx` can wrap UI elements to hide them based on permissions.

### Socket.IO & Real-Time
- `SocketService.js` initializes a single Socket.IO connection authenticated with `user_id` + JWT token.
- It registers a large list of notification event names (e.g., `new_deal`, `file_uploaded`, `chat_mention`, `qrf_status_change`).
- `setSocketChatContext(context)` is used to filter incoming chat messages by page/deal/project context.
- Notification sounds are played with a 1-second cooldown.

### Auth Flow
1. Sign up (email) -> `/verify-email` (link, then name and password) -> `/auth/signin`.
2. `/auth/continue` (`OrganizationAccess.jsx`) loads the profile and memberships, then the user creates,
   joins or selects an organization. The Auth Service confirms access before the app opens.
   The signed-out pages share `UnAuthLayout.jsx`; its WebGL wall is `Components/Auth/BlockWall.jsx` (no 3D library).
3. `authApi.js` has one function per Auth Service route; `authSession.js` owns token storage and renewal
   (access tokens last 5 minutes). Wrap authenticated calls in `withAccessToken`.
4. The app is on only when `token` and `tenantId` are both in `localStorage`. `App.jsx` re-checks the
   membership on every load and derives role and permissions from it.
5. Auth calls go through the same-origin `/auth-api` proxy. The dev server runs on port 3000 because the
   service only accepts allow-listed origins. See DEPLOYMENT.md section 2.
6. `Components/Auth/GoogleButton.jsx` is on both forms. `POST /v1/auth/google` doesn't exist on the Auth Service yet, so
   `VITE_GOOGLE_SIGN_IN` is off and a click only says so. See DEPLOYMENT.md section 2.
7. Service workers are unregistered on boot to prevent stale builds and MIME errors.

### Admin Screens
- A separate dashboard under `/admin`, with its own sidebar and layout (`Layouts/AdminLayout.jsx`). Keep its pages
  (`Pages/Admin/`) and links out of the engineering dashboard, and the other way round.
- Routes, sidebar and access live in `Config/adminRoutes.js`. `getAdminRoutes()` is the one place that decides who may
  open it; role-based access for admin, employee, user and client will be added there.
- Opening an organization lands on the engineering dashboard (`/`) for everyone, only until role-based access arrives.
  Then the role decides the landing page; the redirect is in `Pages/Auth/OrganizationAccess.jsx`.
- UI kit: `Components/Admin/AdminUI.jsx` + `Styles/admin.css` (`ad-*` classes on the theme tokens). Data hooks:
  `hooks/useAdminData.js` (`useAsync`, `usePagedList`, `useSort`, `useCan`).
- Look and motion: `Styles/adminPremium.css`, `Components/Admin/Motion.jsx` (rising text, counters, rings, pointer light).
  `DealAnalytics.jsx` holds the pipeline charts (HTML and SVG; no endless animation, which made the page lag).
  `SteelFrame.jsx` is used on `/admin/staad` only. All of it must respect `prefers-reduced-motion`.
- The 3D production line belongs to the user dashboard only: `Components/Dashboard/PrefabLine.jsx` (scene in `prefabScene.js`,
  small WebGL2 renderer in `prefabRenderer.js`). It draws 30 frames a second and pauses while the page scrolls. The admin home opens with figures and a "Waiting for you" list instead.
- Both dashboards share one frame, `Layouts/AuthLayout.jsx` (side panel, top bar, search, bell). `AdminLayout.jsx` only
  passes it an `area` with its own links.
- Every screen starts with the slim `Components/Shared/PageBar.jsx`. Give the page root `fit-page`: heading, search and
  metrics then stay put and only the table (`ad-table-wrap`) or the part wrapped in `fit-scroll` scrolls (`Styles/shell.css`).
- `/admin/staad` follows a run with `hooks/useStaadJob.js`; its rules are in `Utils/staadRules.js`. In the mock, a file
  with "fail" in its name shows a failed run.
- One service per domain on `Services/adminClient.js`, which throws errors carrying `status`.
- Every same-origin `/api/v1` call is answered by the browser mock (`Mock/mockServer.js`, `Mock/adminMock.js`).
- `/admin/leads/:source` (contact-form, blog-query, whatsapp) shares `Components/Admin/LeadParts.jsx` and `Styles/leads.css`.
- `Pages/Engineering/WindCaseDiagram.jsx` draws `wind_load_cases` on the frame, inside the "Satellite evidence" block of the wind
  result only. Reading and geometry are in `Utils/windCases.js`; every list of cases with `surfaces` is picked up.
- `Utils/windPdf.js` follows `WindResultsPage.jsx` section by section and shares `Utils/windResult.js` and the drawing in
  `windCases.js` with it. When a section changes on the page, change it in the PDF too.
- `PROPOSED ENDPOINTS` in `Services/stepsApi.js` (step status, tasks, comments) and `Services/leadsApi.js` (all leads) don't
  exist on the backend yet.

### File-Processing Workflows
The app supports structured file workflows defined in `Utils/constant.js` under `FILE_WORKFLOWS`:
- **QRF** → Quantity Requirements Form
- **STAAD** → Structural Analysis
- **BOQ** → Bill of Quantities
- **PROPOSAL** → Final Proposal
Each workflow defines accepted formats, form fields, workflow steps, and next steps.

## Linting & Code Style

- ESLint uses the new flat config (`eslint.config.js`).
- Plugins: `@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`.
- Key rules:
  - `no-unused-vars`: error, but ignores variables matching `^[A-Z_]` (allows intentional unused capitals/underscore names).
  - `react-refresh/only-export-components`: warn with `allowConstantExport: true`.
- Files in `dist/` are ignored.

## Environment & Configuration

- `backendUrl`, `socketUrl`, `google_client_id`, and `n8n_webhook` URLs are hard-coded in `src/Utils/constant.js` (not imported from `.env`).
- A `.env` file exists for a small number of Vite env variables (e.g., `VITE_PINCODE_API_KEY`, `VITE_REQUIREMENT_GATHERING_ID`), accessed via `import.meta.env.VITE_*`.
- Tailwind content paths: `./index.html`, `./src/**/*.{js,ts,jsx,tsx}`.
- Vite `base` is `"/"`.

## Testing

Vitest covers route access, the local mock backend and the auth session. Run `npm test`. There are no end-to-end tests.

## Security Considerations

- **JWT in localStorage**: The auth token is stored in `localStorage` under the key `token`. This is read on app bootstrap and attached as a `Bearer` header to every API call.
- **RBAC enforced in two places**: route-level filtering in `App.jsx` and UI-level filtering via `PermissionWrapper`.
- **Service workers unregistered**: `main.jsx` explicitly unregisters all service workers to avoid stale code and MIME type issues.
- **Hard-coded secrets/keys**: Some API keys and client IDs are committed directly in `src/Utils/constant.js`.
- **No CSP headers** are configured in the frontend build; security is expected to be handled at the hosting/CDN layer.

## Deployment Notes

- The app is a static SPA. Run `npm run build` to produce the `dist/` folder.
- The production domain is `dashboard.diyprefab.com`.
- `vite.config.js` sets `allowedHosts: ["dashboard.diyprefab.com"]` for dev-server access.
- No Docker, GitHub Actions, or CI configuration files are present in the repo.
