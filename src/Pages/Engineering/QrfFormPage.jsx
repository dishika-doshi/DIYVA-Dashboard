import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useRecoilValue } from "recoil";
import _ from "lodash";
import { toast } from "react-toastify";
import DynamicForm from "../../Components/Forms/DynamicForm";
import HumanVerification from "../../Components/Forms/HumanVerification";
import { backendUrl } from "../../Utils/constant";
import { listProcesses } from "../../Services/workflowApi";
import { generateExcel } from "../../Utils/qrfExcel";
import { diffFields, normalizeQrfData } from "../../Utils/qrfReview";
import { userAccountState, userDetailsState, userIdState, userRoleState } from "../../State/User";
import { useActiveProject } from "./useActiveProject";
import { LoadState } from "./Bits";

// /projects/:projectId/qrf/:processId[?version=N]
// The extracted QRF opened as a full-page form: review, edit, save and approve.
// (Previously this was a popup on the extraction screen.)

const draftStore = (projectId) => {
  const key = `diyva.drafts.${projectId}`;
  const read = () => {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "{}");
    } catch {
      return {};
    }
  };
  const write = (value) => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable or full: drafts stay in memory only */
    }
  };
  return {
    // A draft is dropped once a newer revision of its document exists, so it can never overwrite it.
    get(processId, version) {
      const st = read();
      if (st.versions?.[processId] !== undefined && st.versions[processId] !== version) {
        delete st.drafts?.[processId];
        delete st.versions[processId];
        write(st);
        return null;
      }
      return st.drafts?.[processId] || null;
    },
    set(processId, version, data) {
      const st = read();
      write({ drafts: { ...(st.drafts || {}), [processId]: data }, versions: { ...(st.versions || {}), [processId]: version } });
    },
    clear(processId) {
      const st = read();
      delete st.drafts?.[processId];
      delete st.versions?.[processId];
      write(st);
    },
  };
};

