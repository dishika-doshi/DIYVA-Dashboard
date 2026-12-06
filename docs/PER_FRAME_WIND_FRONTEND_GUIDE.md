# Per-Frame Wind Load Calculation — Frontend Guide

## Overview

The backend now supports **per-frame wind load calculations** for complex building profiles (stepped roofs, asymmetric layouts, varied bay spacing). Instead of a single set of pressure coefficients and design pressures, the response can contain:

- **`zones`** — spatial zones with per-frame force data
- **`frame_results`** — flat array of every individual frame
- **`building_type`** — indicates whether the building is simple or complex

This guide covers how to interpret these new fields and build the UI for both simple and complex buildings.

---

## 1. API Response Changes

### New vs Existing Fields

| Field | Simple Building | Complex Building | Description |
|-------|----------------|------------------|-------------|
| `building_type` | `"SINGLE_RECTANGULAR"` | `"ASYMMETRIC_STEPPED_PROFILE"` etc. | Type classification |
| `zones` | `null` | Array of zone objects | Spatial zones with per-frame data |
| `frame_results` | `null` | Array of frame objects | Flat list of all frames |
| `building_dimensions` | ✅ Present | ✅ Present | Representative overall dimensions |
| `location` | ✅ Present | ✅ Present | Geocoding + elevation data |
| `wind_factors` | ✅ Present | ✅ Present | K1–K4, Kd, Ka, Kc, terrain fields |
| `wind_results` | ✅ Present | ✅ Present | Vz, Pz, reduction factor |
| `design_pressures` | ✅ Present | ✅ Present | Representative Pd per member type |
| `pressure_coefficients` | ✅ Present | ✅ Present | Representative Cpe values |
| `member_forces` | ✅ Present | ✅ Present | Critical force per member |
| `staad_3d` / `staad_2d` | ✅ Present | ✅ Present | STAAD load files |

> **Backward Compatibility:** All existing fields remain unchanged. New fields (`building_type`, `zones`, `frame_results`) are `null` for simple buildings. Your existing UI will continue to work without modification.

---

## 2. Zone Structure

### JSON Schema

```json
{
  "zones": [
    {
      "zone_id": "ZONE_1",
      "zone_name": "Main Shed",
      "width_m": 30.0,
      "length_m": 68.0,
      "eave_height_m": 10.0,
      "roof_slope_deg": 5.71,
      "bay_spacing_m": 3.81,
      "purlin_spacing_m": 1.5,
      "girt_spacing_m": 2.0,
      "frames": [
        {
          "frame_id": "A-1",
          "transverse_index": "A",
          "longitudinal_index": 1,
          "frame_type": "CORNER",
          "cpe_multiplier": 1.5,
          "design_pressures": {
            "rafter": 0.782,
            "column": 0.831,
            "purlin": 0.978,
            "girt": 0.978
          },
          "member_forces": {
            "rafter": {
              "critical_force_kN": -392.03,
              "critical_surface": "roof_windward_edge_C3"
            },
            "column": {
              "critical_force_kN": -186.33,
              "critical_surface": "wall_windward_C1"
            },
            "purlin": {
              "critical_force_kN": -14.67,
              "critical_surface": "roof_windward_edge_C3"
            },
            "girt": {
              "critical_force_kN": -19.56,
              "critical_surface": "wall_windward_C1"
            }
          }
        }
      ]
    }
  ]
}
```

### Field Descriptions

| Field | Type | Description |
|-------|------|-------------|
| `zone_id` | string | Unique identifier for the zone |
| `zone_name` | string | Human-readable zone label |
| `width_m` | number | Zone width in meters |
| `length_m` | number | Zone length in meters |
| `eave_height_m` | number | Zone eave height in meters |
| `roof_slope_deg` | number | Zone roof slope in degrees |
| `bay_spacing_m` | number | Center-to-center bay spacing |
| `purlin_spacing_m` | number | Purlin spacing |
| `girt_spacing_m` | number | Girt spacing |
| `frames` | array[] | List of frames within this zone |

### Frame Object Fields

| Field | Type | Description |
|-------|------|-------------|
| `frame_id` | string | Composite ID: `{transverse}-{longitudinal}` e.g. `A-1`, `B-2` |
| `transverse_index` | string | Column label (A, B, C...) |
| `longitudinal_index` | integer | Row number (1, 2, 3...) |
| `frame_type` | string | One of: `CORNER`, `EDGE`, `TRANSITION`, `INTERIOR` |
| `cpe_multiplier` | number | Cpe magnifier applied to this frame |
| `design_pressures` | object | Pd per member type (rafter, column, purlin, girt) |
| `member_forces` | object | Critical force per member type |

---

## 3. Frame Types

