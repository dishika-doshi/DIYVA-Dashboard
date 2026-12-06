# Patent Disclosure Document — DIY-VA Frontend System

## DIYPREFAB ADMIN/DASHBOARD PANEL — FRONTEND PLATFORM

> **Document Classification:** Patent Ready — Technical Disclosure  
> **Product Line:** DIY-VA (Do-It-Yourself Virtual Assistant) Platform  
> **Layer:** Frontend Client Application  
> **Date:** 2026-05-26  
> **Authors:** System Architecture & Engineering Team  

---

## Table of Contents

1. [Abstract](#1-abstract)
2. [Field of Invention](#2-field-of-invention)
3. [Background & Prior Art](#3-background--prior-art)
4. [Summary of Invention (USP Matrix)](#4-summary-of-invention-usp-matrix)
5. [System Architecture](#5-system-architecture)
6. [Component Architecture](#6-component-architecture)
7. [Data Flow & State Management](#7-data-flow--state-management)
8. [Novel Subsystems (Detailed)](#8-novel-subsystems-detailed)
   - 8.1 Unified Route-Permission-Sidebar Configuration System
   - 8.2 Tri-Dimensional RBAC Engine
   - 8.3 Context-Aware Real-Time Communication Bridge
   - 8.4 Declarative File Processing Workflow Engine
   - 8.5 AI-Human-in-the-Loop Verification with Structured Diff Tracking
   - 8.6 Engineering Document Version Precedence System
   - 8.7 Multi-Stage Structural Calculation Pipeline UI
   - 8.8 Client-Side Styled Engineering Excel Export Engine
   - 8.9 LaTeX-Normalizing AI Chatbot Renderer
   - 8.10 Tri-Modal Task Management with Immutable History
9. [Wireframe Specifications](#9-wireframe-specifications)
10. [Mermaid Architectural Diagrams](#10-mermaid-architectural-diagrams)
11. [Draft Patent Claims](#11-draft-patent-claims)
12. [Technical Specifications](#12-technical-specifications)
13. [Appendix: File Index](#13-appendix-file-index)

---

## 1. Abstract

The disclosed invention is a **domain-specific frontend operating system for prefabricated construction project management** that unifies document workflow orchestration, real-time multi-party collaboration, structural engineering calculations, and granular role-based access control into a single-page application. The system introduces a declarative workflow configuration engine that parameterizes AI-human document processing pipelines (Quantity Requirements Form → STAAD Analysis → Bill of Quantities → Proposal), a tri-dimensional permission model that simultaneously evaluates user role, account type, and resource-level permissions, a context-aware socket filtering layer that prevents cross-contamination of real-time messages across projects without socket reconnection, and an engineering calculation visualization pipeline that bridges AI-extracted document data with IS 875-compliant wind load analysis and STAAD Pro file generation. The frontend architecture eliminates the traditional divergence between route definitions, sidebar navigation, and access control by employing a single-source-of-truth configuration object that drives all three systems.

---

## 2. Field of Invention

The present invention relates to:
- **Human-computer interaction** in enterprise web applications
- **Role-based access control (RBAC)** in multi-tenant frontend systems
- **Real-time collaborative document processing** with AI-human verification loops
- **Domain-specific engineering workflow orchestration** in construction technology (ConTech)
- **Client-side data transformation and export** for structured engineering documents
- **Multi-modal project management interfaces** with immutable audit trails

---

## 3. Background & Prior Art

Existing construction management platforms and generic project management tools (e.g., Procore, Autodesk Construction Cloud, Monday.com, Asana) suffer from several limitations that this invention overcomes:

| Limitation in Prior Art | DIY-VA Frontend Innovation |
|------------------------|---------------------------|
| Routing, sidebar, and permissions are maintained in separate files, causing drift | **Single-source-of-truth route config** drives all three systems |
| RBAC typically uses only role (admin/user) or only permissions | **Tri-dimensional RBAC** (role × account_type × permission_code) |
| Real-time chat requires page-specific socket connections or server-side room management | **Client-side chat context filtering** without reconnection |
| File upload is generic; workflow logic is hardcoded per document type | **Declarative FILE_WORKFLOWS** configuration with typed schemas and step graphs |
| AI extraction review shows raw JSON diffs | **Structured diff parsing** with human-readable engineering path resolution |
| Engineering calculations happen in isolated desktop software | **End-to-end pipeline** from document upload through wind load analysis to STAAD export |
| Task management offers single view (list or board) | **Tri-modal synchronized views** (Grid/List/Gantt) with immutable history |
| Excel export is unstyled CSV or basic table | **Template-matching styled Excel** with section headers, sub-headers, and recursive nested data flattening |
| AI chatbots cannot render engineering math notation | **LaTeX normalization pipeline** converting multiple delimiter styles to KaTeX-renderable math |

---

## 4. Summary of Invention (USP Matrix)

### USP-1: Unified Configuration-Driven Router-Sidebar-Permission System
A single declarative route configuration array encodes path, component, allowed roles, required permissions, sidebar visibility, and display sequence. This configuration is consumed by both the React Router and the sidebar navigation generator, and is filtered at runtime by a permission engine that produces the exact set of accessible routes and visible menu items. This eliminates the common software engineering problem where routes exist but sidebar links are missing, or sidebar links appear for routes the user cannot access.

### USP-2: Tri-Dimensional Access Control Matrix
The permission system evaluates access across three independent dimensions simultaneously:
- **Role dimension:** `superadmin` | `admin` | `employee` | `partner` | `customer`
- **Account-type dimension:** `platform_provider` | `partner` | `customer`
- **Permission-code dimension:** Resource-action pairs (e.g., `deal.view`, `department.create`)

Special account-type overrides exist (e.g., partners always see Deals regardless of permission codes), while `superadmin` bypasses all checks. UI elements are gated independently from routes via a `<PermissionWrapper>` component.

### USP-3: Mutable Chat Context Socket Filter
Instead of maintaining multiple socket rooms or reconnecting on navigation, the system stores a mutable `chatContext` object (`{page, projectId, departmentId}`) outside React's state tree. Incoming socket messages are filtered against this context in real time:
- Self-message exclusion
- Project ID mismatch rejection
- Page-type logic (deal_chat vs. project_chat with department scoping)

This enables seamless navigation between projects without socket teardown/reconnection overhead.

### USP-4: Declarative Domain Workflow Configuration Engine
File processing workflows are not hardcoded in components. Instead, a `FILE_WORKFLOWS` configuration object declares:
- Workflow name, display name, color, icon
- Accepted file formats per workflow
- Typed form fields with validation rules
- Ordered workflow steps
- Directed graph of next-step transitions (QRF → STAAD → BOQ → PROPOSAL)

The UI renders forms, uploaders, step indicators, and action buttons entirely from this configuration, enabling new workflow types to be added without component changes.

### USP-5: AI-Human-in-the-Loop Verification with Engineering Diff Semantics
When AI-extracted engineering data is edited by a human reviewer, the system:
1. Computes a structural diff between `originalData` and `editedData`
2. Parses nested engineering paths (e.g., `sections.BuildingParameters[3].details`) using regex pattern matching
3. Resolves paths to human-readable labels (`Building Parameters / Item 4 / Details`)
4. Requires a minimum 10-character justification note per change
5. Submits both the corrected data (`process_json`) and the audit trail (`comment_json`) to the backend

This creates an auditable, explainable correction loop for safety-critical engineering documents.

### USP-6: Document Version Precedence Rules
In version history lists, the frontend enforces business-rule precedence directly in the data normalization layer:
- **BOQ documents always win** — if any version in a process's version list is a BOQ, it is displayed as the primary/latest version regardless of numerical version ordering
- This ensures that commercially critical Bill of Quantities documents are always surfaced first

### USP-7: Multi-Stage Engineering Calculation Pipeline UI
From an approved BOQ, users trigger a backend calculation pipeline. The frontend orchestrates:
1. **Polling loop** (3-second intervals) with automatic lifecycle cleanup
2. **Socket.IO progress updates** per section (wind_calculation, girts_purlins, canopy, mezzanine, etc.)
3. **IS 875 Part 3 visualization** with terrain category confidence badges
4. **STAAD Pro file export** (3D/2D JSON load files)

The UI displays real-time section status badges, progress percentages, and engineering factor cards.

### USP-8: Template-Matching Client-Side Excel Export
Using `xlsx-js-style`, the frontend generates styled Excel workbooks that match engineering document templates:
- Red section headers with white bold text
- Pink sub-section headers
- Gray table headers with borders
- Auto-merge for section titles
- Recursive flattening of categorized nested JSON data
- 21 predefined engineering category labels

### USP-9: LaTeX Normalization Pipeline for Engineering Chat
An AI chatbot component includes a `normalizeLatex()` function that:
- Converts escaped LaTeX delimiters (`\\[`, `\\]`, `\\(`, `\\)` and `\[`, `\]`, `\(`, `\)`) to `$$` and `$`
- Uses heuristic regex to detect bracket-notation equations containing math symbols (`\`, `_`, `^`, `=`, `\frac`)
- Wraps detected equations in display-math blocks
- Renders via `react-markdown` + `remark-math` + `rehype-katex`

This enables engineering mathematical notation in AI chat responses without requiring the backend to standardize LaTeX output.

### USP-10: Tri-Modal Task Management with Immutable History
Task management supports three synchronized views fed by a single `useTaskManagement` hook:
- **Grid View:** Card-based with status steppers, priority chips, assignee avatars
- **List View:** Table with inline status action buttons
- **Gantt View:** Interactive timeline with drag-and-drop date editing, progress bar dragging, task hierarchy expand/collapse, and Day/Week/Month/Year view switching

Every status change appends an immutable history entry (`{date, action, user}`) to the task object, which is persisted to `localStorage`.

---

## 5. System Architecture

### 5.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         USER BROWSER / CLIENT                                │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    DIY-VA FRONTEND (React + Vite)                   │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────────┐ │   │
│  │  │   Auth      │  │   State     │  │   UI Components             │ │   │
│  │  │   Layer     │◄─┤   Management├─►│   (Pages + Components)      │ │   │
│  │  │             │  │   (Recoil)  │  │                             │ │   │
│  │  └──────┬──────┘  └──────┬──────┘  └─────────────────────────────┘ │   │
│  │         │                │                                         │   │
│  │  ┌──────▼────────────────▼─────────────────────────────────────┐   │   │
│  │  │              ROUTE CONFIG + PERMISSION ENGINE               │   │   │
│  │  │         (Single source of truth for routing/RBAC)           │   │   │
│  │  └────────────────────────┬────────────────────────────────────┘   │   │
│  │                           │                                         │   │
│  │  ┌────────────────────────▼────────────────────────────────────┐   │   │
│  │  │              REAL-TIME LAYER (Socket.IO Client)             │   │   │
│  │  │    • Context-aware chat filtering                          │   │   │
│  │  │    • Unified notification registry                         │   │   │
│  │  │    • URL-matched auto-reload triggers                      │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                              HTTPS / WSS                                   │
│                                    │                                        │
└────────────────────────────────────┼────────────────────────────────────────┘
                                     │
                     ┌───────────────┼───────────────┐
                     ▼               ▼               ▼
              ┌────────────┐  ┌────────────┐  ┌────────────┐
              │  Backend   │  │  Socket    │  │   n8n      │
              │  API       │  │  Server    │  │  Webhooks  │
              │ (REST)     │  │ (Socket.IO)│  │ (AI/Chat)  │
              └────────────┘  └────────────┘  └────────────┘
```

### 5.2 Bootstrap Sequence

```
┌─────────────┐    ┌─────────────────┐    ┌──────────────────┐
│  Browser    │───►│  main.jsx       │───►│  Unregister SW   │
│   Load      │    │  (Entry Point)  │    │  (Anti-stale)    │
└─────────────┘    └─────────────────┘    └──────────────────┘
                            │
                            ▼
                   ┌─────────────────┐
                   │  RecoilRoot     │
                   │  GoogleOAuth    │
                   │  BrowserRouter  │
                   │  ToastContainer │
                   └────────┬────────┘
                            │
                            ▼
                   ┌─────────────────┐
                   │    App.jsx      │
                   │  ┌───────────┐  │
                   │  │ Check JWT │  │
                   │  │ in local  │  │
                   │  │ Storage   │  │
                   │  └─────┬─────┘  │
                   │        │        │
                   │  ┌─────▼─────┐  │
                   │  │ Fetch User│  │
                   │  │ Details   │  │
                   │  └─────┬─────┘  │
                   │        │        │
                   │  ┌─────▼─────┐  │
                   │  │ Derive    │  │
                   │  │ Role/Acct │  │
                   │  │ /Perms    │  │
                   │  └─────┬─────┘  │
                   │        │        │
                   │  ┌─────▼─────┐  │
                   │  │ Init      │  │
                   │  │ Socket.IO │  │
                   │  └─────┬─────┘  │
                   │        │        │
                   │  ┌─────▼─────┐  │
                   │  │ Filter    │  │
                   │  │ Routes    │  │
                   │  │ (RBAC)    │  │
                   │  └───────────┘  │
                   └─────────────────┘
```

---

## 6. Component Architecture

### 6.1 Top-Level Component Hierarchy

```
App.jsx (Root Router + Auth Gate)
├── UnAuthLayout.jsx
│   ├── Signin.jsx
│   ├── Signup.jsx
│   ├── ForgotPassword.jsx
│   └── ...
└── AuthLayout.jsx (Sidebar + Header + Footer + Chatbot)
    ├── Dashboard (Role Dispatch)
    │   ├── AdminDashboardV2
    │   ├── PartnerDashboardV2
    │   ├── CustomerDashboard
    │   └── EmployeeDashboard
    ├── Deals
    │   └── DealDetails
    ├── Projects
    │   ├── ProjectDetails
    │   │   ├── ProcessFiles (AI Workflow Engine)
    │   │   ├── ProcessHistoryModal
    │   │   ├── EditProcessModal
    │   │   └── WindLoadPage (Calculation Pipeline)
    │   └── QRFPage
    ├── TaskManagement
    │   ├── TaskListView / TaskGridView / TaskGanttView
    │   └── TaskDetailsPage
    ├── Departments / DepartmentDetails
    ├── Employees / EmployeeManagement
    ├── Contacts
    ├── FileUploader (Workflow Entry)
    ├── ChatTranscript
    ├── Profile
    └── ... (other domain pages)
```

### 6.2 Permission Wrapper Pattern

```
Page Component
└── PermissionWrapper (keyName="deal.view")
    ├── VisibleActionButton (create)
    │   └── PermissionWrapper (keyName="deal.create")
    ├── DataTable
    └── DeleteAction
        └── PermissionWrapper (keyName="deal.delete")
```

---

## 7. Data Flow & State Management

### 7.1 Recoil Atom Domain Map

| Domain | Atoms | Persistence |
|--------|-------|-------------|
| Auth | `AuthenticateState` (token, isLogedIn) | localStorage bootstrap |
| User | `userDetailsState`, `userRoleState`, `userAccountState`, `userPermissionsState`, `userTypeState`, `userIdState` | API-derived |
| Socket | `socketState` | In-memory (dangerouslyAllowMutability) |
| Notifications | `notificationsState`, `unreadNotificationsCountState` | In-memory |
| Chat | `chatMessagesState`, `chatbotMessagesState` | In-memory |
| Projects | `projectsState` | In-memory |
| Process | `processListLoadingState` | In-memory |

### 7.2 Bidirectional Real-Time State Bridge

```
┌─────────────────┐         ┌─────────────────┐
│  React Component│◄────────┤  Recoil Atom    │
│  (UI Render)    │  subscribe│  (Reactive)    │
└─────────────────┘         └────────┬────────┘
                                     │
                              ┌──────▼──────┐
                              │ recoil-nexus│
                              │ (imperative │
                              │  read/write)│
                              └──────┬──────┘
                                     │
                            ┌────────▼────────┐
                            │ Socket.IO Event │
                            │   Handlers      │
                            │ (outside React) │
                            └─────────────────┘
```

This is a critical architectural innovation: socket event handlers run outside React's render cycle but can read and write Recoil state directly via `recoil-nexus`, enabling real-time updates without prop drilling or context providers.

---

## 8. Novel Subsystems (Detailed)

### 8.1 Unified Route-Permission-Sidebar Configuration System

**File:** `src/Config/routeConfig.js`

Each route is a single object:

```javascript
{
  path: "/projects/:projectId",
  name: "Project Details",
  element: ProjectDetailsPage,
  icon: null,
  roles: ["partner", "employee", "admin", "superadmin"],
  permissions: ["stage.view"],
  showInSidebar: false,
  sequence: 4,
}
```

**Innovation:** The same array drives:
1. `React Router` route generation in `App.jsx`
2. Sidebar menu item generation via `getAccessibleRoutes()`
3. Permission filtering via `filterRoutesByPermissions()`
4. Sequence ordering for sidebar display

**Effect:** Adding a new feature requires editing exactly one file. There is zero possibility of route/sidebar/permission drift.

---

### 8.2 Tri-Dimensional RBAC Engine

**Files:** `src/Utils/permissions.js`, `src/Wrapper/PermissionWrapper.jsx`

The `getAccessibleRoutes()` function implements a cascading decision tree:

```
1. Role check → reject if role not in route.roles
2. Superadmin bypass → allow all
3. Account-type special cases:
   - customer + (Deals page OR admin role) → allow
   - partner + (Deals page OR admin role) → allow
4. Empty permissions → allow (role-only routes)
5. Permission intersection → allow if any required permission exists in userPermissions
```

The `canPerform()` function adds explicit deny/allow logging for debugging access control decisions.

**Innovation:** Most RBAC systems use role OR permission. This system uses role AND (account_type OR permission), with special-case overrides for business partner visibility rules.

---

### 8.3 Context-Aware Real-Time Communication Bridge

**File:** `src/Services/SocketService.js`

A mutable module-level object filters incoming messages:

```javascript
let chatContext = { page: null, projectId: null, departmentId: null };

// Called on every page navigation
export const setSocketChatContext = (context) => { chatContext = context; };

// Socket handler filters by context
socket.on("chat_message", ({ message: data }) => {
  if (data.project_id !== chatContext.projectId) return;
  if (chatContext.page === "deal_chat" && !data.is_partner_message) return;
  if (chatContext.page === "project_chat") {
    if (!data.is_partner_message && data.sender_dept_id !== chatContext.departmentId) return;
  }
  setRecoil(chatMessagesState, [...messages, data]);
});
```

**Innovation:** Instead of socket room subscription management (which requires server cooperation and reconnection on navigation), the client maintains a lightweight mutable filter. Navigation updates the filter atomically without socket teardown.

---

### 8.4 Declarative File Processing Workflow Engine

**File:** `src/Utils/constant.js` (lines 314-430)

The `FILE_WORKFLOWS` object is a domain-specific language for construction document processing:

```javascript
FILE_WORKFLOWS = {
  QRF: {
    name: "QRF",
    displayName: "Quantity Requirements Form",
    color: "blue", icon: "📋",
    acceptedFormats: [".pdf", ".doc", ".docx", ".xls", ".xlsx"],
    fields: [
      { name: "Height (m)", value: "", required: true, type: "number" },
      { name: "Load Requirements", value: "", required: true },
      // ... typed schema
    ],
    workflow: ["Upload QRF", "Extract Data", "Human Verify", "Show Changes", "Pre-STAAD Output"],
    nextSteps: ["STAAD", "BOQ"],
  },
  // ... STAAD, BOQ, PROPOSAL
}
```

**Innovation:** The UI dynamically renders:
- Upload dropzones with format validation from `acceptedFormats`
- Form fields with type validation from `fields`
- Step indicators from `workflow`
- Next-action buttons from `nextSteps`

New workflow types (e.g., "Structural Drawing Review") can be added by extending this object without creating new React components.

---

### 8.5 AI-Human-in-the-Loop Verification with Structured Diff Tracking

**Files:** `src/Components/Forms/HumanVerification.jsx`, `src/Components/projects/ProcessFiles.jsx`

When AI-extracted data is edited, the system computes changes and presents them with engineering semantics:

**Path Parsing Regex:**
```javascript
const sectionMatch = path.match(/^sections\.(.+)\[(\d+)\]\.(.+)$/);
// Matches: sections.BuildingParameters[3].details
// Produces: Building Parameters / Item 4 / Details
```

**Validation Rule:** Every change requires a note of minimum 10 characters. The Confirm button is disabled until all changes have notes.

**Submission Payload:**
```javascript
{
  process_json: { /* corrected data */ },
  comment_json: { /* audit trail of changes with notes */ }
}
```

**Innovation:** The diff system understands nested engineering document schemas (sections containing arrays of items with description fields) and resolves technical JSON paths into human-readable construction terminology. This is not a generic JSON diff tool — it is domain-aware for prefabricated building specifications.

---

### 8.6 Document Version Precedence System

**File:** `src/Components/projects/ProcessFiles.jsx` (lines 440-483)

Version normalization enforces business priority:

```javascript
for (const v of versions) {
  if (v.process_type === "boq") { boq = v; break; }  // BOQ always wins
  if (!latest || v.version > latest.version) { latest = v; }
}
```

**Innovation:** In construction project management, the Bill of Quantities is the financially binding document. The frontend enforces this business reality at the data layer, ensuring users never accidentally review an outdated QRF when a newer BOQ exists.

---

### 8.7 Multi-Stage Engineering Calculation Pipeline UI

**File:** `src/Pages/Projects/WindLoadPage.jsx`

This page orchestrates a long-running backend calculation with dual progress tracking:

**Polling Strategy:**
```javascript
pollRef.current = setInterval(async () => {
  const data = await fetchRunStatus();
  if (["completed", "failed", "partial"].includes(data.status)) {
    clearInterval(pollRef.current);
  }
}, 3000);
```

**Socket Progress Integration:**
```javascript
socket.on("notification", (payload) => {
  if (payload?.type !== "boq_calculation_progress") return;
  if (payload.meta.run_id !== runId) return;
  setSections(prev => ({
    ...prev,
    [payload.meta.section]: {
      status: payload.meta.status,
      progress_percent: payload.meta.progress_percent,
    }
  }));
});
```

**Sections Tracked:**
- `wind_calculation` — IS 875 Part 3 wind load factors
- `girts_purlins` — Secondary structural member design
- `canopy` — Canopy structural analysis
- `mezzanine` — Mezzanine floor design
- `accessories` — Building accessories
- `design_loads` — Load combination calculations
- `part_b_synthesis` — Cold form structures
- `part_c_synthesis` — Civil & sheeting synthesis

**Innovation:** The frontend coordinates two independent progress mechanisms (HTTP polling for status + Socket.IO push for per-section progress) into a unified engineering dashboard. Users see exactly which structural calculation stage is running, complete, or failed.

---

### 8.8 Template-Matching Client-Side Excel Export Engine

**File:** `src/Components/projects/ProcessFiles.jsx` (lines 31-255)

The `XL_STYLES` object defines an engineering document aesthetic:

| Style Key | Visual Properties |
|-----------|------------------|
| `sectionHeader` | Red background (`#C00000`), white bold 12pt, center-aligned, thin borders |
| `subHeader` | Pink background (`#FEDEE0`), black bold 11pt, center-aligned |
| `tableHeader` | Gray background (`#F3F4F6`), dark gray bold 10pt, wrapped text, medium top/bottom borders |
| `labelCell` | Bold black 10pt, thin borders |
| `cell` | Regular black 10pt, wrapped text, thin borders |

**Data Flattening:** The export engine recursively traverses categorized JSON (21 predefined category labels) and produces a flattened worksheet with automatic table generation for object arrays.

**Innovation:** Engineering firms typically require Excel outputs that match their corporate templates. This system generates template-compliant Excel files entirely client-side, eliminating server round-trips for document export.

---

### 8.9 LaTeX Normalization Pipeline for Engineering Chat

**File:** `src/Components/Chat/Chatbot.jsx` (lines 27-49)

The `normalizeLatex()` function handles multiple backend LaTeX output styles:

```javascript
const normalizeLatex = (text = "") => {
  return text
    .replace(/\\\\\[/g, "$$")   // escaped display math
    .replace(/\\\\\]/g, "$$")
    .replace(/\\\[/g, "$$")     // display math
    .replace(/\\\]/g, "$$")
    .replace(/\\\(/g, "$")      // inline math
    .replace(/\\\)/g, "$")
    .replace(/\[\s*([^\]]+?)\s*\]/g, (match, eq) => {
      if (eq.includes("\\") || eq.includes("_") || eq.includes("^") || eq.includes("=")) {
        return `\n$$\n${eq}\n$$\n`;  // heuristic equation detection
      }
      return match;
    });
};
```

**Innovation:** AI language models output LaTeX in inconsistent delimiter styles. This frontend normalization pipeline makes the system backend-agnostic regarding LaTeX formatting, ensuring correct math rendering regardless of which AI model or prompt version generated the response.

---

### 8.10 Tri-Modal Task Management with Immutable History

**Files:** `src/hooks/useTaskManagement.js`, `src/Components/TaskManagement/`

A single hook persists tasks to `localStorage` and maintains immutable action history:

```javascript
const updateTaskStatus = (taskId, newStatus, currentUser) => {
  setTasks(tasks.map((task) => {
    if (task.id === taskId) {
      const action = newStatus === "completed" ? "Marked as completed"
                   : newStatus === "in-progress" ? "Started working on task"
                   : "Task status updated";
      return {
        ...task,
        status: newStatus,
        history: [
          ...task.history,
          { date: new Date().toISOString().split("T")[0], action, user: currentUser.id }
        ],
      };
    }
    return task;
  }));
};
```

**Gantt View Features:**
- Drag-and-drop date editing with parent-child cascading
- Progress bar dragging with percentage updates
- View mode switching: Day / Week / Month / Year
- Task hierarchy expand/collapse
- Validation: start date must precede end date

**Innovation:** Three visually distinct views (card grid, data table, interactive timeline) are synchronized through a single state hook with localStorage persistence and immutable audit history. This is uncommon in project management tools, which typically separate Gantt into a separate product or module.

---

## 9. Wireframe Specifications

### 9.1 Auth Layout (Primary Workspace)

```
+----------------------------------------------------------+
|  LOGO        Search...                    🔔  👤  Menu  |  <- Header
+----------------------------------------------------------+
|        |                                                 |
|  DASH  |                                                 |
|  DEALS |          MAIN CONTENT AREA                      |
|  PROJ  |          (Routes render here)                   |
|  TASKS |                                                 |
|  DEPTS |                                                 |
|  EMPL  |                                                 |
|  CHAT  |                                                 |
|  PROF  |                                                 |
|        |                                                 |
+----------------------------------------------------------+
|  Footer / Status Bar                                     |
+----------------------------------------------------------+
|  [💬] Chatbot (floating, collapsible)                    |
+----------------------------------------------------------+
```

**Key Behaviors:**
- Sidebar items are dynamically generated from `routeConfig` filtered by `getAccessibleRoutes()`
- Items are sorted by `sequence` property
- Hidden items (`showInSidebar: false`) do not appear but remain accessible via direct URL
- Chatbot is globally available in AuthLayout

---

### 9.2 Project Details — Process Files View

```
+----------------------------------------------------------+
|  ← Back to Projects    Project: Acme Warehouse           |
+----------------------------------------------------------+
|  Tabs: [Overview] [Process Files] [Team] [Chat]          |
+----------------------------------------------------------+
|  +------------------+  +------------------------------+  |
|  | Upload QRF       |  | Process History              |  |
|  | [Drop Zone]      |  | • BOQ v3 (PRIMARY)           |  |
|  | .pdf .xlsx       |  | • QRF v2                     |  |
|  |                  |  | • STAAD v1                   |  |
|  +------------------+  +------------------------------+  |
|                                                        |
|  +----------------------------------------------------+ |
|  | Current Document: BOQ v3                           | |
|  | Status: ✅ Confirmed                               | |
|  |                                                    | |
|  | [View Details] [Edit] [Export Excel] [Wind Load ▼] | |
|  |                                                    | |
|  | Sections:                                          | |
|  | ┌─────────────┐ ┌─────────────┐ ┌─────────────┐   | |
|  │ Header Meta  │ │ Dimensions  │ │ Structural  │   | |
|  │ [View]       │ │ [View]      │ │ [View]      │   | |
|  └─────────────┘ └─────────────┘ └─────────────┘   | |
|  +----------------------------------------------------+ |
+----------------------------------------------------------+
```

**Key Behaviors:**
- BOQ version is always shown as PRIMARY due to precedence rules
- Wind Load action is only available for confirmed BOQ documents
- Export Excel generates styled workbook matching engineering templates
- View Details opens `EditProcessModal` with read-only or edit mode

---

### 9.3 Human Verification Modal

```
+----------------------------------------------------------+
|  Review Changes                                    [X]   |
+----------------------------------------------------------+
|                                                          |
|  Change 1: Building Parameters / Bay Spacing / Value     |
|  +-------------------+  +-------------------+            |
|  | FROM: 6.0         |  | TO:   6.5         |            |
|  +-------------------+  +-------------------+            |
|  Note (min 10 chars): [____________________]             |
|                                                          |
|  Change 2: Accessories / Item 3 / Description            |
|  +-------------------+  +-------------------+            |
|  | FROM: Standard    |  | TO:   Heavy Duty  |            |
|  +-------------------+  +-------------------+            |
|  Note (min 10 chars): [____________________]             |
|                                                          |
+----------------------------------------------------------+
|  [Back to Edit]              [Confirm Changes]           |
+----------------------------------------------------------+
```

**Key Behaviors:**
- Confirm button disabled until all changes have 10+ character notes
- Paths are resolved from `sections.SectionTitle[0].field` to human-readable labels
- On confirm, both `process_json` and `comment_json` are submitted

---

### 9.4 Wind Load Calculation Page

```
+----------------------------------------------------------+
|  ← Back                    Wind Load Analysis             |
|                            Run #WL-2026-001               |
+----------------------------------------------------------+
|                                                          |
|  Overall Status: ● Running                               |
|                                                          |
|  +------------------+ +------------------+ +----------+  |
|  | Wind Load Calc   | | Girts & Purlins  | | Canopy   |  |
|  | ●●●○○ 60%       | | ○○○○○ Not Started| | ●●○○○ 40%|  |
|  | [View Details]   | |                  | |          |  |
|  +------------------+ +------------------+ +----------+  |
|  +------------------+ +------------------+ +----------+  |
|  | Mezzanine        | | Design Loads     | | ...      |  |
|  | ○○○○○ Pending    | | ○○○○○ Pending    | |          |  |
|  +------------------+ +------------------+ +----------+  |
|                                                          |
|  +----------------------------------------------------+ |
|  | Wind Load Details (when completed)                  | |
|  | Basic Wind Speed: 47 m/s                           | |
|  | Terrain Category: 2 (High confidence)              | |
|  | Design Pressure: 1.23 kN/m²                        | |
|  |                                                    | |
|  | [Download STAAD 3D] [Download STAAD 2D]            | |
|  +----------------------------------------------------+ |
+----------------------------------------------------------+
```

**Key Behaviors:**
- Polling fetches status every 3 seconds until terminal state
- Socket.IO pushes per-section progress updates
- Terrain category displays confidence badge
- STAAD Pro export buttons generate JSON load files

---

### 9.5 Task Management — Gantt View

```
+----------------------------------------------------------+
|  Task Management                           [Grid][List][Gantt]
+----------------------------------------------------------+
|  Q1 2026                                               |
|  | Jan        | Feb        | Mar        | Apr          |
|  +----------------------------------------------------+
|  ▼ Project Alpha                                      |
|  ├──[████████░░░░] Task 1  Jan 5 - Jan 20 (80%)      |
|  ├──[░░░░████████] Task 2  Jan 15 - Feb 5 (40%)      |
|  └──[████████████] Task 3  Feb 1 - Feb 15 (100%)     |
|  ▼ Project Beta                                       |
|  ├──[░░░░░░░░████] Task 4  Mar 1 - Mar 30 (20%)      |
+----------------------------------------------------------+
|  [Day] [Week] [Month] [Year]                          |
+----------------------------------------------------------+
```

**Key Behaviors:**
- Drag task bars to resize dates (with parent-child cascade)
- Drag progress handles to update completion percentage
- Click ▼/► to expand/collapse task hierarchies
- All changes persist to localStorage with immutable history

---

## 10. Mermaid Architectural Diagrams

### 10.1 Complete System Flow

```mermaid
flowchart TB
    subgraph Browser["User Browser"]
        subgraph ReactApp["DIY-VA React Application"]
            direction TB
            Entry["main.jsx<br/>RecoilRoot + Router + OAuth"]
            App["App.jsx<br/>Auth Gate + Bootstrap"]
            Routes["Filtered Routes<br/>getAccessibleRoutes()"]
            Layout["AuthLayout<br/>Sidebar + Header + Footer"]
            Pages["Domain Pages"]
            Components["Shared Components"]
            State["Recoil Atoms<br/>(Auth, User, Socket, Chat, Notifications)"]
            SocketClient["Socket.IO Client<br/>SocketService.js"]
        end
    end

    subgraph Backend["Backend Services"]
        API["REST API<br/>backend.diyprefab.com"]
        SocketServer["Socket.IO Server<br/>socket.diyprefab.com"]
        AIEngine["AI Processing Engine<br/>(n8n + ML)"]
        CalcEngine["Structural Calculation Engine<br/>(IS 875 / STAAD)"]
    end

    Entry --> App
    App -->|"JWT + User Fetch"| API
    App --> State
    State --> Routes
    Routes --> Layout
    Layout --> Pages
    Pages --> Components
    App -->|"Init"| SocketClient
    SocketClient -->|"WebSocket"| SocketServer
    Pages -->|"Upload"| API
    API -->|"Queue"| AIEngine
    AIEngine -->|"Extract"| API
    Pages -->|"Trigger"| CalcEngine
    SocketServer -->|"Push"| SocketClient
    SocketClient -->|"recoil-nexus"| State
```

### 10.2 RBAC Decision Flow

```mermaid
flowchart TD
    A[Route Request] --> B{Role Match?}
    B -->|No| Z[Deny Access]
    B -->|Yes| C{Superadmin?}
    C -->|Yes| Y[Allow Access]
    C -->|No| D{Account Type?}
    D -->|Customer + Deals| Y
    D -->|Partner + Deals| Y
    D -->|Other| E{Permissions Required?}
    E -->|No| Y
    E -->|Yes| F{Has Permission?}
    F -->|Yes| Y
    F -->|No| Z
```

### 10.3 File Processing Workflow State Machine

```mermaid
stateDiagram-v2
    [*] --> Upload: User Uploads File
    Upload --> Extract: AI Engine Processes
    Extract --> HumanVerify: AI Extraction Complete
    HumanVerify --> ShowChanges: User Edits Data
    ShowChanges --> HumanVerify: Back to Edit
    ShowChanges --> Confirmed: Confirm with Notes
    Confirmed --> PreSTAAD: QRF Workflow
    Confirmed --> ProposalOutput: BOQ Workflow
    PreSTAAD --> STAAD: Trigger STAAD
    PreSTAAD --> BOQ: Trigger BOQ
    STAAD --> BOQ: Next Step
    BOQ --> ProposalOutput: Next Step
    ProposalOutput --> ClientDelivery: Final Step
    ClientDelivery --> [*]
```

### 10.4 Real-Time Data Flow

```mermaid
sequenceDiagram
    participant User as User Browser
    participant React as React Component
    participant Recoil as Recoil Atom
    participant Nexus as recoil-nexus
    participant Socket as Socket.IO Client
    participant Server as Socket.IO Server

    User->>React: Navigate to Project A
    React->>Socket: setSocketChatContext({page:'project_chat', projectId:'A', deptId:'eng'})
    Note over Socket: Mutable filter updated

    Server->>Socket: chat_message (Project A, Eng)
    Socket->>Nexus: Filter passed
    Nexus->>Recoil: setRecoil(chatMessagesState, [...])
    Recoil->>React: Re-render with new message

    Server->>Socket: chat_message (Project B)
    Note over Socket: Filter rejected (projectId mismatch)
    Socket--xNexus: Discarded

    Server->>Socket: notification (QRF status change)
    Socket->>Nexus: pushNotification()
    Nexus->>Recoil: notificationsState updated
    Socket->>React: If URL matches /projects/A?tab=process
    Note over Socket: Trigger data reload
```

### 10.5 Wind Load Calculation Orchestration

```mermaid
sequenceDiagram
    participant UI as WindLoadPage
    participant Poll as Polling Loop
    participant API as Backend API
    participant Socket as Socket.IO
    participant Calc as Calc Engine

    UI->>API: POST /boq/calculate-v2
    API->>Calc: Start Calculation Run
    API-->>UI: Return runId

    loop Every 3 seconds
        UI->>Poll: fetchRunStatus(runId)
        Poll->>API: GET /boq/calculation/{runId}/status
        API-->>Poll: Section statuses
        Poll-->>UI: Update overall status
    end

    Calc->>API: Section wind_calculation: 30%
    API->>Socket: Emit progress
    Socket->>UI: notification (boq_calculation_progress)
    UI->>UI: setSections({wind_calculation: {status:'running', progress:30}})

    Calc->>API: Section girts_purlins: completed
    API->>Socket: Emit progress
    Socket->>UI: notification (boq_calculation_progress)

    Poll->>API: GET status
    API-->>Poll: status: completed
    Poll-->>UI: Stop polling
    UI->>API: GET /section/wind_calculation
    API-->>UI: Detailed outputs
    UI->>UI: Render engineering factors
```

### 10.6 Component Dependency Graph (Core)

```mermaid
flowchart LR
    subgraph State["State Layer"]
        AuthS[Auth.js]
        UserS[User.js]
        SocketS[Socket.js]
        ChatS[chatMessages.js]
        NotifS[Notifications.js]
    end

    subgraph Config["Config Layer"]
        RouteC[routeConfig.js]
        PermU[permissions.js]
    end

    subgraph Service["Service Layer"]
        SocketSvc[SocketService.js]
        ProjApi[projectApi.js]
        DashApi[dashboardApi.js]
    end

    subgraph Wrapper["Wrapper Layer"]
        PermW[PermissionWrapper.jsx]
    end

    subgraph Page["Page Layer"]
        Dashboard[Dashboard.jsx]
        Projects[Projects.jsx]
        ProjectD[ProjectDetails]
        WindLoad[WindLoadPage.jsx]
        Tasks[TaskManagement]
    end

    subgraph Component["Component Layer"]
        ProcessF[ProcessFiles.jsx]
        HumanV[HumanVerification.jsx]
        TaskV[Task Views]
        Chatbot[Chatbot.jsx]
    end

    AuthS --> UserS
    UserS --> PermU
    RouteC --> PermU
    PermU --> PermW
    PermW --> Page
    SocketSvc -->|recoil-nexus| ChatS
    SocketSvc -->|recoil-nexus| NotifS
    SocketS --> SocketSvc
    Page --> Component
    ProjApi --> ProcessF
    ProcessF --> HumanV
    Page --> TaskV
    Dashboard --> Chatbot
```

---

## 11. Draft Patent Claims

### Independent Claims

**Claim 1: Unified Configuration-Driven Access Control System**
> A computer-implemented method for managing navigation and access control in a multi-role web application, comprising: storing a single array of route configuration objects, each object comprising a route path, a display name, a React component reference, an array of allowed user roles, an array of required permission codes, a sidebar visibility flag, and a display sequence number; at application bootstrap, filtering said single array by a user's role and permissions to produce a first subset of accessible routes; rendering said first subset as React Router routes; filtering said single array by sidebar visibility to produce a second subset of visible navigation items; sorting said second subset by display sequence; and rendering said sorted second subset as a sidebar navigation menu, wherein the route path, access control, and sidebar visibility for each feature are defined in exactly one location.

**Claim 2: Tri-Dimensional Access Control Method**
> A computer-implemented method for controlling access to resources in a multi-tenant platform, comprising: receiving an access request comprising a user role, a user account type, and a set of user permission codes; evaluating a first condition whether the user role is present in an allowed roles list; if the user role is a superadmin role, granting access regardless of account type or permission codes; if the user account type matches a predefined special-case account type and the requested resource matches a predefined special-case resource, granting access regardless of permission codes; otherwise evaluating a second condition whether any required permission code is present in the set of user permission codes; and granting or denying access based on said evaluation, wherein access decisions are made across three dimensions: role, account type, and permission code.

**Claim 3: Context-Aware Real-Time Message Filtering**
> A computer-implemented method for filtering real-time messages in a single-page application without socket reconnection, comprising: maintaining a persistent socket connection to a real-time messaging server; storing a mutable chat context object outside of a React component state tree, said object comprising a page type identifier, a project identifier, and a department identifier; upon navigation to a new project view, atomically updating said mutable chat context object without disconnecting said persistent socket connection; receiving an incoming chat message via said persistent socket connection; comparing a project identifier embedded in said incoming chat message with the project identifier in said mutable chat context object; if the page type identifier indicates a deal chat page, accepting only messages marked as partner messages; if the page type identifier indicates a project chat page, accepting messages marked as partner messages or messages having a sender department identifier matching the department identifier in said mutable chat context object; and updating a reactive message state only for accepted messages.

**Claim 4: Declarative Domain Workflow Engine**
> A computer-implemented method for rendering document processing workflows in a web application, comprising: storing a workflow configuration object comprising, for each of a plurality of workflow types: a workflow name, a display name, a visual theme identifier, an array of accepted file format extensions, an array of typed form field definitions, an ordered array of workflow step labels, and an array of valid next-step workflow type identifiers; rendering an upload interface dynamically based on the accepted file format extensions for a selected workflow type; rendering a form interface dynamically based on the typed form field definitions for said selected workflow type; rendering a step indicator interface dynamically based on the ordered array of workflow step labels; and rendering action buttons for transitioning to a next-step workflow type based on the array of valid next-step workflow type identifiers.

**Claim 5: AI-Human Verification with Domain-Aware Diff Tracking**
> A computer-implemented method for reviewing AI-extracted engineering data, comprising: receiving original AI-extracted data and human-edited data, both having a nested schema comprising sections containing arrays of items; computing a structural diff between said original data and said human-edited data, producing a list of changed fields each having a JSON path; applying a regular expression pattern to each JSON path to identify section titles, array indices, and field names; resolving each identified section title to a human-readable section label; resolving each identified array index to an item description by indexing into the human-edited data; resolving each identified field name to a capitalized field label; presenting each change as a human-readable path comprising the section label, item description, and field label; requiring a textual justification note of minimum length for each change; and submitting both the corrected data and an audit trail of changes with justification notes to a backend server.

**Claim 6: Engineering Calculation Pipeline UI Orchestration**
> A computer-implemented method for visualizing long-running engineering calculations in a web browser, comprising: triggering a backend engineering calculation pipeline by transmitting a project identifier to a backend API and receiving a calculation run identifier; initiating an HTTP polling loop at a fixed interval to query a run status endpoint using said calculation run identifier; maintaining a persistent socket connection to a notification server; registering a socket event handler for calculation progress notifications that filters notifications by calculation run identifier and section identifier; maintaining a sections state object mapping section identifiers to status and progress percentage; updating said sections state object from both HTTP polling responses and socket push notifications; automatically terminating said HTTP polling loop when the backend reports a terminal status; and rendering an engineering dashboard displaying per-section status badges, progress indicators, and downloadable output files.

**Claim 7: LaTeX Normalization Pipeline for AI Chat Rendering**
> A computer-implemented method for rendering mathematical notation in AI chat interfaces, comprising: receiving a text response from an AI language model, said text response potentially containing LaTeX mathematical notation encoded with inconsistent delimiter styles; applying a normalization function that: replaces escaped display-math delimiters with standard display-math delimiters, replaces escaped inline-math delimiters with standard inline-math delimiters, and applies a heuristic regex pattern to detect bracket-notation equations containing mathematical symbols; converting detected bracket-notation equations to standard display-math blocks; rendering the normalized text through a markdown processor configured with math-aware plugins; and displaying the rendered text in a chat message container.

### Dependent Claims

**Claim 8 (depends on Claim 1):** wherein the route configuration object further comprises an icon component reference, and wherein the sidebar navigation menu renders said icon component reference adjacent to the display name.

**Claim 9 (depends on Claim 2):** further comprising wrapping individual user interface elements within a permission wrapper component that evaluates permission codes independently from route-level access control.

**Claim 10 (depends on Claim 4):** wherein the workflow configuration object further comprises a visual icon identifier, and wherein the upload interface renders said visual icon identifier.

**Claim 11 (depends on Claim 5):** wherein the submitting step comprises packaging the corrected data as a process_json payload and packaging the audit trail as a comment_json payload.

**Claim 12 (depends on Claim 6):** wherein the engineering calculation pipeline comprises wind load calculation according to IS 875 Part 3, girts and purlins design, canopy design, mezzanine design, and STAAD Pro load file generation.

**Claim 13 (depends on Claim 7):** wherein the heuristic regex pattern detects equations containing backslash commands, subscript operators, superscript operators, equality operators, or fraction commands.

---

## 12. Technical Specifications

### 12.1 Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Framework | React | 18 | UI component system |
| Build Tool | Vite | 6 | Module bundling and dev server |
| Router | React Router DOM | 7 | Client-side routing |
| State Management | Recoil | latest | Atomic state management |
| State Bridge | recoil-nexus | latest | Imperative state access outside React |
| Styling | Tailwind CSS | 3 | Utility-first CSS with `tw-` prefix |
| HTTP Client | Native fetch | — | API communication |
| Real-time | Socket.IO Client | — | WebSocket-based push notifications |
| Auth | JWT + Google OAuth | — | Authentication and authorization |
| Notifications | react-toastify | — | Toast notifications |
| Icons | lucide-react, @heroicons/react | — | Icon system |
| Charts | recharts | — | Data visualization |
| Animations | framer-motion | — | UI animations |
| Markdown | react-markdown + rehype-katex + remark-gfm | — | Rich text and math rendering |
| Excel | xlsx-js-style | — | Styled Excel generation |
| File Processing | pdfjs-dist, mammoth, papaparse | — | Client-side file parsing |
| Date Utilities | date-fns | — | Date manipulation |

### 12.2 Environment Configuration

| Variable | Value | Purpose |
|----------|-------|---------|
| Production URL | `https://dashboard.diyprefab.com` | Hosted application |
| Backend API | `https://backend.diyprefab.com/api/v1` | REST API base |
| Socket Server | `https://socket.diyprefab.com` | Real-time communication |
| Vite Base | `/` | SPA base path |

### 12.3 Browser Support Strategy

- Service workers are explicitly unregistered on boot to prevent stale builds and MIME type errors
- JWT token persisted in localStorage under key `token`
- Tailwind content paths: `./index.html`, `./src/**/*.{js,ts,jsx,tsx}`

---

## 13. Appendix: File Index

### Core Architecture Files
| File | Lines | Description |
|------|-------|-------------|
| `src/App.jsx` | ~200 | Root router, auth gate, bootstrap sequence |
| `src/main.jsx` | ~50 | Entry point, providers, service worker unregistration |
| `src/Config/routeConfig.js` | ~600 | Single source of truth for routes |
| `src/Utils/permissions.js` | ~184 | RBAC engine functions |
| `src/Utils/constant.js` | ~441 | Workflows, status config, API URLs |

### State Management Files
| File | Description |
|------|-------------|
| `src/State/Auth.js` | JWT atom |
| `src/State/User.js` | User details, role, permissions atoms |
| `src/State/Socket.js` | Socket instance atom |
| `src/State/Notifications.js` | Notification list atoms |
| `src/State/chatMessages.js` | Chat message atoms |

### Real-Time & Service Files
| File | Lines | Description |
|------|-------|-------------|
| `src/Services/SocketService.js` | ~263 | Socket init, chat filtering, notification registry |
| `src/Services/projectApi.js` | — | Project API calls |
| `src/Services/dashboardApi.js` | — | Dashboard API calls |

### Novel Component Files
| File | Lines | Description |
|------|-------|-------------|
| `src/Components/projects/ProcessFiles.jsx` | ~1863 | Workflow engine, Excel export, version precedence |
| `src/Components/Forms/HumanVerification.jsx` | ~168 | AI-human diff review with engineering path parsing |
| `src/Pages/Projects/WindLoadPage.jsx` | ~730 | Multi-stage calculation pipeline UI |
| `src/Components/Chat/Chatbot.jsx` | ~599 | LaTeX-normalizing AI chatbot |
| `src/hooks/useTaskManagement.js` | ~199 | Immutable task history hook |
| `src/Wrapper/PermissionWrapper.jsx` | — | UI-level permission gating |

### Layout Files
| File | Description |
|------|-------------|
| `src/Layouts/AuthLayout.jsx` | Sidebar + Header + Footer + global chatbot |
| `src/Layouts/UnAuthLayout.jsx` | Minimal layout for auth flows |

---

## End of Document

> **Patent Attorney Notes:**
> - This document discloses the frontend layer only. Backend, AI/ML processing, and structural calculation engines are documented separately.
> - Priority should be given to Claims 1, 2, 4, 5, and 6 as they represent the most defensible novel combinations.
> - The `FILE_WORKFLOWS` declarative configuration engine (Claim 4) and the engineering diff tracking system (Claim 5) are particularly domain-specific and unlikely to be found in prior art.
> - The context-aware socket filtering (Claim 3) is a novel client-side optimization that reduces server complexity.
