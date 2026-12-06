import { useCallback, useEffect, useState } from "react";
import { listProcesses } from "../../Services/workflowApi";
import useProcessLive from "../../hooks/useProcessLive";

// Processed documents of a project. Stays current through socket events and,
// while a document is processing, controlled polling (see useProcessLive).
export function useProcesses(projectId) {
  const [processes, setProcesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError("");
    try {
      setProcesses(await listProcesses(projectId));
    } catch (e) {
      setError(e.message || "Could not load documents.");
      setProcesses([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // Background refresh: no loading flash, keeps the last list if the request fails.
  const refreshQuietly = useCallback(async () => {
    const rows = await listProcesses(projectId);
    setProcesses(rows);
    setError("");
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  useProcessLive(projectId, refreshQuietly, {
    active: processes.some((p) => p.status === "processing"),
  });

  return { processes, loading, error, reload: load };
}