export default function QrfFormPage() {
  const { projectId, processId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { select, projectId: activeId } = useActiveProject();
  const token = localStorage.getItem("token");
  const userRole = useRecoilValue(userRoleState);
  const userAccount = useRecoilValue(userAccountState);
  const userId = useRecoilValue(userIdState);
  const userDetails = useRecoilValue(userDetailsState);
  const isReadOnlyRole = userRole === "customer" || userRole === "employee" || userAccount?.account_type === "customer";
  const wantedVersion = searchParams.get("version");

  const drafts = useMemo(() => draftStore(projectId), [projectId]);

  const [state, setState] = useState({ loading: true, error: "", row: null });
  const [selected, setSelected] = useState(null); // the revision being shown
  const [originalData, setOriginalData] = useState(null);
  const [editedData, setEditedData] = useState(null);
  const [stage, setStage] = useState("editing"); // editing | reviewing
  const [changes, setChanges] = useState([]);
  const [notes, setNotes] = useState({});
  const [approveAfterSave, setApproveAfterSave] = useState(false);
  const [saving, setSaving] = useState(false);

  // Keep the shared "active project" in step with the URL.
  useEffect(() => {
    if (projectId && activeId !== projectId) select({ project_id: projectId, project_name: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const rows = await listProcesses(projectId);
      const row = rows.find((r) => r.process_id === processId);
      if (!row) throw new Error("This document no longer exists. It may have been deleted.");
      const rev = (wantedVersion && row.revisions?.find((v) => String(v.version) === wantedVersion)) || row;
      const normalized = normalizeQrfData(rev.process_json);
      setSelected(rev);
      setOriginalData(normalized);
      setEditedData(drafts.get(rev.process_id, rev.version) || normalized);
      setStage("editing");
      setChanges([]);
      setNotes({});
      setState({ loading: false, error: "", row });
    } catch (e) {
      setState({ loading: false, error: e.message || "Could not load this document.", row: null });
    }
  }, [projectId, processId, wantedVersion, drafts]);

  useEffect(() => {
    load();
  }, [load]);

  const goBack = useCallback(() => {
    if (location.key !== "default") navigate(-1);
    else navigate(`/projects/${projectId}/extraction`);
  }, [location.key, navigate, projectId]);

  // Only the newest, unapproved revision can be edited, and only by roles allowed to verify.
  const editable = !!selected && !isReadOnlyRole && selected.status === "pending_verification" && selected.version === state.row?.version;

  // Warn before leaving the page with edits that have not been saved.
  const hasUnsavedEdits = !!(editedData && originalData && !_.isEqual(editedData, originalData));
  useEffect(() => {
    if (!hasUnsavedEdits) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedEdits]);

  const handleFormSubmit = (data, options = { approve: false }) => {
    setApproveAfterSave(options.approve || false);
    setEditedData(data);
    drafts.set(selected.process_id, selected.version, data);
    setChanges(diffFields(originalData, data));
    setNotes({});
    setStage("reviewing");
  };

  // Re-reads the document from the server so a save/approval never overwrites a revision
  // someone else changed or already approved while this one was open.
  const fetchCurrentRevision = async (process) => {
    const latest = (await listProcesses(projectId)).find((x) => x.process_id === process.process_id);
    if (!latest) throw new Error("This document no longer exists. Go back and refresh the list.");
    if (latest.version !== process.version) {
      throw new Error(`A newer revision (v${latest.version}) exists. Reload this page to open the latest revision.`);
    }
    if (latest.status === "approved") throw new Error("This revision has already been approved.");
    if (latest.status !== "pending_verification") {
      throw new Error(`This document is "${String(latest.status).replaceAll("_", " ")}" and cannot be edited now.`);
    }
    return latest;
  };

  const approve = async (id) => {
    if (isReadOnlyRole) throw new Error("Your role cannot approve QRF data.");
    const res = await fetch(`${backendUrl}/project/approve-process-file/${projectId}/${id}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Failed to approve process file.");
    return data;
  };

  const handleVerifyConfirm = async () => {
    if (!selected || saving) return;
    if (isReadOnlyRole) {
      toast.error("Your role can view QRF data but cannot save or approve changes.");
      return;
    }
    if (changes.some((c) => (notes[c.path] || "").trim().length < 10)) {
      toast.error("Add a note of at least 10 characters for every changed value.");
      return;
    }


    setSaving(true);
    let changesSaved = false;
    try {
      await fetchCurrentRevision(selected);
      if (changes.length === 0 && approveAfterSave) {
        await approve(selected.process_id);
        toast.success("Process approved successfully!");
      } else {
        const comment_json = {
          comments: changes.map((change) => ({
            path: change.path,
            note: notes[change.path],
            from: change.from,
            to: change.to,
            timestamp: new Date().toISOString(),
            user_id: userId,
            user_name: [userDetails?.first_name, userDetails?.last_name].filter(Boolean).join(" ") || userDetails?.email || undefined,
          })),
          summary: "Human verification changes submitted.",
        };
        const res = await fetch(`${backendUrl}/project/update-process-file`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            process_id: selected.process_id,
            project_id: projectId,
            process_type: selected.process_type,
            process_json: editedData,
            comment_json,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Failed to save process file.");

        // Confirm the save actually persisted, and follow the revision the server now holds.
        const saved = (await listProcesses(projectId)).find((x) => x.process_id === selected.process_id);
        // Only reject a save that visibly did nothing; the server may legitimately reshape the saved JSON.
        if (!saved || _.isEqual(normalizeQrfData(saved.process_json), normalizeQrfData(originalData))) {
          throw new Error("The server did not store your changes. Nothing was approved; please retry.");
        }
        changesSaved = true;
        setSelected(saved);
        if (approveAfterSave) {
          await approve(saved.process_id);
          toast.success("Process saved and approved successfully!");
        } else {
          toast.success("Process saved successfully!");
        }
      }
      drafts.clear(selected.process_id);
      setOriginalData(editedData); // nothing left unsaved, so leaving the page does not warn
      goBack();
    } catch (err) {
      console.error("Error processing file:", err);
      if (changesSaved && approveAfterSave) {
        // Edits are stored; only approval failed. Keep the page open so Approve retries without re-saving.
        setChanges([]);
        setOriginalData(editedData);
        toast.error(`Your changes were saved, but approval failed: ${err.message}. Press Approve to retry.`);
      } else {
        toast.error(`An error occurred: ${err.message}`);
      }
    } finally {
      setSaving(false);
    }
  };

  if (state.loading || state.error) {
    return (
      <div style={{ padding: 24 }}>
        <LoadState loading={state.loading} error={state.error} onRetry={load} />
      </div>
    );
  }

  return (
    <div style={{ flex: 1, minHeight: 0, position: "relative", background: "var(--surface)" }}>
      <div style={{ position: "absolute", inset: 0 }}>
        <DynamicForm
          key={`${selected.process_id}-${selected.version}`}
          selectedProcess={selected}
          processType={selected.process_type}
          initialData={editedData}
          onSubmit={handleFormSubmit}
          readOnly={editable /* DynamicForm inverts this: true = editable form */}
          loadProcesses={load}
          onClose={goBack}
          onDownload={generateExcel}
        />
      </div>

      {stage === "reviewing" && (
        <HumanVerification
          changes={changes}
          notes={notes}
          onNoteChange={(path, value) => setNotes((prev) => ({ ...prev, [path]: value }))}
          onConfirm={handleVerifyConfirm}
          onCancel={() => setStage("editing")}
          creating={saving}
          onBack={() => setStage("editing")}
          editedData={editedData}
          approveAfterSave={approveAfterSave}
        />
      )}
    </div>
  );
}
