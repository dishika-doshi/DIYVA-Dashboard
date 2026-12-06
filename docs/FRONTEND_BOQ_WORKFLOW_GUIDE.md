# Frontend Guide — BOQ Multi-Section Calculation Workflow

## Overview

The backend exposes a new multi-section BOQ calculation endpoint (`/api/v1/boq/calculate-v2`) that runs an 8-step engineering pipeline asynchronously. The frontend must:

1. **Call the endpoint** to kick off the workflow
2. **Listen for real-time progress** via Socket.IO (preferred) or polling
3. **Display wind calculation results** on screen as sections complete

---

## 1. Kick Off the Workflow

### Endpoint
```
POST /api/v1/boq/calculate-v2
```

### Request Body
```json
{
  "process_id": "qrf-process-id-from-qrf-document",
  "project_id": "project-id",
  "user_id": "current-user-id"
}
```

### Response (Immediate — 200 OK)
The backend immediately returns a `run_id`. The actual calculation happens asynchronously in Celery workers.

```json
{
  "success": true,
  "message": "BOQ calculation workflow started",
  "run_id": "550e8400-e29b-41d4-a716-446655440000",
  "process_id": "qrf-process-id",
  "project_id": "project-id",
  "status": "pending"
}
```

> **Important:** Save `run_id` in local state. You need it to poll status and correlate Socket.IO events.

---

## 2. Receive Real-Time Progress (Socket.IO — Preferred)

The backend pushes progress notifications through the existing Socket.IO pipeline.

### Connection
You should already be connected to the Socket.IO server (same connection used for chat/notifications):

```javascript
import { io } from "socket.io-client";

const socket = io("wss://your-api-domain.com", {
  auth: {
    user_id: currentUserId,
    token: jwtToken, // or static_token for dev
  },
});
```

### Event to Listen For
```javascript
socket.on("notification", (payload) => {
  if (payload.type === "boq_calculation_progress") {
    const meta = payload.meta;

    // meta contains:
    // {
    //   run_id: "550e8400-e29b-41d4-a716-446655440000",
    //   section: "wind_calculation",
    //   display_name: "Wind Load Calculation",
    //   status: "running",        // "pending" | "running" | "completed" | "failed"
    //   progress_percent: 25,     // optional, may be null
    //   project_id: "project-id",
    //   timestamp: "2026-05-22T16:30:00.000Z"
    // }

    handleBoqProgress(meta);
  }
});
```

### Sections You Will Receive
| `section` | `display_name` |
|-----------|----------------|
| `wind_calculation` | Wind Load Calculation |
| `girts_purlins` | Girts & Purlins |
| `canopy` | Canopy Design |
| `mezzanine` | Mezzanine Design |
| `accessories` | Accessories |
| `design_loads` | Design Loads |
| `part_b_synthesis` | Cold Form Structures Synthesis |
| `part_c_synthesis` | Civil & Sheeting Synthesis |

### Handling Status Changes
```javascript
function handleBoqProgress(meta) {
  // Ignore events for other runs
  if (meta.run_id !== currentRunId) return;

  switch (meta.status) {
    case "running":
      setSectionStatus(meta.section, "loading");
      break;
    case "completed":
      setSectionStatus(meta.section, "success");
      // Fetch detailed results for this section
      fetchSectionDetail(meta.run_id, meta.section);
      break;
    case "failed":
      setSectionStatus(meta.section, "error");
      break;
  }
}
```

---

## 3. Fetch Detailed Results (Polling Fallback + On Complete)

### Full Run Status
```
GET /api/v1/boq/calculation/{run_id}/status
```

Response:
```json
{
  "success": true,
  "data": {
    "run_id": "550e8400-e29b-41d4-a716-446655440000",
    "process_id": "qrf-process-id",
    "project_id": "project-id",
    "status": "running",
    "sections": {
      "wind_calculation": {
        "status": "completed",
        "inputs": { ... },
        "outputs": { ... },     // <-- WIND DATA IS HERE
        "started_at": "2026-05-22T16:30:00Z",
        "completed_at": "2026-05-22T16:30:05Z",
        "error": null,
        "message": "Wind loads calculated per IS 875 Part 3"
      },
      "girts_purlins": { "status": "running", ... },
      "canopy": { "status": "pending", ... },
      ...
    }
  }
}
```

### Individual Section Detail
```
GET /api/v1/boq/calculation/{run_id}/section/{section_name}
```

Example: `GET /api/v1/boq/calculation/{run_id}/section/wind_calculation`

Response:
```json
{
  "success": true,
  "run_id": "550e8400-e29b-41d4-a716-446655440000",
  "section": "wind_calculation",
  "data": {
    "status": "completed",
    "inputs": { ... },
    "outputs": { ... },
    ...
  }
}
```

### Polling Strategy
```javascript
// Poll every 3 seconds while workflow is running
const pollInterval = setInterval(async () => {
  const res = await fetch(`/api/v1/boq/calculation/${runId}/status`);
  const { data } = await res.json();

  updateAllSections(data.sections);

  if (["completed", "failed", "partial"].includes(data.status)) {
    clearInterval(pollInterval);
  }
}, 3000);
```

