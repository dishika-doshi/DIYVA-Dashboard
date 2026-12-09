import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams, useNavigate } from "react-router-dom";
import { useRecoilState } from "recoil";
import { FileSearch, FolderOpen } from "lucide-react";
import ProcessFiles from "../../Components/projects/ProcessFiles";
import DocumentUploader from "../../Components/FileUploader/DocumentUploader";
import SummaryDrawer from "../../Components/Shared/SummaryDrawer";
import { activeProjectAtom } from "../../State/workflow";
import ProjectSelect from "./ProjectSelect";

// /extraction                      -> no project chosen yet: pick one from the dropdown
// /projects/:projectId/extraction  -> the working screen
//   1. upload documents            (DocumentUploader -> /project/upload-initial-project-file), half-width card beside Available Files
//   2. start extraction + follow status   (ProcessFiles, live via Socket.IO and polling)
//   3. read-only summary of what was extracted (Summary button on each row)
//   4. "View" opens the full-page QRF form (/projects/:projectId/qrf/:processId) for verification + approval
export default function ExtractionPage() {
  const { projectId: routeProjectId } = useParams();
  const navigate = useNavigate();
  const [active, setActive] = useRecoilState(activeProjectAtom);
  const [refreshKey, setRefreshKey] = useState(0);
  const [incomingFileIds, setIncomingFileIds] = useState([]);
  const [summaryOf, setSummaryOf] = useState(null);

  const projectId = routeProjectId || null;

  useEffect(() => {
    if (projectId && active?.id !== projectId) setActive({ id: projectId, name: "" });
  }, [projectId, active?.id, setActive]);

  const onUploaded = useCallback((fileIds) => {
    setIncomingFileIds(fileIds);
    setRefreshKey((k) => k + 1);
  }, []);

  // The sidebar opens /extraction; continue with the project chosen earlier, if any.
  if (!projectId && active?.id) return <Navigate to={`/projects/${active.id}/extraction`} replace />;

  const choose = (project) => {
    setActive({ id: project.project_id, name: project.project_name || "Untitled project" });
    navigate(`/projects/${project.project_id}/extraction`);
  };

  return (
    <div className="extraction-page">
      <div className="page-hero extraction-head">
        <span className="ph-tile"><FileSearch size={22} /></span>
        <div className="ph-titles">
          <span className="ph-eyebrow">Engineering workflow</span>
          <h1>Extraction &amp; verification</h1>
          <span className="ph-sub">Upload documents, let the AI agents extract them, then verify every field.</span>
        </div>
        <ProjectSelect value={projectId} onChange={choose} />
      </div>

      {projectId ? (
        <>
          <div className="extraction-work">
            <ProcessFiles
              projectId={projectId}
              refreshKey={refreshKey}
              incomingFileIds={incomingFileIds}
              onOpenSummary={setSummaryOf}
              uploader={<DocumentUploader projectId={projectId} onUploaded={onUploaded} fill />}
            />
          </div>

          <SummaryDrawer
            process={summaryOf}
            onClose={() => setSummaryOf(null)}
            onOpenReview={() => {
              const id = summaryOf?.process_id;
              setSummaryOf(null);
              if (id) navigate(`/projects/${projectId}/qrf/${id}`);
            }}
          />
        </>
      ) : (
        <div className="dx-card extraction-empty">
          <FolderOpen size={38} />
          <h2>Select a project to begin</h2>
          <p>Choose a project from the dropdown above to upload documents, follow extraction progress and verify the extracted data.</p>
        </div>
      )}
    </div>
  );
}
