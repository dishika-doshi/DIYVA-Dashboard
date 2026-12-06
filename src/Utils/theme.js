// Theme store for the logged-in dashboard (light / dark / system).
// - Persists to localStorage and toggles the `dark` class on <html>.
// - Works outside React too; components subscribe through useTheme().
// - An inline script in index.html applies the saved theme before first paint.
import { useSyncExternalStore } from "react";
import "../Styles/theme.css";

export const THEME_KEY = "diyva-theme";
const VALID = ["light", "dark", "system"];
const listeners = new Set();
const media = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

const read = () => {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return VALID.includes(v) ? v : "light";
  } catch {
    return "light";
  }
};

let preference = read();
let switchTimer;

export const resolveTheme = (p = preference) => (p === "system" ? (media?.matches ? "dark" : "light") : p);

function apply(animate) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (animate) {
    root.classList.add("theme-switching");
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => root.classList.remove("theme-switching"), 500);
  }
  const resolved = resolveTheme();
  root.classList.toggle("dark", resolved === "dark");
  root.dataset.theme = resolved;
}

const emit = () => listeners.forEach((l) => l());

export function setThemePreference(next) {
  if (!VALID.includes(next) || next === preference) return;
  preference = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* storage unavailable — keep in-memory preference */
  }
  apply(true);
  emit();
}

const subscribe = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const getSnapshot = () => `${preference}|${resolveTheme()}`;

// follow the OS while the preference is "system"
media?.addEventListener?.("change", () => {
  if (preference === "system") {
    apply(true);
    emit();
  }
});

apply(false);

export function useTheme() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => "light|light");
  const [pref, resolved] = snap.split("|");
  return { preference: pref, resolved, setPreference: setThemePreference };
}
