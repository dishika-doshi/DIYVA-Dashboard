import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import PageBar from "../../Components/Shared/PageBar";
import ProjectPicker from "./ProjectPicker";
import ProjectSelect from "./ProjectSelect";
import { ShellRefreshContext } from "./ShellRefresh";
import { useActiveProject } from "./useActiveProject";

// Common frame for every engineering screen (QRF, Wind, Purlin & Girt): the shared page heading with the
// project dropdown and Refresh button, and the project picker when no project is selected yet.
// `children` receives the active project id.
export default function EngineeringShell({ title, icon: Icon, description, children }) {
  const { projectId, select } = useActiveProject();
  const [refresh, setRefresh] = useState(null); // { run, busy } registered by the screen via useShellRefresh
  const [action, setAction] = useState(null); // { label, icon, run } registered via useShellAction
  const ctx = useMemo(() => ({ set: setRefresh, setAction }), []);

  return (
    <ShellRefreshContext.Provider value={ctx}>
      <div className="eng-page fit-page">
        <PageBar icon={Icon} title={title} text={description}>
          <ProjectSelect value={projectId} onChange={select} />
          {projectId && action && (
            <button type="button" className="ad-brass" onClick={action.run} disabled={action.disabled}>
              {action.icon && <action.icon size={15} />} {action.label}
            </button>
          )}
          {projectId && refresh && (
            <button type="button" className="ad-glass" onClick={refresh.run} disabled={refresh.busy}>
              <RefreshCw size={15} className={refresh.busy ? "tw-animate-spin" : ""} /> Refresh
            </button>
          )}
        </PageBar>

        <div className="fit-scroll">
          {projectId ? (
            children(projectId)
          ) : (
            <>
              <p style={{ color: "var(--text-2)", fontSize: 14, margin: 0 }}>
                Select a project to continue. Your selection is shared across all engineering screens.
              </p>
              <ProjectPicker onSelect={select} />
            </>
          )}
        </div>
      </div>
    </ShellRefreshContext.Provider>
  );
}