| Type | Cpe Multiplier | Location | Visual Treatment |
|------|---------------|----------|-----------------|
| `CORNER` | **1.5×** | Building corners | 🔴 **Red badge** — highest forces |
| `EDGE` | 1.0× | Perimeter (non-corner) | 🟡 Yellow badge |
| `TRANSITION` | 1.25× | Between edge and interior | 🟠 Orange badge |
| `INTERIOR` | 1.0× | Inside the grid | 🔵 Blue badge (default) |

> **Critical Display:** Corner frames have the highest forces due to the 1.5× Cpe magnifier — highlight them prominently in the UI.

---

## 4. Flat Frame Results (Alternative Format)

Some consumers prefer a flat array over nested zones. The backend provides `frame_results` as a top-level flat array:

```json
{
  "frame_results": [
    {
      "frame_id": "A-1",
      "zone_id": "ZONE_1",
      "frame_type": "CORNER",
      "cpe_multiplier": 1.5,
      "design_pressures": { "rafter": 0.782, "column": 0.831, "purlin": 0.978, "girt": 0.978 },
      "member_forces": { "rafter": { "critical_force_kN": -392.03, ... }, ... }
    },
    {
      "frame_id": "A-2",
      "zone_id": "ZONE_1",
      "frame_type": "EDGE",
      "cpe_multiplier": 1.0,
      ...
    }
  ]
}
```

Use this format when building:
- Sortable/filterable tables
- Excel/CSV exports
- Charts comparing forces across all frames

---

## 5. Recommended UI Patterns

### 5.1 Building Type Badge

Show a badge in the header indicating simple vs complex building:

```jsx
{windData.building_type && windData.building_type !== "SINGLE_RECTANGULAR" && (
  <span className="tw-bg-purple-100 tw-text-purple-700 tw-px-2 tw-py-0.5 tw-rounded-full tw-text-xs tw-font-medium">
    {windData.building_type.replace(/_/g, " ")}
  </span>
)}
```

### 5.2 Conditional Rendering (Simple vs Complex)

```jsx
const isComplex = windData.building_type && windData.building_type !== "SINGLE_RECTANGULAR";

{isComplex ? (
  <ComplexWindResults zones={windData.zones} frame_results={windData.frame_results} />
) : (
  <SimpleWindResults data={windData} />
)}
```

### 5.3 Zone Breakdown Table

```
┌──────────┬────────┬────────┬─────────────┬─────────────┬─────────────┐
│ Zone     │ Width  │ Length │ Eave Height │ Roof Slope  │ Bay Spacing │
├──────────┼────────┼────────┼─────────────┼─────────────┼─────────────┤
│ Main Shed│ 30.0 m │ 68.0 m │ 10.0 m      │ 5.71°       │ 3.81 m      │
│ Mezzanine│ 15.0 m │ 34.0 m │ 6.0 m       │ 3.0°        │ 3.81 m      │
└──────────┴────────┴────────┴─────────────┴─────────────┴─────────────┘
```

### 5.4 Per-Frame Force Table

```
┌─────────┬──────────┬────────┬─────────────┬─────────────────┐
│ Frame   │ Type     │ Multi  │ Rafter (kN) │ Column (kN)     │
├─────────┼──────────┼────────┼─────────────┼─────────────────┤
│ A-1     │ 🔴CORNER │ 1.5×   │ -392.03     │ -186.33         │
│ A-2     │ 🟡EDGE   │ 1.0×   │ -261.35     │ -124.22         │
│ B-2     │ 🔵INTER  │ 1.0×   │ -261.35     │ -124.22         │
│ C-3     │ 🟠TRANS  │ 1.25×  │ -326.69     │ -155.28         │
└─────────┴──────────┴────────┴─────────────┴─────────────────┘
```

### 5.5 Frame Grid Visualization

Render frames in their actual spatial layout:

```
        1        2        3        4        5
     ┌────────┬────────┬────────┬────────┬────────┐
  A  │ 🔴A-1  │ 🟡A-2  │ 🟡A-3  │ 🟡A-4  │ 🔴A-5  │
     ├────────┼────────┼────────┼────────┼────────┤
  B  │ 🟡B-1  │ 🔵B-2  │ 🔵B-3  │ 🔵B-4  │ 🟡B-5  │
     ├────────┼────────┼────────┼────────┼────────┤
  C  │ 🟡C-1  │ 🔵C-2  │ 🔵C-3  │ 🔵C-4  │ 🟡C-5  │
     ├────────┼────────┼────────┼────────┼────────┤
  D  │ 🔴D-1  │ 🟡D-2  │ 🟡D-3  │ 🟡D-4  │ 🔴D-5  │
     └────────┴────────┴────────┴────────┴────────┘
```

Color coding:
- 🔴 Red = CORNER (1.5×)
- 🟠 Orange = TRANSITION (1.25×)
- 🟡 Yellow = EDGE (1.0×)
- 🔵 Blue = INTERIOR (1.0×)

