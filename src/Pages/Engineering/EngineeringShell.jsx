import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import ProjectPicker from "./ProjectPicker";
import ProjectSelect from "./ProjectSelect";
import { ShellRefreshContext } from "./ShellRefresh";
import { useActiveProject } from "./useActiveProject";

// Common frame for every engineering screen (QRF, Wind, Purlin & Girt): the shared page hero with the
// project dropdown and Refresh button, and the project picker when no project is selected yet.
// `children` receives the active project id.
export default function EngineeringShell({ title, icon: Icon, description, children }) {
  const { projectId, select } = useActiveProject();
  const [refresh, setRefresh] = useState(null); // { run, busy } registered by the screen via useShellRefresh
  const [action, setAction] = useState(null); // { label, icon, run } registered via useShellAction
  const ctx = useMemo(() => ({ set: setRefresh, setAction }), []);

  return (
    <ShellRefreshContext.Provider value={ctx}>
      <div className="eng-page">
        <div className="page-hero eng-hero">
          <span className="ph-tile">{Icon && <Icon size={22} />}</span>
          <div className="ph-titles">
            <span className="ph-eyebrow">Engineering workflow</span>
            <h1>{title}</h1>
            <span className="ph-sub">{description}</span>
          </div>
          <ProjectSelect value={projectId} onChange={select} />
          {projectId && action && (
            <button type="button" className="hero-btn hero-btn--primary" onClick={action.run} disabled={action.disabled}>
              {action.icon && <action.icon size={15} />} {action.label}
            </button>
          )}
          {projectId && refresh && (
            <button type="button" className="hero-btn" onClick={refresh.run} disabled={refresh.busy}>
              <RefreshCw size={15} className={refresh.busy ? "tw-animate-spin" : ""} /> Refresh
            </button>
          )}
        </div>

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
    </ShellRefreshContext.Provider>
  );
}