---

## 4. Display Wind Calculations on Screen

### Where the Data Lives
After `wind_calculation` section completes, fetch:
```
GET /api/v1/boq/calculation/{run_id}/section/wind_calculation
```

The `data.outputs` contains:

```json
{
  "building_dimensions": {
    "width": 30.0,
    "length": 68.0,
    "eave_height": 10.0,
    "roof_slope_deg": 5.71,
    "bay_spacing": 3.81
  },
  "location": {
    "address": "Udaipur, Rajasthan",
    "lat": 24.5854,
    "lng": 73.7125,
    "building_elevation_m": 598.0,
    "upwind_elevation_m": 602.0
  },
  "wind_factors": {
    "Vb": 39.0,
    "K1": 1.0,
    "K2": 1.05,
    "K3": 1.0,
    "K4": 1.0,
    "Kd": 0.9,
    "Ka": { "rafter": 0.8, "column": 0.85, "purlin": 1.0, "girt": 1.0 },
    "Kc": 0.9
  },
  "wind_results": {
    "Vz": 40.95,
    "Pz_N_m2": 1006.142,
    "Pz_kN_m2": 1.006142,
    "reduction_factor": 0.8
  },
  "design_pressures": {
    "rafter": 0.521584,
    "column": 0.554183,
    "purlin": 0.65198,
    "girt": 0.65198
  },
  "pressure_coefficients": {
    "wall_00": { "C1": 0.7, "C2": -0.25, "C5": -0.5, "C6": -0.5 },
    "wall_90": { "C1": -0.5, "C2": -0.5, "C5": 0.7, "C6": -0.1 },
    "roof": { "C3": -0.857, "C4": -0.4, "C7": -0.8, "C8": -0.8 },
    "Cpi": 0.7,
    "H_W": 0.333,
    "L_W": 2.267
  },
  "staad_3d": {
    "load_case": "LOAD W000",
    "member_loads": [ ... ],
    "notes": [ ... ]
  },
  "staad_2d": {
    "load_case": "LOAD 1 WIND",
    "member_loads": [ ... ]
  }
}
```

> **🆕 New: Complex Building Support**
>
> For stepped profiles, asymmetric buildings, or varied bay spacing, the response includes additional fields:
> - `building_type` — `"SINGLE_RECTANGULAR"` vs `"ASYMMETRIC_STEPPED_PROFILE"`
> - `zones` — Array of spatial zones with per-frame data
> - `frame_results` — Flat array of all individual frames
>
> See **[PER_FRAME_WIND_FRONTEND_GUIDE.md](./PER_FRAME_WIND_FRONTEND_GUIDE.md)** for:
> - Zone and frame JSON schemas
> - Frame type definitions (CORNER, EDGE, TRANSITION, INTERIOR)
> - UI patterns: zone tables, per-frame force grids, frame visualizations
> - Backward compatibility checklist

---

## 5. Recommended UI Layout for Wind Calculations

### Section: Wind Load Calculation (IS 875 Part 3)