Clicking a cell shows the frame detail panel.

---

## 6. QRF Field Reference

The backend parses QRF (Quotation Request Form) documents to extract building geometry. The grid spacing format it expects:

### Grid Spacing Format

```
QRF Field Pattern:
total_width_m_o_to_o / total_length_m_o_to_o   ← new preferred
total_width_m / total_length_m                   ← old fallback
width / length                                   ← generic fallback

Spacing fields:
bay_spacing_m     ← center-to-center bay spacing
purlin_spacing_m  ← purlin spacing
girt_spacing_m    ← girt spacing
```

### Frame Count Derivation

```
num_transverse_frames = floor(width / bay_spacing) + 1
num_longitudinal_frames = floor(length / bay_spacing) + 1

Example: width=30m, length=68m, bay_spacing=3.81m
transverse = floor(30/3.81) + 1 = 7 + 1 = 8  → A, B, C, D, E, F, G, H
longitudinal = floor(68/3.81) + 1 = 17 + 1 = 18 → 1–18
Total frames = 8 × 18 = 144
```

---

## 7. Backward Compatibility Checklist

| Check | Action | Status |
|-------|--------|--------|
| Existing fields unchanged | `building_dimensions`, `wind_factors`, etc. still present | ✅ Safe |
| New fields are nullable | `zones`, `frame_results`, `building_type` are `null` for simple buildings | ✅ Safe |
| StatusBadge handles new states | Added `"not_started"` state for unstarted sections | ✅ Safe |
| Conditional rendering | Use `building_type !== "SINGLE_RECTANGULAR"` to toggle complex UI | ✅ Safe |
| Fallback to representative values | When `zones` is null, display top-level `design_pressures` and `member_forces` | ✅ Safe |

---

## 8. Full Example Response (Complex Building)

