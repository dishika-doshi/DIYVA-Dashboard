import React, { useCallback, useEffect, useState, useRef } from "react";
import { listProcesses, listWindRuns, purlinPrerequisite, windPrerequisite, runId as runIdOf } from "../../Services/workflowApi";
import { useLiveProcesses } from "../../hooks/useLiveProcesses";
import { useRecoilState, useRecoilValue } from "recoil";
import {
    FileIcon,
    Loader2,
    Eye,
    X,
    Play,
    FileDown,
    MoreVertical,
    Share2,
    Trash2,
    History,
    Search,
} from "lucide-react";
import { backendUrl, file_server_url } from "../../Utils/constant";
import { toast } from "react-toastify";
import { AnimatePresence } from "framer-motion";
import ProcessHistoryModal from "./ProcessHistoryModal";
import ExtractionScreen from "./ExtractionScreen";
import "../../Styles/extraction.css";
import ConfirmDialog from "../Shared/ConfirmDialog";
import { generateExcel } from "../../Utils/qrfExcel";
import { formatDate } from "../../Utils/Functions/utils";
import _ from "lodash";
import { useLocation, useNavigate } from "react-router-dom";
import { userRoleState, userAccountState, userIdState } from "../../State/User";
import OutsideClickHandler from "../../hooks/OutsideClickHandler";
import { processListLoadingState } from "../../Services/process";
import { deleteProcess, deleteProjectFile } from "../../Services/projectApi";
import {
    submitQrfToStaad,
    getStaadJobStatus,
    downloadStaadResults,
} from "../../Services/staadApi";

