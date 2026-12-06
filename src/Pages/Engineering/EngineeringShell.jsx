import { ArrowLeftRight } from "lucide-react";
import ProjectPicker from "./ProjectPicker";
import { useActiveProject } from "./useActiveProject";

// Common frame for every engineering screen: title, project bar, and the project
// picker when no project is selected yet. `children` receives the active project id.
export default function EngineeringShell({ title, icon: Icon, description, children }) {
  const { projectId, projectName, select, clear } = useActiveProject();

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <div
          style={{
            width: 40, height: 40, borderRadius: 12, display: "flex", alignItems: "center",
            justifyContent: "center", background: "linear-gradient(135deg,#0a6cff,#2ea0ff)",
          }}
        >
          {Icon && <Icon size={20} color="#fff" />}
        </div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: "var(--text)" }}>{title}</h1>
          <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 2 }}>{description}</div>
        </div>
        {projectId && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="dx-chip" title="Active project" style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {projectName}
            </span>
            <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={clear}>
              <ArrowLeftRight size={14} /> Change project
            </button>
          </div>
        )}
      </div>

      {projectId ? (
        children(projectId)
      ) : (
        <>
          <p style={{ color: "var(--text-2)", fontSize: 14, margin: "0 0 12px" }}>
            Select a project to continue. Your selection is shared across all engineering screens.
          </p>
          <ProjectPicker onSelect={select} />
        </>
      )}
    </div>
  );
}
