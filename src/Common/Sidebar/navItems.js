import {
  LayoutDashboard, FolderOpen, FileSearch, ClipboardCheck, Wind,
  Frame, Mountain, Zap, Grid3x3,
} from "lucide-react";

// Grouped in the order of the engineering workflow. Items without `path` are planned screens.
export const NAV_SECTIONS = [
  {
    id: "overview",
    title: "Overview",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/dashboard", segments: ["dashboard"] },
    ],
  },
  {
    id: "workspace",
    title: "Workspace",
    items: [
      { id: "projects", label: "Projects", icon: FolderOpen, path: "/projects" },
    ],
  },
  {
    id: "engineering",
    title: "Engineering workflow",
    items: [
      { id: "extraction", label: "Extraction", icon: FileSearch, path: "/extraction", segments: ["extraction"] },
      { id: "qrf", label: "QRF", icon: ClipboardCheck, path: "/qrf", segments: ["qrf", "qrf-3d"] },
      { id: "mainframe", label: "Main Frame", icon: Frame, path: null },
      { id: "windscreen", label: "Wind Screen", icon: Wind, path: "/wind-screen", segments: ["wind-screen", "wind-load"] },
      { id: "elevations", label: "Elevations", icon: Mountain, path: null },
      { id: "seismic", label: "Seismic Loads", icon: Zap, path: null },
      { id: "purlin", label: "Purlin & Girt", icon: Grid3x3, path: "/purlin-girt", segments: ["purlin-girt", "des"] },
    ],
  },
];

export const NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items);
const ENGINEERING_SEGMENTS = NAV_ITEMS.flatMap((n) => (n.id === "dashboard" ? [] : n.segments || []));

/** Which sidebar entry owns the current URL. */
export function isNavActive(item, pathname) {
  const parts = pathname.split("/").filter(Boolean);
  if (item.id === "projects") {
    return parts[0] === "projects" && !parts.some((p) => ENGINEERING_SEGMENTS.includes(p));
  }
  return (item.segments || []).some((seg) => parts.includes(seg));
}

/** Title shown in the navbar for the current URL. */
export function currentSectionTitle(pathname) {
  const hit = NAV_ITEMS.find((i) => i.path && isNavActive(i, pathname));
  if (hit) return hit.label;
  if (pathname.startsWith("/profile")) return "My profile";
  return "Workspace";
}
