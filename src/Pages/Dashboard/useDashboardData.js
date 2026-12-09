import { useCallback, useEffect, useState } from "react";
import { listProjects, listProcesses, listWindRuns, listPurlinRuns, listDesRuns, isCalculable } from "../../Services/workflowApi";

const RUN_BUCKET = (s) => (s === "completed" ? "completed" : s === "failed" || s === "timeout" || s === "error" ? "failed" : "running");
const DOC_BUCKET = (s) =>
  s === "approved" ? "approved" : s === "pending_verification" ? "pending" : s === "failed" || s === "error" ? "failed" : "processing";

const tally = (rows, bucket, keys) => {
  const out = Object.fromEntries(keys.map((k) => [k, 0]));
  rows.forEach((r) => { out[bucket(r.status)] += 1; });
  return out;
};

/**
 * Loads everything the dashboard summarises: projects, their processed documents and the
 * wind / purlin & girt / DES runs. Each project is fetched independently so one failing
 * request only blanks that project's numbers.
 */
export function useDashboardData() {
  const [state, setState] = useState({ loading: true, error: "", data: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const { items: projects } = await listProjects({ limit: 100 });

      const perProject = await Promise.all(
        projects.map(async (project) => {
          const id = project.project_id;
          const [docs, purlin, des] = await Promise.all([
            listProcesses(id).catch(() => []),
            listPurlinRuns(id).catch(() => []),
            listDesRuns(id).catch(() => []),
          ]);
          const wind = (
            await Promise.all(docs.filter(isCalculable).map((d) => listWindRuns(d.process_id).catch(() => [])))
          ).flat();
          return { project, docs, wind, purlin, des };
        })
      );

      const docs = perProject.flatMap((p) => p.docs.map((d) => ({ ...d, _project: p.project })));
      const wind = perProject.flatMap((p) => p.wind);
      const purlin = perProject.flatMap((p) => p.purlin);
      const des = perProject.flatMap((p) => p.des);

      const statusCount = { active: 0, on_hold: 0, completed: 0, other: 0 };
      projects.forEach((p) => {
        const s = String(p.status || "").toLowerCase();
        if (s === "active" || s === "in_progress" || s === "ongoing") statusCount.active += 1;
        else if (s === "on_hold" || s === "hold") statusCount.on_hold += 1;
        else if (s === "completed" || s === "complete") statusCount.completed += 1;
        else statusCount.other += 1;
      });
      const avgProgress = projects.length
        ? Math.round(projects.reduce((a, p) => a + (Number(p.completion_percentage) || 0), 0) / projects.length)
        : 0;

      const docStatus = tally(docs, DOC_BUCKET, ["approved", "pending", "processing", "failed"]);
      const runKeys = ["completed", "running", "failed"];
      const runs = {
        wind: tally(wind, RUN_BUCKET, runKeys),
        purlin: tally(purlin, RUN_BUCKET, runKeys),
        des: tally(des, RUN_BUCKET, runKeys),
      };

      setState({
        loading: false,
        error: "",
        data: {
          projects,
          statusCount,
          avgProgress,
          docs,
          docStatus,
          qrfReady: docs.filter(isCalculable).length,
          counts: { wind: wind.length, purlin: purlin.length, des: des.length },
          runs,
          // Anything a person should look at next, most urgent first.
          attention: [
            ...docs.filter((d) => DOC_BUCKET(d.status) === "pending").map((d) => ({
              kind: "review", tone: "warn", title: `Verify ${String(d.process_type || "document").toUpperCase()} data`,
              meta: d._project.project_name, to: `/projects/${d._project.project_id}/extraction`, project: d._project,
            })),
            ...docs.filter((d) => DOC_BUCKET(d.status) === "failed").map((d) => ({
              kind: "failed", tone: "bad", title: "Extraction failed",
              meta: d._project.project_name, to: `/projects/${d._project.project_id}/extraction`, project: d._project,
            })),
            ...projects.filter((p) => String(p.status).toLowerCase() === "on_hold").map((p) => ({
              kind: "hold", tone: "warn", title: "Project on hold", meta: p.project_name, to: `/projects/${p.project_id}`, project: p,
            })),
          ],
        },
      });
    } catch (e) {
      setState({ loading: false, error: e?.message || "Could not load the dashboard.", data: null });
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}
