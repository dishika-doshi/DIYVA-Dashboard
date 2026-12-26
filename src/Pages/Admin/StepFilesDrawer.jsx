import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, File, FileArchive, FileImage, FileSpreadsheet, FileText, FolderOpen, Lock, Video } from "lucide-react";
import { Drawer, ErrorState } from "../../Components/Admin/AdminUI";
import { EmptyState } from "../../Components/Shared/ListUI";
import DocumentUploader from "../../Components/FileUploader/DocumentUploader";
import { useAsync } from "../../hooks/useAdminData";
import { listStepFiles } from "../../Services/stepsApi";
import { plural, shortDate } from "../../Utils/adminFormat";

const KINDS = [
  [/\.(pdf|docx?|txt)$/i, FileText, "bad"], [/\.(xlsx?|csv)$/i, FileSpreadsheet, "ok"], [/\.(zip|rar|7z)$/i, FileArchive, "warn"],
  [/\.(png|jpe?g|webp|svg)$/i, FileImage, "brand"], [/\.(mp4|mov|webm)$/i, Video, "accent"],
];
const kindOf = (name) => KINDS.find(([rx]) => rx.test(name)) || [null, File, "muted"];

export default function StepFilesDrawer({ open, onClose, projectId, canUpload }) {
  return (
    <Drawer open={open} onClose={onClose} icon={FolderOpen} title="Step files" text="Documents shared on this project">
      <Files projectId={projectId} canUpload={canUpload} />
    </Drawer>
  );
}

function Files({ projectId, canUpload }) {
  const { data, loading, error, reload } = useAsync(() => listStepFiles(projectId), [projectId]);
  const [department, setDepartment] = useState("All");
  const files = data || [];
  const departments = ["All", ...new Set(files.map((f) => f.department_name).filter(Boolean))];
  const shown = files.filter((f) => department === "All" || f.department_name === department);

  return (
    <>
      {departments.length > 2 && (
        <div className="ad-tags" role="group" aria-label="Filter by department" style={{ marginBottom: 14 }}>
          {departments.map((d) => <button key={d} type="button" aria-pressed={department === d} className={`dx-chip${department === d ? "" : " dx-chip-muted"}`} onClick={() => setDepartment(d)}>{d}</button>)}
        </div>
      )}
      {loading && !data && [1, 2, 3].map((i) => <div key={i} className="ad-skel" style={{ height: 66, marginBottom: 10 }} />)}
      {error && <ErrorState title="Files didn't load" message={error} onRetry={reload} />}
      {data && !shown.length && <EmptyState icon={FolderOpen} title="No files yet" text="Uploaded documents appear here." />}
      <ul className="ad-list" aria-label={plural(shown.length, "file")}>
        <AnimatePresence initial={false}>
          {shown.map((f) => {
            const [, Icon, tone] = f.restricted ? [null, Lock, "muted"] : kindOf(f.filename);
            return (
              <motion.li key={f.file_id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="ad-item" style={f.restricted ? { opacity: 0.6 } : undefined}>
                <span className={`ad-tile t-${tone}`} style={{ width: 42, height: 42 }}><Icon size={20} /></span>
                <div className="ad-item-body">
                  <div className="ad-item-title">{f.filename}</div>
                  <div className="ad-item-sub">{f.restricted ? "Your department can't open this file" : `${f.file_size} MB · ${f.upload_user_details?.name || "Unknown"} · ${shortDate(f.created_at)}`}</div>
                  {f.department_name && <span className="dx-chip dx-chip-muted" style={{ marginTop: 6, height: 22 }}>{f.department_name}</span>}
                </div>
                {f.file_url && !f.restricted && <a className="ad-icon-btn" href={f.file_url} target="_blank" rel="noreferrer" aria-label={`Open ${f.filename}`}><Download size={17} /></a>}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {canUpload && <div style={{ marginTop: 20 }}><DocumentUploader projectId={projectId} compact onUploaded={reload} /></div>}
    </>
  );
}