```json
{
  "success": true,
  "run_id": "550e8400-e29b-41d4-a716-446655440000",
  "section": "wind_calculation",
  "data": {
    "status": "completed",
    "inputs": {},
    "outputs": {
      "building_type": "ASYMMETRIC_STEPPED_PROFILE",
      "building_dimensions": {
        "width": 44.15,
        "length": 64.6,
        "eave_height": 10.577,
        "roof_slope_deg": 5.71,
        "bay_spacing": 6.35,
        "purlin_spacing": 1.5,
        "girt_spacing": 2.0
      },
      "tributary_areas": {
        "rafter": 280.35,
        "column": 67.16,
        "purlin": 9.52,
        "girt": 12.7
      },
      "location": {
        "address": "AD! GUJARAT 382715",
        "address_accurate": true,
        "lat": 22.6708317,
        "lng": 71.5723953,
        "building_elevation_m": 122.43,
        "upwind_elevation_m": 118.52
      },
      "wind_factors": {
        "Vb": 39.0,
        "K1": 1.0,
        "K2": 1.006,
        "K3": 1.0,
        "K4": 1.0,
        "Kd": 0.9,
        "Ka": { "rafter": 0.8, "column": 0.844, "purlin": 1.0, "girt": 0.982 },
        "Kc": 0.9,
        "offshore_velocity_factor": 1.0,
        "terrain_category": 2,
        "terrain_description": "Open terrain with scattered obstructions",
        "terrain_confidence": "medium",
        "terrain_source": "gemini"
      },
      "wind_results": {
        "Vz": 39.23,
        "Pz_N_m2": 923.162,
        "Pz_kN_m2": 0.923162,
        "reduction_factor": 1.0
      },
      "design_pressures": {
        "rafter": 0.646213,
        "column": 0.646213,
        "purlin": 0.830846,
        "girt": 0.81589
      },
      "pressure_coefficients": {
        "wall_00": { "C1": 0.7, "C2": -0.25, "C5": -0.6, "C6": -0.6 },
        "wall_90": { "C1": -0.5, "C2": -0.5, "C5": 0.7, "C6": -0.1 },
        "roof": { "C3": -0.9426, "C4": -0.4, "C7": -0.8, "C8": -0.4284 },
        "Cpi": 0.5,
        "H_W": 0.24,
        "L_W": 1.463
      },
      "member_forces": {
        "rafter": {
          "forces": {
            "roof_windward_edge_C3": -261.35,
            "roof_leeward_edge_C4": -111.02,
            "roof_windward_center_C7": -235.51,
            "roof_leeward_center_C8": -125.96
          },
          "critical_force_kN": -261.35,
          "critical_surface": "roof_windward_edge_C3"
        },
        "column": {
          "forces": {
            "wall_windward_C1": -124.22,
            "wall_leeward_C2": -44.36,
            "wall_side_C5": -106.47,
            "wall_side_C6": -106.47
          },
          "critical_force_kN": -124.22,
          "critical_surface": "wall_windward_C1"
        },
        "purlin": {
          "forces": {
            "roof_windward_edge_C3": -8.87,
            "roof_leeward_edge_C4": -3.77,
            "roof_windward_center_C7": -7.99,
            "roof_leeward_center_C8": -4.27
          },
          "critical_force_kN": -8.87,
          "critical_surface": "roof_windward_edge_C3"
        },
        "girt": {
          "forces": {
            "wall_windward_C1": -11.83,
            "wall_leeward_C2": -4.22,
            "wall_side_C5": -10.14,
            "wall_side_C6": -10.14
          },
          "critical_force_kN": -11.83,
          "critical_surface": "wall_windward_C1"
        }
      },
      "zones": [
        {
          "zone_id": "ZONE_1",
          "zone_name": "Main Shed",
          "width_m": 44.15,
          "length_m": 64.6,
          "eave_height_m": 10.577,
          "roof_slope_deg": 5.71,
          "bay_spacing_m": 6.35,
          "purlin_spacing_m": 1.5,
          "girt_spacing_m": 2.0,
          "frames": [
            {
              "frame_id": "A-1",
              "transverse_index": "A",
              "longitudinal_index": 1,
              "frame_type": "CORNER",
              "cpe_multiplier": 1.5,
              "design_pressures": {
                "rafter": 0.969,
                "column": 0.969,
                "purlin": 1.246,
                "girt": 1.224
              },
              "member_forces": {
                "rafter": { "critical_force_kN": -392.03, "critical_surface": "roof_windward_edge_C3" },
                "column": { "critical_force_kN": -186.33, "critical_surface": "wall_windward_C1" },
                "purlin": { "critical_force_kN": -13.31, "critical_surface": "roof_windward_edge_C3" },
                "girt": { "critical_force_kN": -17.75, "critical_surface": "wall_windward_C1" }
              }
            },
            {
              "frame_id": "A-2",
              "transverse_index": "A",
              "longitudinal_index": 2,
              "frame_type": "EDGE",
              "cpe_multiplier": 1.0,
              "design_pressures": {
                "rafter": 0.646,
                "column": 0.646,
                "purlin": 0.831,
                "girt": 0.816
              },
              "member_forces": {
                "rafter": { "critical_force_kN": -261.35, "critical_surface": "roof_windward_edge_C3" },
                "column": { "critical_force_kN": -124.22, "critical_surface": "wall_windward_C1" },
                "purlin": { "critical_force_kN": -8.87, "critical_surface": "roof_windward_edge_C3" },
                "girt": { "critical_force_kN": -11.83, "critical_surface": "wall_windward_C1" }
              }
            }
          ]
        }
      ],
      "frame_results": [
        {
          "frame_id": "A-1",
          "zone_id": "ZONE_1",
          "frame_type": "CORNER",
          "cpe_multiplier": 1.5,
          "design_pressures": { "rafter": 0.969, "column": 0.969, "purlin": 1.246, "girt": 1.224 },
          "member_forces": {
            "rafter": { "critical_force_kN": -392.03, "critical_surface": "roof_windward_edge_C3" },
            "column": { "critical_force_kN": -186.33, "critical_surface": "wall_windward_C1" },
            "purlin": { "critical_force_kN": -13.31, "critical_surface": "roof_windward_edge_C3" },
            "girt": { "critical_force_kN": -17.75, "critical_surface": "wall_windward_C1" }
          }
        },
        {
          "frame_id": "A-2",
          "zone_id": "ZONE_1",
          "frame_type": "EDGE",
          "cpe_multiplier": 1.0,
          "design_pressures": { "rafter": 0.646, "column": 0.646, "purlin": 0.831, "girt": 0.816 },
          "member_forces": {
            "rafter": { "critical_force_kN": -261.35, "critical_surface": "roof_windward_edge_C3" },
            "column": { "critical_force_kN": -124.22, "critical_surface": "wall_windward_C1" },
            "purlin": { "critical_force_kN": -8.87, "critical_surface": "roof_windward_edge_C3" },
            "girt": { "critical_force_kN": -11.83, "critical_surface": "wall_windward_C1" }
          }
        }
      ],
      "staad_3d": {
        "load_case": "LOAD W000",
        "member_loads": [ ... ],
        "notes": [ "*H/W=1.154", "*Wind Speed = 39 m/sec" ]
      },
      "staad_2d": {
        "load_case": "LOAD 1 WIND",
        "member_loads": [ ... ],
        "notes": [ "*2D Frame Wind Load" ]
      }
    }
  }
}
```

---

## Questions?

- `app/service/boq/engine/wind/per_frame/` — per-frame calculation engine
- `app/service/boq/engine/wind/zone_builder.py` — zone construction logic
- `app/service/boq/qrf_parser.py` — QRF field extraction