export default function ProcessFiles({ projectId, refreshKey = 0, incomingFileIds, onOpenSummary, uploader }) {
    const token = localStorage.getItem("token");
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const userRole = useRecoilValue(userRoleState);
    const userAccount = useRecoilValue(userAccountState);
    const userId = useRecoilValue(userIdState);
    const isReadOnly = userRole === "customer" || userRole === "employee" || userAccount?.account_type === "customer";

    // State management
    const [allFiles, setAllFiles] = useState([]);
    const [filteredFiles, setFilteredFiles] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");

    const [processes, setProcesses] = useState([]);
    const [selectedFiles, setSelectedFiles] = useState([]);

    // ✅ SEPARATE LOADING STATES FOR EACH API
    const [companiesLoading, setCompaniesLoading] = useState(false);
    const [processFilesLoading, setProcessFilesLoading] = useState(false);
    const [processesLoading, setProcessesLoading] = useRecoilState(processListLoadingState);
    const [removingFailedLoading, setRemovingFailedLoading] = useState(false);
    const [windCalcLoading, setWindCalcLoading] = useState(false);
    const [staadLoading, setStaadLoading] = useState(false);
    const [staadStatus, setStaadStatus] = useState("");
    const [staadProgress, setStaadProgress] = useState(0);
    const [staadFiles, setStaadFiles] = useState(null);
    const staadIntervalRef = useRef(null);
    const [purlinGirtCalcLoading, setPurlinGirtCalcLoading] = useState(false);
    const [deleteWindLoading, setDeleteWindLoading] = useState(false);
    const [deleteAllLoading, setDeleteAllLoading] = useState(false);
    const [fileToDelete, setFileToDelete] = useState(null);
    const [deletingFile, setDeletingFile] = useState(false);

    const [showProcessConfirmationPopup, setShowProcessConfirmationPopup] = useState(false);
    // The upload card turns into the AI screening stage while a run is being started/processed.
    const [screening, setScreening] = useState(null); // { files: string[], apiDone: boolean }
    const [processFileType, setProcessFileType] = useState("qrf");
    const [showProcessHistory, setShowProcessHistory] = useState(false);
    const [selectedProcessForHistory, setSelectedProcessForHistory] = useState(null);
    const [showSharePopup, setShowSharePopup] = useState(false);
    const [processToShare, setProcessToShare] = useState(null);
    const [selectedPartners, setSelectedPartners] = useState([]);
    const [openActionMenu, setOpenActionMenu] = useState(null);
    // Wind-load runs per process, always read from the backend (never remembered locally).
    const [windRunsByProcess, setWindRunsByProcess] = useState({});
    const [menuPlacement, setMenuPlacement] = useState("bottom");
    const [highlightedProcessId, setHighlightedProcessId] = useState(null);
    const actionMenuTriggerRef = useRef(null);

    useEffect(() => {
        const processTimers = JSON.parse(
            localStorage.getItem("processTimers") || "{}"
        );
        let changed = false;

        processes.forEach((p) => {
            if (p.status === "processing" && !processTimers[p.process_id]) {
                if (p.created_at) {
                    processTimers[p.process_id] = {
                        startTime: new Date(p.created_at).getTime(),
                    };
                    changed = true;
                }
            }
        });

        Object.keys(processTimers).forEach((processId) => {
            const process = processes.find((p) => p.process_id === processId);
            if (!process || process.status !== "processing") {
                delete processTimers[processId];
                changed = true;
            }
        });

        if (changed) {
            localStorage.setItem("processTimers", JSON.stringify(processTimers));
        }
    }, [processes]);

    // Clean up STAAD polling if the component unmounts.
    useEffect(() => {
        return () => {
            if (staadIntervalRef.current) {
                clearInterval(staadIntervalRef.current);
            }
        };
    }, []);

    const isProjectPage = pathname.includes("projects");

    // ✅ FETCH COMPANIES - API 1
    useEffect(() => {
        setCompaniesLoading(true);
        fetch(`${backendUrl}/project/${projectId}/companies`, {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then((res) => res.json())
            .then((json) => {
                if (json.data) {
                    const projectData = Object.values(json.data)[0];
                    if (projectData) {
                        const filesWithCompany = Object.entries(projectData).flatMap(
                            ([companyId, files]) => {
                                if (!Array.isArray(files) || files.length === 0) return [];
                                const companyName =
                                    files[0]?.upload_user_details?.name || companyId;
                                return files.map((file) => ({
                                    ...file,
                                    companyId,
                                    companyName,
                                }));
                            }
                        );
                        setAllFiles(filesWithCompany);
                    }
                }
            })
            .catch(console.error)
            .finally(() => setCompaniesLoading(false));
    }, [projectId, token, refreshKey]);

    // Files just uploaded (see DocumentUploader) are pre-selected for extraction.
    useEffect(() => {
        if (!incomingFileIds?.length) return;
        setSelectedFiles((prev) => [...new Set([...prev, ...incomingFileIds])]);
    }, [incomingFileIds]);

    // ✅ FETCH PROCESSES - API 2
    // const loadProcesses = useCallback(() => {
    //     setProcessesLoading(true);
    //     console.log("******************")
    //     fetch(`${backendUrl}/project/${projectId}/processed-docs`, {
    //         headers: { Authorization: `Bearer ${token}` },
    //     })
    //         .then((res) => res.json())
    //         .then((json) => {
    //             // console.log(json);
    //             const data = json.data || [];
    //             const latestProcesses = data.map((process) => {
    //                 const versions = process.version_list || [];

    //                 // ✅ If no versions, return process itself (safety)
    //                 if (versions.length === 0) {
    //                     return {
    //                         ...process,
    //                         original_process: process,
    //                         process_type: "unknown",
    //                         isBoq: false,
    //                     };
    //                 }

    //                 // ✅ Check if any version is BOQ
    //                 const boqVersion = versions.find(v => v.process_type === "boq");

    //                 // ✅ If BOQ exists, use that directly
    //                 if (boqVersion) {
    //                     return {
    //                         ...boqVersion,
    //                         original_process: process,
    //                         isBoq: true,
    //                     };
    //                 }

    //                 // ✅ Otherwise pick latest version
    //                 const latestVersion = versions.reduce((latest, current) => {
    //                     return current.version > latest.version ? current : latest;
    //                 });

    //                 return {
    //                     ...latestVersion,
    //                     original_process: process,
    //                     isBoq: false,
    //                 };
    //             });

    //             // console.log(latestProcesses)
    //             const sortedProcesses = latestProcesses.sort(
    //                 (a, b) => new Date(b.created_at) - new Date(a.created_at)
    //             );


    //             setProcesses(sortedProcesses);
    //         })
    //         .catch(console.error)
    //         .finally(() => setProcessesLoading(false));
    // }, [projectId, token, setProcessesLoading]);

    const loadProcesses = useCallback(async () => {
        try {
            setProcessesLoading(true);

            const res = await fetch(`${backendUrl}/project/${projectId}/processed-docs`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            const json = await res.json();

            const data = json.data || [];

            const latestProcesses = data.map((process) => {
                const versions = process.version_list || [];

                let latest = null;
                let boq = null;

                for (const v of versions) {
                    if (v.process_type === "boq") {
                        boq = v;
                        break;
                    }
                    if (!latest || v.version > latest.version) {
                        latest = v;
                    }
                }

                if (boq) return { ...boq, original_process: process, isBoq: true };
                if (latest) return { ...latest, original_process: process, isBoq: false };

                return { ...process, original_process: process, isBoq: false };
            });

            latestProcesses.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            setProcesses(latestProcesses);

        } catch (err) {
            console.error(err);
        } finally {
            setProcessesLoading(false);
        }
    }, [projectId, token, setProcessesLoading]);

    useEffect(() => {
        loadProcesses();
    }, [loadProcesses]);

    useEffect(() => {
        if (processesLoading) {
            loadProcesses();
        }
    }, [processesLoading, loadProcesses]);

    // Sync selected process history when processes update (e.g. after delete)
    useEffect(() => {
        if (!selectedProcessForHistory || !showProcessHistory) return;
        const updated = processes.find(
            (p) => p.original_process?.process_id === selectedProcessForHistory.process_id
        );
        if (updated?.original_process) {
            setSelectedProcessForHistory(updated.original_process);
        }
    }, [processes, selectedProcessForHistory, showProcessHistory]);

    // Load wind runs for the process whose action menu is open (gates the purlin & girt step).
    useEffect(() => {
        if (!openActionMenu) return undefined;
        let cancelled = false;
        listWindRuns(openActionMenu)
            .then((runs) => {
                if (!cancelled) setWindRunsByProcess((prev) => ({ ...prev, [openActionMenu]: runs }));
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [openActionMenu]);

    // Extraction progress: Socket.IO status events refresh the list at once; polling
    // while a document is processing is the fallback (see hooks/useLiveProcesses).
    const quietRefresh = useCallback(async () => {
        setProcesses(await listProcesses(projectId));
    }, [projectId]);
    useLiveProcesses({ projectId, processes, refresh: quietRefresh });

    // Apply filters whenever they change
    useEffect(() => {
        let files = [...allFiles];

        if (searchQuery) {
            const lowercasedQuery = searchQuery.toLowerCase();
            files = files.filter(
                (file) =>
                    file.filename.toLowerCase().includes(lowercasedQuery) ||
                    file.created_at.toLowerCase().includes(lowercasedQuery)
            );
        }
        setFilteredFiles(files);
    }, [searchQuery, allFiles]);

    const toggleSelect = (fileId) => {
        setSelectedFiles((prev) =>
            prev.includes(fileId)
                ? prev.filter((id) => id !== fileId)
                : [...prev, fileId]
        );
    };

    const handleCreateProcess = () => {
        if (!selectedFiles.length || screening) return;
        startProcessing();
    };

    // ✅ START PROCESSING - API 3 (process-files)
    const startProcessing = async () => {
        // console.log("File type selected for processing:", processFileType);
        setProcessFilesLoading(true);
        setScreening({
            files: allFiles.filter((f) => selectedFiles.includes(f.file_id)).map((f) => f.filename),
            apiDone: false,
        });

        const filesPayload = selectedFiles.map((file_id) => file_id);
        // console.log("filesPayload ", filesPayload);

        const payload = {
            file_id: filesPayload,
            process_type: processFileType?.toLocaleLowerCase(),
        };
        // console.log(payload);

        try {
            const res = await fetch(
                `${backendUrl}/project/process-files/${projectId}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(payload),
                }
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Create failed");

            await loadProcesses();
            setSelectedFiles([]);
            setScreening((s) => (s ? { ...s, apiDone: true } : s));
            toast.success("Files processing started!");
        } catch (err) {
            console.error(err);
            setScreening(null);
            toast.error(err.message || "Failed to process files");
        } finally {
            setProcessFilesLoading(false);
            setShowProcessConfirmationPopup(false);
        }
    };

    const handleRemoveFailedProcess = async () => {
        setRemovingFailedLoading(true);
        try {
            const res = await fetch(`${backendUrl}/project/${projectId}/processed-docs/error-timeout`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.message || "Failed to remove failed processes.");
            }
            toast.success("Failed processes removed successfully!");
            await loadProcesses();
        } catch (err) {
            console.error("Error removing failed processes:", err);
            toast.error(`An error occurred: ${err.message}`);
        } finally {
            setRemovingFailedLoading(false);
        }
    };

    const handleCalculateWindLoad = async (process) => {
        if (!process) return;
        const prerequisite = windPrerequisite(process);
        if (!prerequisite.ok) {
            toast.error(prerequisite.reason);
            return;
        }
        setWindCalcLoading(true);

        const payload = {
            process_id: process.process_id,
            project_id: projectId,
            user_id: userId,
        };

        try {
            const res = await fetch(`${backendUrl}/boq/calculate-v2`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.message || "Failed to start wind load calculation.");
            }

            toast.success("Wind load calculation started!");
            setOpenActionMenu(null);

            if (data.run_id) {
                navigate(`/projects/${projectId}/wind-load/${data.run_id}`);
            }
        } catch (err) {
            console.error("Error starting wind load calculation:", err);
            toast.error(`An error occurred: ${err.message}`);
        } finally {
            setWindCalcLoading(false);
        }
    };

    const handleCalculatePurlinGirt = async (process) => {
        if (!process) return;
        const prerequisite = purlinPrerequisite(process, windRunsByProcess[process.process_id] || []);
        if (!prerequisite.ok) {
            toast.error(prerequisite.reason);
            return;
        }
        setPurlinGirtCalcLoading(true);

        try {
            const res = await fetch(`${backendUrl}/boq/calculate-purlin-girt-design`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    project_id: projectId,
                    process_id: process.process_id,
                    run_id: runIdOf(purlinPrerequisite(process, windRunsByProcess[process.process_id] || []).windRun) || undefined,
                }),
            });

            const data = await res.json();
            console.log("[PurlinGirt] calculate response:", data);
            if (!res.ok) {
                throw new Error(data.detail || "Failed to run purlin & girt design.");
            }

            toast.success("Purlin & Girt design completed!");
            setOpenActionMenu(null);

            if (data.data?.design_run_id) {
                navigate(`/projects/${projectId}/purlin-girt/${data.data.design_run_id}`);
            }
        } catch (err) {
            console.error("Error running purlin & girt design:", err);
            toast.error(`An error occurred: ${err.message}`);
        } finally {
            setPurlinGirtCalcLoading(false);
        }
    };

    const handleDeleteWindCalculation = async (runId, processId, onSuccess) => {
        if (!runId) return;
        setDeleteWindLoading(true);
        try {
            const res = await fetch(`${backendUrl}/boq/calculation/${runId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Failed to delete wind calculation.");
            toast.success("Wind load calculation deleted!");
            setWindRunsByProcess((prev) => ({ ...prev, [processId]: [] }));
            await onSuccess?.();
        } catch (err) {
            console.error(err);
            toast.error(err.message || "Failed to delete wind calculation.");
        } finally {
            setDeleteWindLoading(false);
        }
    };

    const handleCalculateDES = async (process) => {
        if (!process) return;
        setWindCalcLoading(true);
        try {
            const res = await fetch(`${backendUrl}/des/calculate`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    process_id: process.process_id,
                    project_id: projectId,
                    user_id: userId,
                    overrides: {},
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.message || data.detail || "DES calculation failed.");
            }
            toast.success(data.message || "DES calculation completed!");
            const runId = data.des_run_id || data.run_id || data.id;
            if (runId) {
                localStorage.setItem("latestDesRun", JSON.stringify({
                    des_run_id: runId,
                    project_id: projectId,
                    process_id: process.process_id,
                    created_at: new Date().toISOString(),
                    status: data.status || "completed",
                }));
                setShowProcessHistory(false);
                navigate(`/projects/${projectId}/des/${runId}`);
            } else if (data.breakup || data.building_areas) {
                setShowProcessHistory(false);
                navigate(`/projects/${projectId}/des/inline`, {
                    state: { inlineDesData: data, processId: process.process_id },
                });
            }
        } catch (err) {
            console.error("DES calculation error:", err);
            toast.error(err.message || "DES calculation failed.");
        } finally {
            setWindCalcLoading(false);
        }
    };

    const clearStaadPolling = () => {
        if (staadIntervalRef.current) {
            clearInterval(staadIntervalRef.current);
            staadIntervalRef.current = null;
        }
    };

    const startStaadPolling = (jobId) => {
        clearStaadPolling();

        const tick = async () => {
            try {
                const response = await getStaadJobStatus(jobId);
                const data = response.data || {};

                setStaadStatus(data.status || "running");
                setStaadProgress(data.progress?.completion_percentage ?? data.progress ?? 0);

                if (data.status === "completed") {
                    clearStaadPolling();
                    const result = await downloadStaadResults(jobId);
                    setStaadFiles(result);
                    toast.success("STAAD results ready.");
                    setStaadLoading(false);
                } else if (data.status === "failed" || data.status === "cancelled") {
                    clearStaadPolling();
                    toast.error(data.error || `STAAD generation ${data.status}.`);
                    setStaadLoading(false);
                }
            } catch (err) {
                clearStaadPolling();
                toast.error(err.message || "STAAD status check failed.");
                setStaadLoading(false);
            }
        };

        tick();
        staadIntervalRef.current = setInterval(tick, 3000);
    };

    const handleGenerateStaad = async (processVersion) => {
        console.log("[handleGenerateStaad] Called with process:", processVersion);
        if (!processVersion) {
            console.warn("[handleGenerateStaad] process is null/undefined, returning");
            return;
        }

        setStaadLoading(true);
        setStaadStatus("submitting");
        setStaadProgress(0);

        try {
            let file;
            const processJson = processVersion?.process_json;

            if (processJson && Object.keys(processJson).length > 0) {
                // Send the extracted QRF data as a JSON file.
                const blob = new Blob([JSON.stringify(processJson)], { type: "application/json" });
                const filename = `${processVersion.process_id || "qrf"}.json`;
                file = new File([blob], filename, { type: "application/json" });
            } else {
                // Fallback to the original uploaded file if no process_json is available.
                const fileDetails = processVersion?.metadata?.file_details || [];
                const qrfFile = fileDetails.find((f) => f.is_qrf) || fileDetails[0];
                if (!qrfFile) {
                    throw new Error("No source file or extracted QRF data found for this process.");
                }

                const fileUrl = qrfFile.file_url
                    ? qrfFile.file_url
                    : `${file_server_url}${qrfFile.file_path}`;
                if (!fileUrl || fileUrl === file_server_url) {
                    throw new Error("No source file URL found for this process.");
                }

                const fileRes = await fetch(fileUrl);
                if (!fileRes.ok) {
                    throw new Error(`Failed to fetch process file: ${fileRes.status}`);
                }
                const blob = await fileRes.blob();
                const filename = qrfFile.filename || `${processVersion.process_id}.qrf`;
                file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
            }

            const response = await submitQrfToStaad(file, {
                projectName: processVersion?.process_name || `Project ${projectId}`,
            });

            const jobId = response.data?.job_id || response.job_id;
            if (!jobId) {
                throw new Error("No STAAD job ID returned from server.");
            }

            setStaadStatus("queued");
            toast.success("STAAD generation started.");
            startStaadPolling(jobId);
        } catch (err) {
            console.error("STAAD generation error:", err);
            toast.error(err.message || "STAAD generation failed.");
            setStaadLoading(false);
        }
    };

    const handleDeleteAllGeneratedData = async (processId, onSuccess) => {
        if (!processId) return;
        setDeleteAllLoading(true);
        try {
            const res = await fetch(`${backendUrl}/boq/process/${processId}/all`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Failed to delete generated data.");
            toast.success("All generated data deleted!");
            setWindRunsByProcess((prev) => ({ ...prev, [processId]: [] }));
            await onSuccess?.();
        } catch (err) {
            console.error(err);
            toast.error(err.message || "Failed to delete generated data.");
        } finally {
            setDeleteAllLoading(false);
        }
    };

    const handleDeleteVersion = async (processId, onSuccess) => {
        if (!processId) return;
        try {
            await deleteProcess(token, projectId, processId);
            toast.success("Version deleted successfully!");
            await onSuccess?.();
        } catch (err) {
            console.error(err);
            toast.error(err.message || "Failed to delete version.");
        }
    };


    const handleSendShare = (process, partnersToShare) => {
        const sharedWithPartners = process.partners.filter((p) =>
            partnersToShare.includes(p.companyId)
        );
        console.log("Sharing process:", process.process_id);
        console.log(
            "Shared with partners:",
            sharedWithPartners.map((p) => ({
                companyId: p.companyId,
                userName: p.companyName,
            }))
        );

        const partnerDetails = allFiles.filter((file) =>
            sharedWithPartners.some((p) => p.companyId === file.companyId)
        );
        console.log("Full partner and company details:", partnerDetails);

        setShowSharePopup(false);
        setProcessToShare(null);
        setSelectedPartners([]);
        toast.success("Process shared successfully!");
    };

    const handleHighlightProcess = (referenceId) => {
        const targetProcess = processes.find(proc => proc.process_id === referenceId);
        if (targetProcess) {
            setHighlightedProcessId(targetProcess.process_id);
            setTimeout(() => {
                setHighlightedProcessId(null);
            }, 5000);
        } else {
            toast.warn("Original process not found in the current list.");
        }
    };

    // "View" opens the QRF Frontend page (full-screen form) for this document.
    const openQrf = (p) => {
        const type = String(p?.process_type || "").toLowerCase();
        if (type !== "qrf" && type !== "boq") {
            toast.warn("Verification for this file type is not yet supported.");
            return;
        }
        navigate(`/projects/${projectId}/qrf/${p.process_id}`);
    };

    const openHistory = (p) => {
        setSelectedProcessForHistory(p.original_process);
        setShowProcessHistory(true);
    };

    const handleDeleteFile = async () => {
        if (!fileToDelete) return;
        setDeletingFile(true);
        try {
            await deleteProjectFile(token, projectId, fileToDelete.file_id);
            setAllFiles((prev) => prev.filter((f) => f.file_id !== fileToDelete.file_id));
            setSelectedFiles((prev) => prev.filter((id) => id !== fileToDelete.file_id));
            toast.success("File deleted.");
            setFileToDelete(null);
        } catch (err) {
            toast.error(err.message || "Failed to delete file.");
        } finally {
            setDeletingFile(false);
        }
    };

    const renderAction = (p) => {
        switch (p.status) {
            case "processing": {
                const processTimers = JSON.parse(
                    localStorage.getItem("processTimers") || "{}"
                );
                const timerData = processTimers[p.process_id];
                let remainingTimeStr = " (calculating...)";

                if (timerData) {
                    const now = Date.now();
                    const timeLimit = 15 * 60 * 1000;
                    const estimatedEndTime = timerData.startTime + timeLimit;
                    const remaining = estimatedEndTime - now;

                    if (remaining <= 0) {
                        const extraTime = now - estimatedEndTime;
                        const minutes = Math.floor(extraTime / 1000 / 60);
                        const seconds = Math.floor((extraTime / 1000) % 60);
                        remainingTimeStr = ` (overtime ${minutes}m ${seconds}s)`;
                    } else {
                        const minutes = Math.floor(remaining / 1000 / 60);
                        const seconds = Math.floor((remaining / 1000) % 60);
                        remainingTimeStr = ` (est. ${minutes}m ${seconds}s left)`;
                    }
                }

                return (
                    <div className="tw-flex tw-flex-col tw-gap-1">
                        <button
                            disabled
                            className="tw-text-blue-600 tw-px-2 tw-py-1 tw-rounded tw-text-xs tw-inline-flex tw-items-center tw-gap-1"
                        >
                            <Loader2 className="tw-animate-spin" size={12} /> Processing
                        </button>
                        <span className="tw-text-xxs tw-text-gray-500">
                            {remainingTimeStr}
                        </span>
                    </div>
                );
            }
            case "pending_verification":
                return (
                    <div className="tw-inline-flex tw-items-center tw-gap-1">
                        <button
                            onClick={() => openQrf(p)}
                            className="pf-view-btn pf-view-btn--warn"
                        >
                            <Eye size={14} /> View
                        </button>
                        {(p.original_process?.version_list || []).length > 1 && (
                            <button
                                type="button"
                                title="Versions"
                                aria-label="Versions"
                                onClick={() => openHistory(p)}
                                className="pf-round-btn"
                            >
                                <History size={14} />
                            </button>
                        )}
                    </div>
                );
            case "approved":
                return (
                    <div className="tw-flex tw-items-center">
                        <button
                            onClick={() => openQrf(p)}
                            className="pf-view-btn pf-view-btn--blue"
                        >
                            <Eye size={14} /> View
                        </button>
                        <button
                            type="button"
                            title="Versions & calculation runs"
                            aria-label="Versions and calculation runs"
                            onClick={() => openHistory(p)}
                            className="pf-round-btn tw-ml-1"
                        >
                            <History size={14} />
                        </button>
                        {!isReadOnly && (p?.process_type?.toLowerCase() === "qrf" || p?.process_type?.toLowerCase() === "boq") && (
                            <div className="tw-relative tw-ml-1">
                                <button
                                    type="button"
                                    ref={openActionMenu === p.process_id ? actionMenuTriggerRef : null}
                                    className="tw-p-1 tw-rounded-full tw-bg-gray-200 hover:tw-bg-gray-300"
                                    onClick={(e) => {
                                        if (openActionMenu === p.process_id && (windCalcLoading || purlinGirtCalcLoading)) return
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        // If button is in the lower half of the viewport, show menu on top
                                        setMenuPlacement(rect.top > window.innerHeight / 2 ? "top" : "bottom");
                                        setOpenActionMenu(openActionMenu === p.process_id ? null : p.process_id)
                                    }}
                                >
                                    <MoreVertical size={14} />
                                </button>
                                {openActionMenu === p.process_id && (
                                    <OutsideClickHandler onOutsideClick={() => setOpenActionMenu(null)} triggerRef={actionMenuTriggerRef}>
                                        <div
                                            className={`tw-absolute tw-right-0 tw-z-50 tw-w-48 tw-bg-white tw-rounded-md tw-shadow-lg tw-ring-1 tw-ring-black tw-ring-opacity-5 focus:tw-outline-none ${menuPlacement === "top"
                                                ? "tw-bottom-full tw-mb-2 tw-origin-bottom-right"
                                                : "tw-top-full tw-mt-2 tw-origin-top-right"
                                                }`}
                                            role="menu"
                                            aria-orientation="vertical"
                                            aria-labelledby="menu-button"
                                        >
                                            <div className="py-1" role="none">
                                                {(p.process_type.toLowerCase() === "qrf" || p?.process_type?.toLowerCase() === "boq") && (
                                                    <>
                                                        <button
                                                            onClick={() => { handleCalculateWindLoad(p) }}
                                                            disabled={windCalcLoading || purlinGirtCalcLoading}
                                                            className="tw-w-full tw-text-gray-700 hover:tw-bg-slate-200 tw-px-4 tw-py-2 tw-text-sm tw-flex tw-justify-center tw-gap-2"
                                                            role="menuitem"
                                                        >
                                                            {windCalcLoading ? (
                                                                <>
                                                                    <Loader2 className="tw-animate-spin" size={14} />
                                                                    Processing...
                                                                </>
                                                            ) : (
                                                                "Calculate Wind Load"
                                                            )}
                                                        </button>
                                                        {(windRunsByProcess[p.process_id]?.length > 0) && (
                                                            <button
                                                                onClick={() => { handleCalculatePurlinGirt(p) }}
                                                                disabled={windCalcLoading || purlinGirtCalcLoading || !purlinPrerequisite(p, windRunsByProcess[p.process_id] || []).ok}
                                                                title={purlinPrerequisite(p, windRunsByProcess[p.process_id] || []).reason || undefined}
                                                                className="tw-w-full tw-text-gray-700 hover:tw-bg-slate-200 tw-px-4 tw-py-2 tw-text-sm tw-flex tw-justify-center tw-gap-2"
                                                                role="menuitem"
                                                            >
                                                                {purlinGirtCalcLoading ? (
                                                                    <>
                                                                        <Loader2 className="tw-animate-spin" size={14} />
                                                                        Processing...
                                                                    </>
                                                                ) : (
                                                                    "Purlin & Girt Calc"
                                                                )}
                                                            </button>
                                                        )}
                                                        <div
                                                            onClick={() => {
                                                                navigate(`/projects/${projectId}/qrf-3d`, { state: { processData: p } });
                                                                setOpenActionMenu(null);
                                                            }}
                                                            className="tw-text-gray-700 hover:tw-bg-slate-200 tw-px-4 tw-py-2 tw-text-sm tw-cursor-pointer tw-flex tw-justify-center">
                                                            3D View
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </OutsideClickHandler>
                                )}
                            </div>
                        )}
                    </div>
                );
            case "submitted":
                return <span className="tw-text-gray-500 tw-text-sm">Submitted</span>;
            default:
                return null;
        }
    };

    // ✅ OVERLAY LOADING - Shows when fetching companies or processes
    // const isPageLoading = companiesLoading || processesLoading;

    return (
        <div className={`tw-relative tw-flex tw-flex-col tw-w-full ${uploader ? "pf-page" : "tw-h-full tw-bg-gray-50"}`}>
            {/* ✅ PAGE LOADING OVERLAY */}
            {/* {isPageLoading && (
                <div className="tw-absolute tw-inset-0 tw-bg-black tw-bg-opacity-50 tw-flex tw-items-center tw-justify-center tw-z-50">
                    <Loader2 className="tw-animate-spin tw-text-white" size={48} />
                </div>
            )} */}

            {(() => {
                const split = !!uploader;

                const filesPanel = (
                    <>
                        <div className="pf-card-head">
                            <h3>Available Files</h3>
                            <span className="pf-count">{filteredFiles.length}</span>
                        </div>

                        {companiesLoading ? (
                            <div className="pf-center">
                                <Loader2 className="tw-animate-spin tw-text-blue-600 tw-mb-2" size={24} />
                                <span className="tw-text-sm tw-text-gray-600">Loading files...</span>
                            </div>
                        ) : (
                            <>
                                <div className="pf-search">
                                    <Search size={15} aria-hidden="true" />
                                    <input
                                        type="text"
                                        placeholder="Search by name"
                                        aria-label="Search files by name"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>

                                <div className="pf-scroll thin-scroll">
                                    {Object.entries(
                                        filteredFiles.reduce((acc, file) => {
                                            const companyName = file.companyName || "Unknown Company";
                                            if (!acc[companyName]) {
                                                acc[companyName] = [];
                                            }
                                            acc[companyName].push(file);
                                            return acc;
                                        }, {})
                                    ).map(([companyName, files]) => (
                                        <div key={companyName} className="tw-mb-3">
                                            <h4 className="pf-group">
                                                {companyName}
                                            </h4>
                                            {files.map((f, index) => (
                                                <div
                                                    key={f.file_id || index}
                                                    className={`pf-file ${selectedFiles.includes(f.file_id) ? "is-selected" : ""}`}
                                                    style={{ animationDelay: `${index * 50}ms` }}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedFiles.includes(f.file_id)}
                                                        onChange={() => toggleSelect(f.file_id)}
                                                        aria-label={`Select ${f.filename}`}
                                                    />
                                                    <span className="pf-file-ico"><FileIcon size={16} /></span>
                                                    <div className="tw-truncate tw-flex-1 tw-min-w-0">
                                                        <div className="tw-truncate">
                                                            <a
                                                                href={f.file_url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="tw-truncate"
                                                                title={f.filename}
                                                            >
                                                                {f.filename}
                                                            </a>
                                                        </div>
                                                        <small>{formatDate(f?.created_at)} {" • "} {f.file_size} MB</small>
                                                    </div>
                                                    {!isReadOnly && (
                                                        <button
                                                            type="button"
                                                            title="Delete file"
                                                            aria-label={`Delete ${f.filename}`}
                                                            onClick={() => setFileToDelete(f)}
                                                            className="pf-del"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    ))}
                                    {filteredFiles.length === 0 && (
                                        <div className="pf-empty">{searchQuery ? "No files match your search" : "No files uploaded yet"}</div>
                                    )}
                                </div>
                            </>
                        )}
                    </>
                );

                const footer = (
                    <div className={split ? "pf-foot" : "tw-border-t tw-p-2 tw-flex tw-justify-between tw-items-center tw-bg-white"}>
                        <div className={`pf-selected ${selectedFiles.length ? "has" : ""}`}>
                            <b key={selectedFiles.length}>{selectedFiles.length}</b> selected
                        </div>
                        <button
                            onClick={handleCreateProcess}
                            disabled={!selectedFiles.length || processFilesLoading || !!screening}
                            className="pf-process-btn"
                        >
                            {processFilesLoading ? (
                                <>
                                    <Loader2 className="tw-animate-spin" size={15} />
                                    Processing...
                                </>
                            ) : (
                                <>
                                    <Play size={15} /> Process
                                </>
                            )}
                        </button>
                    </div>
                );

                const processesPanel = (
                    <>
                        <div className="pf-card-head">
                            <h3>Processes ({processes.length})</h3>
                            <button
                                onClick={handleRemoveFailedProcess}
                                disabled={removingFailedLoading}
                                title="Remove Failed Process"
                                aria-label="Remove failed processes"
                                className="tw-text-red-500 hover:tw-text-red-600 disabled:tw-text-gray-400 disabled:tw-cursor-not-allowed tw-transition-colors"
                            >
                                {removingFailedLoading ? (
                                    <Loader2 className="tw-animate-spin tw-w-4 tw-h-4" />
                                ) : (
                                    <Trash2 className="tw-w-4 tw-h-4" />
                                )}
                            </button>
                        </div>

                        {processesLoading ? (
                            <div className="pf-center">
                                <Loader2 className="tw-animate-spin tw-text-blue-600 tw-mb-2" size={24} />
                                <span className="tw-text-sm tw-text-gray-600">Loading processes...</span>
                            </div>
                        ) : (
                            <div className="pf-scroll pf-scroll--table thin-scroll">
                                {processes.length === 0 ? (
                                    <div className="pf-empty">No processes yet</div>
                                ) : (
                                    <table className="tw-w-full tw-border-collapse tw-text-sm">
                                        <thead className="pf-thead">
                                            <tr>
                                                <th className="tw-p-1.5 tw-text-left tw-text-xs tw-font-medium tw-text-gray-500">
                                                    ID
                                                </th>
                                                <th className="tw-p-1.5 tw-text-left tw-text-xs tw-font-medium tw-text-gray-500">
                                                    Created At
                                                </th>
                                                <th className="tw-p-1.5 tw-text-left tw-text-xs tw-font-medium tw-text-gray-500">
                                                    No of Files
                                                </th>
                                                <th className="tw-p-1.5 tw-text-left tw-text-xs tw-font-medium tw-text-gray-500">
                                                    Type
                                                </th>
                                                <th className="tw-p-1.5 tw-text-left tw-text-xs tw-font-medium tw-text-gray-500">
                                                    Version
                                                </th>
                                                <th className="tw-p-1.5 tw-text-left tw-text-xs tw-font-medium tw-text-gray-500">
                                                    Status
                                                </th>
                                                <th className="tw-p-1.5 tw-text-left tw-text-xs tw-font-medium tw-text-gray-500">
                                                    Action
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="tw-h-full tw-divide-y tw-divide-gray-200">
                                            {processes.map((p) => (
                                                <tr key={p.process_id} className={`hover:tw-bg-gray-50 ${highlightedProcessId === p.process_id ? 'tw-bg-yellow-200' : ''}`}>
                                                    <td className="tw-p-1.5 tw-text-xs tw-text-gray-700">
                                                        <span className="pf-id">{p.process_id?.slice(0, 8)}…</span>
                                                    </td>
                                                    <td className="tw-p-1.5 tw-text-xs">
                                                        {formatDate(p?.created_at)}
                                                        {/* {formatUTCByCountryCode(p?.created_at)} */}
                                                    </td>
                                                    <td className="tw-p-1.5 tw-text-xs">
                                                        {p.metadata.file_count || '-'}
                                                    </td>
                                                    <td className="tw-p-1.5 tw-text-xs">
                                                        {p.process_type?.toUpperCase() || "-"}<span className="tw-text-xxs tw-cursor-pointer tw-text-blue-600" onClick={() => handleHighlightProcess(p.metadata.reference_process_id)}> {p?.metadata?.reference_process_id ? "(Re-Generated)" : ""}</span>
                                                    </td>
                                                    <td className="tw-p-1.5 tw-text-xs">{p.version}</td>
                                                    <td className="tw-p-1.5 tw-text-xs tw-capitalize">
                                                        <span className={`pf-pill pf-pill--${p.status}`}><i />{p.status.replaceAll("_", " ")}</span>
                                                        {onOpenSummary && p.status !== "failed" && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onOpenSummary(p)}
                                                                className="pf-link"
                                                            >
                                                                Summary
                                                            </button>
                                                        )}
                                                    </td>
                                                    <td className="tw-p-1.5">{renderAction(p)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        )}
                    </>
                );

                if (split) {
                    return (
                        <div className="pf-root">
                            <div className="pf-top">
                                <div className={`pf-card pf-stage ${screening ? "is-screening" : ""}`}>
                                    <div className="pf-slot">{uploader}</div>
                                    <AnimatePresence>
                                        {screening && (
                                            <ExtractionScreen
                                                key="screening"
                                                files={screening.files}
                                                ready={screening.apiDone && !processes.some((p) => p.status === "processing")}
                                                onClose={() => setScreening(null)}
                                                onReview={() => {
                                                    const latest = processes.find((p) => p.status === "pending_verification") || processes[0];
                                                    setScreening(null);
                                                    if (latest) openQrf(latest);
                                                }}
                                            />
                                        )}
                                    </AnimatePresence>
                                </div>
                                <div className="pf-card">
                                    {filesPanel}
                                    {footer}
                                </div>
                            </div>
                            <div className="pf-card pf-processes">{processesPanel}</div>
                        </div>
                    );
                }

                return (
                    <>
                        <div className="tw-flex tw-flex-col md:tw-flex-row tw-flex-1 tw-min-h-0 tw-overflow-auto">
                            {isProjectPage && (
                                <div className="pf-card pf-legacy-files tw-w-full md:tw-w-[40%] lg:tw-w-1/3">{filesPanel}</div>
                            )}
                            <div className="pf-card tw-w-full">{processesPanel}</div>
                        </div>
                        {isProjectPage && footer}
                    </>
                );
            })()}

            {/* Process Confirmation Popup */}
            {showProcessConfirmationPopup && (
                <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-50">
                    <div className="tw-bg-white tw-rounded-lg tw-p-4 tw-w-full sm:tw-w-1/2 tw-max-w-md tw-shadow-lg">
                        <h3 className="tw-text-base tw-font-medium tw-mb-3">
                            Confirm Process
                        </h3>
                        <div className="tw-mb-3">
                            <h4 className="tw-font-medium tw-mb-1 tw-text-sm">
                                Selected Files:
                            </h4>
                            <ul className="tw-max-h-32 tw-overflow-y-auto">
                                {allFiles
                                    .filter((f) => selectedFiles.includes(f.file_id))
                                    .map((f) => (
                                        <li
                                            key={f.file_id}
                                            className="tw-flex tw-justify-between tw-items-center tw-mb-1 tw-text-sm"
                                        >
                                            <span className="tw-truncate">{f.filename}</span>
                                            <button
                                                onClick={() => toggleSelect(f.file_id)}
                                                className="tw-text-red-500"
                                            >
                                                <X size={14} />
                                            </button>
                                        </li>
                                    ))}
                            </ul>
                        </div>
                        <div className="tw-mb-3">
                            <h4 className="tw-font-medium tw-mb-1 tw-text-sm">
                                Select File Type:
                            </h4>
                            <div className="tw-flex tw-gap-3">
                                <label className="tw-flex tw-items-center tw-text-sm">
                                    <input
                                        type="radio"
                                        name="fileType"
                                        value="qrf"
                                        checked={processFileType === "qrf"}
                                        onChange={() => setProcessFileType("qrf")}
                                        className="tw-mr-1"
                                    />
                                    QRF
                                </label>
                                {/* <label className="tw-flex tw-items-center tw-text-sm">
                                    <input
                                        type="radio"
                                        name="fileType"
                                        value="boq"
                                        checked={processFileType === "boq"}
                                        onChange={() => setProcessFileType("boq")}
                                        className="tw-mr-1"
                                    />
                                    BOQ
                                </label> */}
                            </div>
                        </div>
                        <div className="tw-flex tw-justify-end tw-gap-2">
                            <button
                                onClick={() => setShowProcessConfirmationPopup(false)}
                                className="tw-px-3 tw-py-1 tw-bg-gray-200 tw-rounded tw-text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={startProcessing}
                                disabled={processFilesLoading}
                                className="tw-px-3 tw-py-1 tw-bg-blue-600 tw-text-white tw-rounded tw-text-sm disabled:tw-bg-gray-400"
                            >
                                {processFilesLoading ? "Processing..." : "Confirm & Process"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Process History Modal */}
            {showProcessHistory && (
                <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-999">
                    <ProcessHistoryModal
                        isOpen={showProcessHistory}
                        onClose={() => setShowProcessHistory(false)}
                        processHistory={selectedProcessForHistory}
                        onDownload={generateExcel}
                        token={token}
                        projectId={projectId}
                        onProcessBOQ={handleCalculateDES}
                        processBOQLoading={windCalcLoading}
                        onGenerateStaad={handleGenerateStaad}
                        staadLoading={staadLoading}
                        staadStatus={staadStatus}
                        staadProgress={staadProgress}
                        staadFiles={staadFiles}
                        onDeleteAllGeneratedData={handleDeleteAllGeneratedData}
                        deleteAllLoading={deleteAllLoading}
                        onDeleteWindCalculation={handleDeleteWindCalculation}
                        deleteWindLoading={deleteWindLoading}
                        onDeleteVersion={handleDeleteVersion}
                        onDeleteSuccess={loadProcesses}
                        onViewVersion={(version) => {
                            setShowProcessHistory(false);
                            navigate(`/projects/${projectId}/qrf/${version.process_id || selectedProcessForHistory?.process_id}?version=${version.version}`);
                        }}
                        isReadOnly={isReadOnly}
                    />
                </div>
            )}

            {/* Share Popup */}
            {showSharePopup && processToShare && (
                <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-50">
                    <div className="tw-bg-white tw-rounded-lg tw-p-4 tw-w-full sm:tw-w-1/2 tw-max-w-md tw-shadow-lg">
                        <h3 className="tw-text-base tw-font-medium tw-mb-3">
                            Share Process
                        </h3>
                        <div>
                            <h4 className="tw-font-medium tw-mb-1 tw-text-sm">
                                Select Partners to Share With:
                            </h4>
                            <ul className="tw-max-h-48 tw-overflow-y-auto">
                                {processToShare.partners.map((partner) => (
                                    <li key={partner.companyId} className="tw-flex tw-items-center tw-mb-1 tw-text-sm">
                                        <input
                                            type="checkbox"
                                            id={`partner-${partner.companyId}`}
                                            checked={selectedPartners.includes(partner.companyId)}
                                            onChange={() => {
                                                setSelectedPartners((prev) =>
                                                    prev.includes(partner.companyId)
                                                        ? prev.filter((id) => id !== partner.companyId)
                                                        : [...prev, partner.companyId]
                                                );
                                            }}
                                            className="tw-mr-2"
                                        />
                                        <label htmlFor={`partner-${partner.companyId}`}>
                                            {partner.companyName} ({partner.companyId})
                                        </label>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="tw-flex tw-justify-end tw-gap-2 tw-mt-4">
                            <button
                                onClick={() => {
                                    setShowSharePopup(false);
                                    setProcessToShare(null);
                                    setSelectedPartners([]);
                                }}
                                className="tw-px-3 tw-py-1 tw-bg-gray-200 tw-rounded tw-text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleSendShare(processToShare, selectedPartners)}
                                disabled={selectedPartners.length === 0}
                                className="tw-px-3 tw-py-1 tw-bg-blue-600 tw-text-white tw-rounded tw-text-sm disabled:tw-bg-gray-400"
                            >
                                Send
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmDialog
                open={!!fileToDelete}
                title="Delete file"
                confirmLabel="Delete file"
                tone="bad"
                loading={deletingFile}
                onConfirm={handleDeleteFile}
                onCancel={() => setFileToDelete(null)}
            >
                <b>{fileToDelete?.filename}</b> will be removed from this project. Documents already extracted from it are not affected.
            </ConfirmDialog>

        </div>
    );
}