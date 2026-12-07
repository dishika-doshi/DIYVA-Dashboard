import { useEffect, useRef } from "react";
import { PROCESS_STATUS_EVENT } from "../Services/process";

export const POLL_MS = 8000;

// Keeps a process list fresh while extraction is running:
//   * Socket.IO status events (see SocketService) refresh the list immediately;
//   * polling every few seconds while any document is "processing" is the fallback for
//     a missed or unavailable socket;
//   * returning to the tab refreshes once.
// `refresh` must be a stable-enough async function that reloads the list quietly.
export function useLiveProcesses({ projectId, processes, refresh }) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const processing = processes.some((p) => p.status === "processing");

  useEffect(() => {
    if (!projectId) return undefined;
    let timer = null;
    const run = () => {
      Promise.resolve(refreshRef.current?.()).catch(() => {});
    };
    const onStatus = (e) => {
      const target = e.detail?.projectId;
      if (target && target !== projectId) return;
      clearTimeout(timer);
      timer = setTimeout(run, 400); // coalesce bursts of events
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    window.addEventListener(PROCESS_STATUS_EVENT, onStatus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(PROCESS_STATUS_EVENT, onStatus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [projectId]);

  useEffect(() => {
    if (!projectId || !processing) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        Promise.resolve(refreshRef.current?.()).catch(() => {});
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, [projectId, processing]);
}
