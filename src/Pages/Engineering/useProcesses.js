import { useCallback, useEffect, useState } from "react";
import { listProcesses } from "../../Services/workflowApi";
import { useLiveProcesses } from "../../hooks/useLiveProcesses";

export function useProcesses(projectId) {
  const [processes, setProcesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError("");
    try {
      const rows = await listProcesses(projectId);
      setProcesses(Array.isArray(rows) ? rows.filter((row) => row && typeof row === "object") : []);
    } catch (e) {
      setError(e.message || "Could not load documents.");
      setProcesses([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  // Quiet refresh driven by Socket.IO events and polling while documents are processing.
  const quietRefresh = useCallback(async () => {
    try {
      const rows = await listProcesses(projectId);
      setProcesses(Array.isArray(rows) ? rows.filter((row) => row && typeof row === "object") : []);
      setError("");
    } catch {
      /* keep the last good list */
    }
  }, [projectId]);

  useLiveProcesses({ projectId, processes, refresh: quietRefresh });

  return { processes, loading, error, reload: load };
}