```
┌────────────────────────────────────────────────────────────┐
│  🌬️ Wind Load Calculation                    [✅ Completed] │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  📍 Location                                               │
│  ┌──────────────┬────────────────────────────────────────┐│
│  │ Address      │ Udaipur, Rajasthan                     ││
│  │ Coordinates  │ 24.5854° N, 73.7125° E                 ││
│  │ Elevation    │ 598 m (building) / 602 m (upwind)      ││
│  └──────────────┴────────────────────────────────────────┘│
│                                                            │
│  🏗️ Building Dimensions                                    │
│  ┌──────────────┬────────────────────────────────────────┐│
│  │ Width        │ 30.0 m                                 ││
│  │ Length       │ 68.0 m                                 ││
│  │ Eave Height  │ 10.0 m                                 ││
│  │ Roof Slope   │ 1:10 (5.71°)                           ││
│  │ Bay Spacing  │ 3.81 m                                 ││
│  └──────────────┴────────────────────────────────────────┘│
│                                                            │
│  📐 Wind Factors                                           │
│  ┌────────┬────────┬────────┬────────┬────────┐           │
│  │ K1     │ K2     │ K3     │ K4     │ Kd     │           │
│  │ 1.00   │ 1.05   │ 1.00   │ 1.00   │ 0.90   │           │
│  └────────┴────────┴────────┴────────┴────────┘           │
│                                                            │
│  💨 Wind Results                                           │
│  ┌────────────────────────────────────────────────────────┐│
│  │ Design Wind Speed (Vz)        │ 40.95 m/s      │       ││
│  │ Wind Pressure (Pz)            │ 1.006 kN/m²    │       ││
│  │ Height ≤ 10m Reduction        │ 0.80           │       ││
│  └────────────────────────────────────────────────────────┘│
│                                                            │
│  🧱 Design Wind Pressure (Pd)                              │
│  ┌────────────────┬────────────────────────────────────────┐│
│  │ Rafter         │ 0.522 kN/m²    │ Ka = 0.80             ││
│  │ Column         │ 0.554 kN/m²    │ Ka = 0.85             ││
│  │ Purlin         │ 0.652 kN/m²    │ Ka = 1.00             ││
│  │ Girt           │ 0.652 kN/m²    │ Ka = 1.00             ││
│  └────────────────┴────────────────────────────────────────┘│
│                                                            │
│  📊 Pressure Coefficients (Cpe / Cpi)                      │
│  ┌────────────────────────────────────────────────────────┐│
│  │ Wall 00°  │ C1=0.7  C2=-0.25  C5=-0.5   C6=-0.5     ││
│  │ Wall 90°  │ C1=-0.5 C2=-0.5   C5=0.7    C6=-0.1     ││
│  │ Roof      │ C3=-0.857 C4=-0.4 C7=-0.8   C8=-0.8     ││
│  │ Cpi       │ ±0.7                                      ││
│  └────────────────────────────────────────────────────────┘│
│                                                            │
│  📥 Downloads                                              │
│  [📄 STAAD 3D Load File]  [📄 STAAD 2D Load File]         │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

### Table/Data Grid Components

**Wind Factors Table**
| Factor | Value | Description |
|--------|-------|-------------|
| K1 | 1.00 | Risk Coefficient (Industrial Building) |
| K2 | 1.05 | Terrain & Height Factor (Cat 1, 10m) |
| K3 | 1.00 | Topography Factor (Flat terrain) |
| K4 | 1.00 | Cyclone Importance Factor (Non-cyclonic) |
| Kd | 0.90 | Wind Directionality Factor (Building) |
| Kc | 0.90 | Combination Factor (Frames) |

**Design Pressure per Member**
| Member | Pd (kN/m²) | Ka Used | Formula |
|--------|------------|---------|---------|
| Rafter | 0.522 | 0.80 | Pz × Kd × Ka × Kc |
| Column | 0.554 | 0.85 | Pz × Kd × Ka × Kc |
| Purlin | 0.652 | 1.00 | Pz × Kd × Ka × Kc |
| Girt | 0.652 | 1.00 | Pz × Kd × Ka × Kc |

---

## 6. Complete Frontend Flow (Pseudocode)

```javascript
// ── State ──
const [runId, setRunId] = useState(null);
const [sections, setSections] = useState({});
const [windData, setWindData] = useState(null);

// ── 1. Start Calculation ──
async function startBoqCalculation(processId, projectId, userId) {
  const res = await fetch("/api/v1/boq/calculate-v2", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ process_id: processId, project_id: projectId, user_id: userId }),
  });
  const data = await res.json();
  setRunId(data.run_id);

  // Start polling as backup
  startPolling(data.run_id);
}

// ── 2. Socket.IO Listener ──
useEffect(() => {
  socket.on("notification", (payload) => {
    if (payload.type === "boq_calculation_progress" && payload.meta.run_id === runId) {
      const { section, status } = payload.meta;

      setSections(prev => ({ ...prev, [section]: { status } }));

      if (status === "completed" && section === "wind_calculation") {
        fetchWindData(runId);
      }
    }
  });

  return () => socket.off("notification");
}, [runId]);

// ── 3. Fetch Wind Data ──
async function fetchWindData(runId) {
  const res = await fetch(`/api/v1/boq/calculation/${runId}/section/wind_calculation`);
  const { data } = await res.json();
  setWindData(data.outputs);
}

// ── 4. Polling Fallback ──
function startPolling(runId) {
  const interval = setInterval(async () => {
    const res = await fetch(`/api/v1/boq/calculation/${runId}/status`);
    const { data } = await res.json();

    setSections(data.sections);

    if (data.sections.wind_calculation?.status === "completed" && !windData) {
      fetchWindData(runId);
    }

    if (["completed", "failed", "partial"].includes(data.status)) {
      clearInterval(interval);
    }
  }, 3000);
}
```

---

## 7. Error Handling

### Section Failed
```json
// Socket.IO notification
{
  "type": "boq_calculation_progress",
  "meta": {
    "run_id": "...",
    "section": "wind_calculation",
    "status": "failed",
    "message": "Wind loads calculated per IS 875 Part 3"
  }
}

// Polling response
{
  "sections": {
    "wind_calculation": {
      "status": "failed",
      "error": "Google Maps API error: ...",
      "message": "Wind loads calculated per IS 875 Part 3"
    }
  }
}
```

**UI Behavior:** Show red error state for the failed section. Display the `error` text. Allow retry of individual sections (future feature).

---

## 8. Key Points for Frontend Dev

1. **Always use `run_id`** from the initial `calculate-v2` response to correlate Socket.IO events and polling.
2. **Socket.IO is primary**, polling is fallback. Both can be active simultaneously.
3. **Wind data appears** when `wind_calculation` section status becomes `"completed"`.
4. **Each section is independent.** A failure in `canopy` does not stop `girts_purlins` from being displayed.
5. **The final BOQ** appears in the `final_result` field when the overall run status becomes `"completed"`.

---

## Questions?

Contact backend team or check:
- `app/infrastructure/tasks/boq_tasks/boq_workflow.py` — task definitions
- `app/api/v1/boq/boq_controller.py` — API endpoints
- `app/service/boq/engine/wind/` — wind calculation engine
