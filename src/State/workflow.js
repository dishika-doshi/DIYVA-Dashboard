import { atom } from "recoil";

const KEY = "diyva.activeProject";

// The project currently being worked on ({ id, name }). Only this small reference is
// remembered, never project data, so every engineering screen shares one selection.
const persist = ({ setSelf, onSet }) => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved?.id) setSelf(saved);
  } catch {
    /* storage unavailable or corrupt */
  }
  onSet((value, _old, isReset) => {
    try {
      if (isReset || !value) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  });
};

export const activeProjectAtom = atom({
  key: "activeProject",
  default: null,
  effects: [persist],
});
