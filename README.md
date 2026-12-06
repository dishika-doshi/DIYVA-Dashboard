# DIY-VA Engineering Frontend

React + Vite frontend for the DIY Prefab engineering workflow.

```
Project → upload document → extraction (status) → summary
        → QRF verification (human review, edit, approve)
        → approved QRF drives: Wind load → Purlin & Girt → DES / 3D frame
```

## Screens

| Sidebar | Route | What it does |
|---|---|---|
| Projects | `/projects`, `/projects/:id` | Project list and details (departments, steps) |
| Departments | `/departments` | Department and stage management |
| Extraction | `/extraction` → `/projects/:id/extraction` | Upload, extraction progress, verification and approval |
| QRF Frontend | `/qrf` | Extracted QRFs of the active project; review/approve, open 3D frame |
| Wind Screen | `/wind-screen` → `/projects/:id/wind-load/:runId` | Wind-load runs from approved QRF |
| Purlin & Girt | `/purlin-girt` → `/projects/:id/purlin-girt/:runId` | Design runs from approved QRF + wind run |
| Main Frame, Elevations, Seismic Loads | — | Planned; shown as "Soon" in the sidebar |

The selected project is shared by all engineering screens. Run IDs are always read from the
backend, so every device and refresh shows the same state.

## Develop

```bash
cp .env.example .env.local   # then edit values if needed
npm install
npm run dev
npm run build                # production build into dist/
npm run lint
```

See **DEPLOYMENT.md** for configuration, auth-service requirements and the endpoint list.
