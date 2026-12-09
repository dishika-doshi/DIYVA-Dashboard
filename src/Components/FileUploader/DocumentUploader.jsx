import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { AlertTriangle, CheckCircle2, FileText, Loader2, UploadCloud, X } from "lucide-react";
import { backendUrl } from "../../Utils/constant";

// Adds project documents to the local mock store; returned file IDs are handed to
// the extraction screen so they can be selected for processing.

export const ALLOWED_TYPES = [
  ".csv", ".dwg", ".gif", ".jpeg", ".jpg", ".pdf", ".png", ".webp", ".xls", ".xlsx", ".zip", ".txt",
];
const MIN_NOTE_LENGTH = 10;

const extOf = (name) => {
  const i = name.lastIndexOf(".");
  return i < 0 ? "" : name.slice(i).toLowerCase();
};
export const isAllowedType = (name) => ALLOWED_TYPES.includes(extOf(name));
export const formatSize = (n) =>
  n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;

async function readJson(res) {
  return res.json().catch(() => ({}));
}

// `fill`: lives inside a fixed-size card (Extraction page). The card never grows when files are queued:
// the drop area shrinks to a strip, the file list scrolls on its own and the Upload bar stays pinned.
export default function DocumentUploader({ projectId, onUploaded, compact = false, fill = false }) {
  const [pending, setPending] = useState([]);
  const [existingNames, setExistingNames] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [namesError, setNamesError] = useState("");
  const inputRef = useRef(null);

  // Names already stored for this project, to flag duplicates (which then need a note).
  const loadExisting = useCallback(async () => {
    if (!projectId) return;
    try {
      const res = await fetch(`${backendUrl}/project/${projectId}/companies`);
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not load existing files");
      const projectData = Object.values(json.data || {})[0] || {};
      const names = Object.values(projectData)
        .flatMap((files) => (Array.isArray(files) ? files : []))
        .map((f) => f.filename)
        .filter(Boolean);
      setExistingNames(names);
      setNamesError("");
    } catch (e) {
      setNamesError(e.message);
    }
  }, [projectId]);

  useEffect(() => {
    loadExisting();
  }, [loadExisting]);

  const addFiles = useCallback(
    async (fileList) => {
      const incoming = [];
      for (const file of Array.from(fileList)) {
        if (extOf(file.name) === ".zip") {
          try {
            const { default: JSZip } = await import("jszip");
            const zip = await new JSZip().loadAsync(file);
            for (const [name, entry] of Object.entries(zip.files)) {
              if (entry.dir) continue;
              const blob = await entry.async("blob");
              incoming.push(new File([blob], name.split("/").pop(), { type: blob.type }));
            }
          } catch {
            toast.error(`Could not open ${file.name}. Is it a valid zip?`);
          }
        } else {
          incoming.push(file);
        }
      }
      setPending((prev) => {
        const have = new Set(prev.map((p) => `${p.name}-${p.file.size}`));
        const added = incoming
          .filter((f) => !have.has(`${f.name}-${f.size}`))
          .map((f) => ({
            id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 8)}`,
            file: f,
            name: f.name,
            allowed: isAllowedType(f.name),
            isDuplicate: existingNames.includes(f.name),
            notes: "",
            status: "ready",
            error: "",
          }));
        return [...prev, ...added];
      });
    },
    [existingNames]
  );

  const allowed = useMemo(() => pending.filter((p) => p.allowed), [pending]);
  const notesValid = allowed
    .filter((p) => p.isDuplicate)
    .every((p) => (p.notes || "").trim().length >= MIN_NOTE_LENGTH);

  const upload = async () => {
    if (allowed.length === 0) return toast.warning("There are no valid files to upload.");
    if (!notesValid) {
      return toast.error(`Add a note (at least ${MIN_NOTE_LENGTH} characters) for each duplicate file.`);
    }
    setUploading(true);
    setPending((prev) => prev.map((p) => (p.allowed ? { ...p, status: "uploading", error: "" } : p)));

    const form = new FormData();
    form.append("project_id", projectId);
    allowed.forEach((p) => form.append("supporting_files", p.file));
    const notes = {};
    allowed.forEach((p) => {
      if (p.isDuplicate && p.notes) notes[p.name] = p.notes.trim();
    });
    if (Object.keys(notes).length) form.append("notes", JSON.stringify(notes));

    try {
      const res = await fetch(`${backendUrl}/project/upload-initial-project-file`, { method: "POST", body: form });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.message || `Server responded with ${res.status}`);

      const ok = data.successful_uploads || [];
      const failed = data.failed_uploads || [];
      const okNames = new Set(ok.map((u) => u.filename));

      setPending((prev) =>
        prev
          .filter((p) => !okNames.has(p.name))
          .map((p) => {
            const f = failed.find((x) => x.filename === p.name);
            return f ? { ...p, status: "failed", error: f.error || "Upload failed" } : p;
          })
      );
      if (failed.length) toast.error(`${failed.length} file(s) failed to upload.`);
      if (ok.length) {
        toast.success(`Uploaded ${ok.length} file(s).`);
        setExistingNames((prev) => [...ok.map((u) => u.filename), ...prev]);
        onUploaded?.(ok.map((u) => u.file_id).filter(Boolean), ok);
      }
    } catch (e) {
      setPending((prev) =>
        prev.map((p) => (p.status === "uploading" ? { ...p, status: "failed", error: e.message } : p))
      );
      toast.error(`Upload failed: ${e.message}`);
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  };

  return (
    <div className={fill ? "pf-up" : "dx-card"} style={fill ? undefined : { padding: compact ? 10 : 20, flexShrink: 0 }}>
      {fill && (
        <div className="pf-card-head" style={{ padding: "0 0 2px" }}>
          <h3>Upload documents</h3>
          {pending.length > 0 && <span className="pf-count">{pending.length}</span>}
        </div>
      )}
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose files to upload"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
        onDrop={onDrop}
        className={fill ? "pf-drop" : undefined}
        style={{
          border: `2px dashed ${dragActive ? "var(--brand)" : "var(--line)"}`,
          background: dragActive ? "var(--brand-soft, rgba(var(--brand-rgb), .07))" : "transparent",
          borderRadius: 14, padding: compact ? "10px 16px" : 28, textAlign: "center", cursor: "pointer",
          ...(compact ? { display: "flex", alignItems: "center", justifyContent: "center", gap: 14, flexWrap: "wrap" } : {}),
          ...(fill
            ? pending.length > 0
              ? { flex: "0 0 auto", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "center", gap: 14, flexWrap: "wrap" }
              : { flex: 1, minHeight: 150, padding: 24, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }
            : {}),
        }}
      >
        <UploadCloud className={fill && !pending.length ? "pf-drop-icon" : undefined} size={fill ? (pending.length ? 24 : 36) : compact ? 24 : 30} style={{ color: "var(--brand)", margin: compact || fill ? 0 : "0 auto 6px", display: "block", flexShrink: 0 }} />
        <div>
          <div style={{ fontWeight: 700, color: "var(--text)" }}>Drop documents here or click to browse</div>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: compact ? 2 : 4 }}>
            {ALLOWED_TYPES.join("  ")} — zip files are unpacked automatically
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
        />
      </div>

      {namesError && (
        <div style={{ fontSize: 12, color: "var(--warn)", marginTop: 8 }}>
          Duplicate detection is unavailable ({namesError}).{" "}
          <button className="dx-btn dx-btn-ghost dx-btn-sm" onClick={loadExisting}>Retry</button>
        </div>
      )}

      {pending.length > 0 && (
        <div style={fill ? { display: "flex", flexDirection: "column", flex: 1, minHeight: 0, gap: 10 } : { marginTop: 14, display: "grid", gap: 8 }}>
          <div className={fill ? "pf-up-list thin-scroll" : undefined} style={fill ? undefined : { display: "contents" }}>
          {pending.map((p) => (
            <div key={p.id} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <FileText size={16} style={{ color: "var(--text-3)", flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={p.name}>{p.name}</div>
                  <div style={{ fontSize: 11, color: "var(--text-3)" }}>{formatSize(p.file.size)}</div>
                </div>
                {p.status === "uploading" && <Loader2 size={16} className="tw-animate-spin" />}
                {p.status === "failed" && <AlertTriangle size={16} style={{ color: "var(--bad)" }} />}
                {p.status === "ready" && p.allowed && <CheckCircle2 size={16} style={{ color: "var(--ok)" }} />}
                {!uploading && (
                  <button
                    aria-label={`Remove ${p.name}`}
                    onClick={() => setPending((prev) => prev.filter((x) => x.id !== p.id))}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-3)" }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              {!p.allowed && <div style={{ fontSize: 12, color: "var(--bad)", marginTop: 6 }}>This file type is not allowed and will be skipped.</div>}
              {p.error && <div style={{ fontSize: 12, color: "var(--bad)", marginTop: 6 }}>{p.error}</div>}
              {p.allowed && p.isDuplicate && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 12, color: "var(--warn)", marginBottom: 4 }}>
                    A file with this name already exists. Say what changed (at least {MIN_NOTE_LENGTH} characters).
                  </div>
                  <input
                    className="dx-input"
                    style={{ width: "100%" }}
                    value={p.notes}
                    disabled={uploading}
                    placeholder="e.g. Revised drawing after client comments"
                    onChange={(e) =>
                      setPending((prev) => prev.map((x) => (x.id === p.id ? { ...x, notes: e.target.value } : x)))
                    }
                  />
                </div>
              )}
            </div>
          ))}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexShrink: 0 }}>
            <button className="dx-btn dx-btn-ghost dx-btn-sm" disabled={uploading} onClick={() => setPending([])}>Clear</button>
            <button className="dx-btn dx-btn-primary dx-btn-sm" disabled={uploading || allowed.length === 0 || !notesValid} onClick={upload}>
              {uploading ? <Loader2 size={14} className="tw-animate-spin" /> : <UploadCloud size={14} />}
              Upload {allowed.length} file{allowed.length === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
