import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useRecoilState } from "recoil";
import { ArrowLeft, FileSearch, AlertTriangle } from "lucide-react";
import ProcessFiles from "../../Components/projects/ProcessFiles";
import FileUploader from "../../Components/FileUploader/FileUploader";
import { activeProjectAtom } from "../../State/workflow";
import { getProject } from "../../Services/workflowApi";

// /projects/:projectId/extraction
//   1. Upload documents (real uploader -> POST /project/upload-initial-project-file)
//   2. Uploaded file ids are handed to the extraction list, pre-selected for processing
//   3. Extraction status, summary, human verification and approval (ProcessFiles)
export default function ExtractionPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [active, setActive] = useRecoilState(activeProjectAtom);
  const [projectError, setProjectError] = useState("");
  const [uploadSignal, setUploadSignal] = useState(null);

  // Confirm the project with the backend and keep the shared selection correct.
  useEffect(() => {
    if (!projectId) return undefined;
    let cancelled = false;
    setProjectError("");
    getProject(projectId)
      .then((p) => {
        if (cancelled) return;
        setActive({ id: projectId, name: p?.project_name || "Untitled project" });
      })
      .catch((e) => {
        if (cancelled) return;
        setProjectError(e.status === 404 || e.status === 403 ? "This project isn't available to you." : e.message);
        if (e.status === 404 || e.status === 403) setActive(null);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, setActive]);

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={() => navigate("/extraction")}>
          <ArrowLeft size={14} /> Projects
        </button>
        <FileSearch size={20} color="var(--brand)" />
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "var(--text)" }}>Extraction &amp; verification</h1>
        {active?.id === projectId && active?.name && <span className="dx-chip">{active.name}</span>}
      </div>

      {projectError ? (
        <div className="dx-card" role="alert" style={{ padding: 28, textAlign: "center" }}>
          <AlertTriangle size={30} color="var(--bad)" style={{ margin: "0 auto 8px" }} />
          <div style={{ color: "var(--text)", fontWeight: 700, marginBottom: 12 }}>{projectError}</div>
          <button className="dx-btn dx-btn-primary" onClick={() => navigate("/extraction")}>Choose another project</button>
        </div>
      ) : (
        // key={projectId}: switching project remounts everything, so one project's files,
        // selections and processes can never show under another.
        <div key={projectId} style={{ display: "grid", gap: 16 }}>
          <FileUploader
            projectId={projectId}
            onUploaded={(files) =>
              setUploadSignal({ nonce: Date.now(), fileIds: files.map((f) => f.file_id).filter(Boolean) })
            }
          />
          <ProcessFiles projectId={projectId} uploadSignal={uploadSignal} />
        </div>
      )}
    </div>
  );
}
