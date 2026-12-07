import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { FileSearch } from "lucide-react";
import ProjectPicker from "./ProjectPicker";
import { useActiveProject } from "./useActiveProject";

// /extraction — pick a project, then continue on /projects/:id/extraction.
export default function ExtractionHub() {
  const { projectId, select } = useActiveProject();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showProjectPicker = searchParams.get("selectProject") === "1";

  if (projectId && !showProjectPicker) return <Navigate to={`/projects/${projectId}/extraction`} replace />;

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 800, color: "var(--text)", display: "flex", gap: 10, alignItems: "center" }}>
        <FileSearch size={22} color="var(--brand)" /> Document Extraction
      </h1>
      <p style={{ color: "var(--text-3)", fontSize: 13, margin: "0 0 16px" }}>
        Upload documents, follow extraction progress, then review the extracted data. Select a project to begin.
      </p>
      <ProjectPicker
        onSelect={(p) => {
          select(p);
          navigate(`/projects/${p.project_id}/extraction`);
        }}
      />
    </div>
  );
}

