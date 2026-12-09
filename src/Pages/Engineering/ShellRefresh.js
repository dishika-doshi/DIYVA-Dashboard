import { createContext, useContext, useEffect, useRef } from "react";

// Lets a screen rendered inside <EngineeringShell> hand actions to the shell header:
//   useShellRefresh(reload, busy)       -> the Refresh button
//   useShellAction({ label, icon, onClick }) -> a primary action button (e.g. "Wind inputs")
export const ShellRefreshContext = createContext(null);

export function useShellRefresh(onRefresh, busy = false) {
  const ctx = useContext(ShellRefreshContext);
  const ref = useRef(onRefresh);
  ref.current = onRefresh; // always call the latest reload without re-registering every render
  useEffect(() => {
    ctx?.set({ run: () => ref.current?.(), busy: !!busy });
  }, [ctx, busy]);
  useEffect(() => () => ctx?.set(null), [ctx]);
}

export function useShellAction({ label, icon, onClick, disabled = false }) {
  const ctx = useContext(ShellRefreshContext);
  const ref = useRef(onClick);
  ref.current = onClick;
  useEffect(() => {
    ctx?.setAction({ label, icon, disabled, run: () => ref.current?.() });
  }, [ctx, label, icon, disabled]);
  useEffect(() => () => ctx?.setAction(null), [ctx]);
}
