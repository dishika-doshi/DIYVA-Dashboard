import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useRecoilState } from "recoil";
import { ArrowLeft, FileSearch } from "lucide-react";
import ProcessFiles from "../../Components/projects/ProcessFiles";
import DocumentUploader from "../../Components/FileUploader/DocumentUploader";
import SummaryDrawer from "../../Components/Shared/SummaryDrawer";
import { activeProjectAtom } from "../../State/workflow";

// /projects/:projectId/extraction
//   1. upload documents            (DocumentUploader -> /project/upload-initial-project-file)
//   2. start extraction + follow status   (ProcessFiles, live via Socket.IO and polling)
//   3. read-only summary of what was extracted (Summary button on each row)
//   4. human verification + approval      (QRF screen / ProcessFiles review)
export default function ExtractionPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [active, setActive] = useRecoilState(activeProjectAtom);
  const [refreshKey, setRefreshKey] = useState(0);
  const [incomingFileIds, setIncomingFileIds] = useState([]);
  const [summaryOf, setSummaryOf] = useState(null);

  useEffect(() => {
    if (projectId && active?.id !== projectId) setActive({ id: projectId, name: "" });
  }, [projectId, active?.id, setActive]);

  const onUploaded = useCallback((fileIds) => {
    setIncomingFileIds(fileIds);
    setRefreshKey((k) => k + 1);
  }, []);

  const backToProjectPicker = () => {
    setActive(null);
    navigate("/extraction");
  };

  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", display: "grid", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={backToProjectPicker}>
          <ArrowLeft size={14} /> Projects
        </button>
        <FileSearch size={20} color="var(--brand)" />
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "var(--text)" }}>Extraction &amp; verification</h1>
        {active?.id === projectId && active?.name && <span className="dx-chip">{active.name}</span>}
      </div>

      <DocumentUploader projectId={projectId} onUploaded={onUploaded} />

      <ProcessFiles
        projectId={projectId}
        refreshKey={refreshKey}
        incomingFileIds={incomingFileIds}
        onOpenSummary={setSummaryOf}
      />

      <SummaryDrawer
        process={summaryOf}
        onClose={() => setSummaryOf(null)}
        onOpenReview={() => {
          const id = summaryOf?.process_id;
          setSummaryOf(null);
          if (id) navigate(`/projects/${projectId}/extraction?review=${id}`);
        }}
      />
    </div>
  );
}