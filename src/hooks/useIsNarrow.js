import { useSyncExternalStore } from "react";

/** True while the window is at most `px` wide. */
export default function useIsNarrow(px) {
  const query = `(max-width: ${px}px)`;
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches
  );
}
