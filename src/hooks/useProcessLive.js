import { useEffect, useRef } from "react";

// Window event raised by Services/SocketService.js for extraction-related socket events.
export const PROCESS_EVENT = "diyva:process-event";

/**
 * Keeps a project's processed-document list current.
 *  - Socket.IO: refreshes when qrf_status_change / boq_status_change / file_uploaded arrives
 *    for this project (events without a project id refresh too, rather than being missed).
 *  - Polling fallback: only while `active` (something is still processing). It uses chained
 *    timeouts (never overlapping requests), pauses while the tab is hidden, stops as soon as
 *    nothing is processing, and is cleaned up on unmount or project change.
 * `refresh` must return a promise.
 */
export default function useProcessLive(projectId, refresh, { active = false, intervalMs = 8000 } = {}) {
  const refreshRef = useRef(refresh);
  const inflight = useRef(null);

  useEffect(() => {
    refreshRef.current = refresh;
  });

  // Single-flight: a refresh requested while one is running reuses the running one.
  const run = useRef(() => {
    if (inflight.current) return inflight.current;
    inflight.current = Promise.resolve()
      .then(() => refreshRef.current())
      .catch(() => {
        /* keep the last known list; the next trigger retries */
      })
      .finally(() => {
        inflight.current = null;
      });
    return inflight.current;
  });

  useEffect(() => {
    if (!projectId) return undefined;
    const onEvent = (e) => {
      const pid = e?.detail?.project_id;
      if (!pid || pid === projectId) run.current();
    };
    window.addEventListener(PROCESS_EVENT, onEvent);
    return () => window.removeEventListener(PROCESS_EVENT, onEvent);
  }, [projectId]);

  useEffect(() => {
    if (!projectId || !active) return undefined;
    let stopped = false;
    let timer = null;
    const tick = async () => {
      if (stopped) return;
      if (!document.hidden) await run.current();
      if (!stopped) timer = setTimeout(tick, intervalMs);
    };
    timer = setTimeout(tick, intervalMs);
    const onVisible = () => {
      if (!document.hidden && !stopped) run.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [projectId, active, intervalMs]);
}
