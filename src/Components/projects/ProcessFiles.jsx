import React, { useCallback, useEffect, useState, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { listProcesses, listWindRuns, purlinPrerequisite, windPrerequisite, runId as runIdOf } from "../../Services/workflowApi";
import { useLiveProcesses } from "../../hooks/useLiveProcesses";
import { useRecoilState, useRecoilValue } from "recoil";
import { saveAs } from "file-saver";
import XLSX from "xlsx-js-style";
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
} from "lucide-react";
import HumanVerification from "../Forms/HumanVerification";
import { backendUrl, file_server_url } from "../../Utils/constant";
import { toast } from "react-toastify";
import EditProcessModal from "./EditProcessModal";
import ProcessHistoryModal from "./ProcessHistoryModal";
import { formatDate } from "../../Utils/Functions/utils";
import _ from "lodash";
import { useLocation, useNavigate } from "react-router-dom";
import { userRoleState, userAccountState, userIdState, userDetailsState } from "../../State/User";
import OutsideClickHandler from "../../hooks/OutsideClickHandler";
import { processListLoadingState } from "../../Services/process";
import { deleteProcess } from "../../Services/projectApi";
import {
    submitQrfToStaad,
    getStaadJobStatus,
    downloadStaadResults,
} from "../../Services/staadApi";

// ==================== EXCEL STYLES ====================
// Color palette matching template.xlsx
const XL_STYLES = {
    // Red section header (like "General Data", "Building Description")
    sectionHeader: {
        font: { bold: true, sz: 12, color: { rgb: 'FFFFFFFF' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FFC00000' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: {
            top: { style: 'thin', color: { rgb: 'FFA0A0A0' } },
            bottom: { style: 'thin', color: { rgb: 'FFA0A0A0' } },
            left: { style: 'thin', color: { rgb: 'FFA0A0A0' } },
            right: { style: 'thin', color: { rgb: 'FFA0A0A0' } },
        },
    },
    // Pink sub-section header (like "Building Parameters", "Canopy")
    subHeader: {
        font: { bold: true, sz: 11, color: { rgb: 'FF000000' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FFFEDEE0' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: {
            top: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            bottom: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            left: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
        },
    },
    // Table header for object arrays
    tableHeader: {
        font: { bold: true, sz: 10, color: { rgb: 'FF374151' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FFF3F4F6' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: {
            top: { style: 'medium', color: { rgb: 'FF9CA3AF' } },
            bottom: { style: 'medium', color: { rgb: 'FF9CA3AF' } },
            left: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
        },
    },
    // Regular data cell
    cell: {
        font: { sz: 10, color: { rgb: 'FF1F2937' } },
        alignment: { vertical: 'center', wrapText: true },
        border: {
            top: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            bottom: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            left: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
        },
    },
    // Bold label cell (parameter names)
    labelCell: {
        font: { bold: true, sz: 10, color: { rgb: 'FF1F2937' } },
        alignment: { vertical: 'center', wrapText: true },
        border: {
            top: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            bottom: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            left: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
        },
    },
};

const CATEGORY_LABELS = {
    'category_1_header_metadata': 'Header Metadata',
    'category_2_client_project_info': 'Client & Project Info',
    'category_3_building_identification': 'Building Identification',
    'category_4_dimensions_geometry': 'Dimensions & Geometry',
    'category_5_structural_components': 'Structural Components',
    'category_6_sheeting': 'Sheeting',
    'category_7_pipe_rack_cable_tray': 'Pipe Rack / Cable Tray',
    'category_8_accessories': 'Accessories',
    'category_9_crane_details': 'Crane Details',
    'category_10_canopy_details': 'Canopy Details',
    'category_11_mezzanine_floor': 'Mezzanine Floor',
    'category_12_surface_preparation': 'Surface Preparation',
    'category_13_painting_details': 'Painting Details',
    'category_14_additional_structure': 'Additional Structure',
    'category_15_design_data': 'Design Data',
    'category_16_special_notes': 'Special Notes',
    'category_17_quality_specifications': 'Quality Specifications',
    'category_18_material_specification': 'Material Specification',
    'category_19_material_description': 'Material Description',
    'category_20_client_responsibilities': 'Client Responsibilities',
    'category_21_marketing_contact': 'Marketing Contact',
    'category_22_existing_structure': 'Existing Structure',
    'joint_coordinates': 'Joint Coordinates',
    'staad_pro_mapping': 'STAAD Pro Mapping',
    '_metadata': 'System Metadata',
};

const detectQRFFormat = (data) => {
    if (!data) return 'unknown';
    if (data.meta && data.sections) return 'legacy';
    const hasCategories = (obj) => obj && typeof obj === 'object' && Object.keys(obj).some(k => k.startsWith('category_'));
    if (hasCategories(data.output)) return 'categorized';
    if (hasCategories(data)) return 'categorized';
    return 'unknown';
};

const getCategorizedRoot = (data) => {
    const hasCategories = (obj) => obj && typeof obj === 'object' && Object.keys(obj).some(k => k.startsWith('category_'));
    if (hasCategories(data.output)) return data.output;
    if (hasCategories(data)) return data;
    return null;
};

const applyStylesToWorksheet = (ws, rowStyles, merges) => {
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    rowStyles.forEach((styleDef, rowIndex) => {
        if (!styleDef) return;
        if (typeof styleDef === 'string') {
            const style = XL_STYLES[styleDef];
            if (!style) return;
            for (let c = range.s.c; c <= range.e.c; c++) {
                const cellRef = XLSX.utils.encode_cell({ r: rowIndex, c });
                if (ws[cellRef]) ws[cellRef].s = style;
            }
        } else if (typeof styleDef === 'object') {
            Object.entries(styleDef).forEach(([colStr, styleKey]) => {
                const col = parseInt(colStr);
                const style = XL_STYLES[styleKey];
                if (!style) return;
                const cellRef = XLSX.utils.encode_cell({ r: rowIndex, c: col });
                if (ws[cellRef]) ws[cellRef].s = style;
            });
        }
    });
    // Apply merges
    if (merges && merges.length > 0) {
        ws['!merges'] = merges;
    }
};

// Helper to add a merge for A-H on a given row
const addMerge = (merges, rowIndex) => {
    merges.push({ s: { r: rowIndex, c: 0 }, e: { r: rowIndex, c: 7 } });
};

const exportCategorizedValue = (value, ws_data, rowStyles, merges, depth = 0) => {
    if (value === null || value === undefined) {
        ws_data.push(['N/A']);
        rowStyles.push('cell');
        return;
    }
    if (Array.isArray(value)) {
        if (value.length === 0) {
            ws_data.push(['Empty']);
            rowStyles.push('cell');
            return;
        }
        const isPrimitiveArray = value.every(v => typeof v !== 'object' || v === null);
        if (isPrimitiveArray) {
            value.forEach((v, i) => {
                ws_data.push([`Item ${i + 1}`, v]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            });
        } else {
            // Check if all items are flat objects (no nested objects/arrays)
            const allFlatObjects = value.every(item =>
                typeof item === 'object' && item !== null &&
                Object.values(item).every(v =>
                    v === null || typeof v !== 'object'
                )
            );

            if (allFlatObjects) {
                // Render as a proper table with headers — nested depth, don't hide
                const allKeys = [...new Set(value.flatMap(item => Object.keys(item)))];
                ws_data.push(allKeys.map(k => _.startCase(k)));
                rowStyles.push('tableHeader');
                value.forEach(item => {
                    ws_data.push(allKeys.map(k => item[k] ?? ''));
                    rowStyles.push('cell');
                });
            } else {
                // Mixed or nested objects — render as labeled groups
                value.forEach((item, index) => {
                    const rowIdx = ws_data.length;
                    ws_data.push([`Item ${index + 1}`]);
                    rowStyles.push('subHeader');
                    addMerge(merges, rowIdx);
                    if (typeof item === 'object' && item !== null) {
                        // Nested items: depth+1, don't hide
                        Object.entries(item).forEach(([k, v]) => {
                            if (Array.isArray(v) || (typeof v === 'object' && v !== null)) {
                                const subRowIdx = ws_data.length;
                                ws_data.push([_.startCase(k)]);
                                rowStyles.push('subHeader');
                                addMerge(merges, subRowIdx);
                                exportCategorizedValue(v, ws_data, rowStyles, merges, depth + 1);
                            } else {
                                ws_data.push([_.startCase(k), v]);
                                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                            }
                        });
                    } else {
                        ws_data.push(['', item]);
                        rowStyles.push('cell');
                    }
                    ws_data.push([]);
                    rowStyles.push(null);
                });
            }
        }
    } else if (typeof value === 'object') {
        const entries = Object.entries(value);
        entries.forEach(([key, val]) => {
            if (Array.isArray(val) || (typeof val === 'object' && val !== null)) {
                const rowIdx = ws_data.length;
                ws_data.push([_.startCase(key)]);
                rowStyles.push('subHeader');
                addMerge(merges, rowIdx);
                exportCategorizedValue(val, ws_data, rowStyles, merges, depth + 1);
                ws_data.push([]);
                rowStyles.push(null);
            } else {
                ws_data.push([_.startCase(key), val]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            }
        });
    } else {
        ws_data.push(['', value]);
        rowStyles.push('cell');
    }
};

export default function ProcessFiles({ projectId, refreshKey = 0, incomingFileIds, onOpenSummary }) {
    const token = localStorage.getItem("token");
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const userRole = useRecoilValue(userRoleState);
    const userAccount = useRecoilValue(userAccountState);
    const userId = useRecoilValue(userIdState);
    const userDetails = useRecoilValue(userDetailsState);
    const isReadOnly = userRole === "customer" || userRole === "employee" || userAccount?.account_type === "customer";

    // State management
    const [allFiles, setAllFiles] = useState([]);
    const [filteredFiles, setFilteredFiles] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedUploader, setSelectedUploader] = useState("");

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
    const [checkingViewId, setCheckingViewId] = useState(null);

    const [stage, setStage] = useState(null);

    const [originalData, setOriginalData] = useState(null);
    const [editedData, setEditedData] = useState(null);
    const [changes, setChanges] = useState([]);
    const [selectedProcess, setSelectedProcess] = useState(null);
    const [notes, setNotes] = useState({});
    const DRAFT_KEY = `diyva.drafts.${projectId}`;
    const [drafts, setDrafts] = useState(() => {
        try {
            return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "{}").drafts || {};
        } catch {
            return {};
        }
    });
    const [showProcessConfirmationPopup, setShowProcessConfirmationPopup] = useState(false);
    const [processFileType, setProcessFileType] = useState("qrf");
    const [showProcessHistory, setShowProcessHistory] = useState(false);
    const [selectedProcessForHistory, setSelectedProcessForHistory] = useState(null);
    const [approveAfterSave, setApproveAfterSave] = useState(false);
    const [showSharePopup, setShowSharePopup] = useState(false);
    const [processToShare, setProcessToShare] = useState(null);
    const [selectedPartners, setSelectedPartners] = useState([]);
    const [openActionMenu, setOpenActionMenu] = useState(null);
    // Wind-load runs per process, always read from the backend (never remembered locally).
    const [windRunsByProcess, setWindRunsByProcess] = useState({});
    const [searchParams, setSearchParams] = useSearchParams();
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

    // Saved drafts survive a refresh (per project, this browser session). A draft is
    // dropped once a newer revision of its document exists, so it can never overwrite it.
    useEffect(() => {
        if (!projectId) return;
        try {
            const stored = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "{}");
            const versions = { ...(stored.versions || {}) };
            const stale = [];
            processes.forEach((p) => {
                if (!drafts[p.process_id]) return;
                if (versions[p.process_id] === undefined) versions[p.process_id] = p.version;
                else if (versions[p.process_id] !== p.version) stale.push(p.process_id);
            });
            if (stale.length) {
                setDrafts((prev) => {
                    const next = { ...prev };
                    stale.forEach((id) => delete next[id]);
                    return next;
                });
                stale.forEach((id) => delete versions[id]);
            }
            sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ drafts, versions }));
        } catch {
            /* storage unavailable or full: drafts stay in memory only */
        }
    }, [drafts, processes, projectId, DRAFT_KEY]);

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

    // Apply filters whenever they change
    useEffect(() => {
        let files = [...allFiles];

        if (selectedUploader) {
            files = files.filter((file) => file.companyName === selectedUploader);
        }

        if (searchQuery) {
            const lowercasedQuery = searchQuery.toLowerCase();
            files = files.filter(
                (file) =>
                    file.filename.toLowerCase().includes(lowercasedQuery) ||
                    file.created_at.toLowerCase().includes(lowercasedQuery)
            );
        }
        setFilteredFiles(files);
    }, [searchQuery, selectedUploader, allFiles]);

    const toggleSelect = (fileId) => {
        setSelectedFiles((prev) =>
            prev.includes(fileId)
                ? prev.filter((id) => id !== fileId)
                : [...prev, fileId]
        );
    };

    const handleCreateProcess = () => {
        if (!selectedFiles.length) return;
        setShowProcessConfirmationPopup(true);
    };

    // ✅ START PROCESSING - API 3 (process-files)
    const startProcessing = async () => {
        // console.log("File type selected for processing:", processFileType);
        setProcessFilesLoading(true);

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
            toast.success("Files processing started!");
        } catch (err) {
            console.error(err);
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

    const normalizeQrfData = (data) => {
        if (!data || typeof data !== "object") return data;
        const normalized = _.cloneDeep(data);
        // Mirror the normalization QRFForm performs on initialData so that the
        // diff baseline matches the form state. Without this, field_mapping_rules
        // get merged into the root of editedData but not originalData, causing
        // every mapped category to appear as a change even when untouched.
        if (normalized.field_mapping_rules && typeof normalized.field_mapping_rules === "object") {
            Object.entries(normalized.field_mapping_rules).forEach(([key, value]) => {
                if (key.startsWith("category_") && value !== null && value !== undefined) {
                    normalized[key] = value;
                }
            });
        }
        return normalized;
    };

    const handleView = (process, readOnly) => {
        // console.log("****************", process);
        if (process.process_type.toLowerCase() !== "qrf" && process.process_type.toLowerCase() !== "boq") {
            toast.warn("Verification for this file type is not yet supported.");
            return;
        }
        setSelectedProcess(process);
        const normalizedOriginal = normalizeQrfData(process.process_json);
        setOriginalData(normalizedOriginal);
        if (drafts[process.process_id]) {
            setEditedData(drafts[process.process_id]);
            // console.log("inside if");
        } else {
            setEditedData(normalizedOriginal);
            // console.log("inside else");
        }
        setStage(readOnly ? "reviewing" : "editing");
    };

    const handleFormSubmit = (data, options = { approve: false }) => {
        setApproveAfterSave(options.approve || false);
        const detectedChanges = diffFields(originalData, data);
        setEditedData(data);
        setDrafts((prev) => ({ ...prev, [selectedProcess.process_id]: data }));
        setChanges(detectedChanges);
        setStage("reviewing");
        setNotes({});
    };

    const handleApproveProcessFile = async (processId) => {
        if (isReadOnly) throw new Error("Your role cannot approve QRF data.");
        const approveRes = await fetch(
            `${backendUrl}/project/approve-process-file/${projectId}/${processId}`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );
        const approveData = await approveRes.json().catch(() => ({}));
        if (!approveRes.ok) {
            throw new Error(
                approveData.message || "Failed to approve process file."
            );
        }
        return approveData;
    };

    const getAllEmptyDimGeoPaths = (data) => {
        if (!data || typeof data !== 'object') return [];
        const isEmpty = (v) => v === null || v === undefined || (typeof v === 'string' && (v.trim() === '' || v.trim().toUpperCase() === 'NA' || v.trim().toUpperCase() === 'N/A'));
        const paths = [];
        const walk = (obj, path) => {
            if (Array.isArray(obj)) {
                for (let i = 0; i < obj.length; i++) {
                    walk(obj[i], `${path}[${i}]`);
                }
            } else if (obj && typeof obj === 'object') {
                for (const [k, v] of Object.entries(obj)) {
                    walk(v, path ? `${path}.${k}` : k);
                }
            } else {
                const lower = path.toLowerCase();
                // Mandatory: ALL Client & Project Info fields + only areas[*] under Dimensions & Geometry
                const isClientProject = lower.includes('category_2_client_project_info') || lower.includes('client & project info');
                const isDimGeo = lower.includes('category_4_dimensions_geometry') || lower.includes('dimension') || lower.includes('geometry');
                const isMandatory = isClientProject || (isDimGeo && lower.includes('areas['));
                if (isMandatory && isEmpty(obj)) {
                    paths.push(path);
                }
            }
        };
        walk(data, '');
        return paths;
    };

    const flashEmptyCells = (paths) => {
        setTimeout(() => {
            paths.forEach((path, idx) => {
                const el = document.querySelector(`[data-qrf-path="${path}"]`);
                if (el) {
                    if (idx === 0) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        el.focus();
                    }
                    // Use inline styles (highest specificity) so :focus classes can't override the red flash
                    const origBoxShadow = el.style.boxShadow;
                    const origBorderColor = el.style.borderColor;
                    el.style.boxShadow = '0 0 0 2px rgb(239, 68, 68)';
                    el.style.borderColor = 'rgb(239, 68, 68)';
                    setTimeout(() => {
                        el.style.boxShadow = origBoxShadow;
                        el.style.borderColor = origBorderColor;
                    }, 3000);
                }
            });
        }, 150);
    };

    // Deep link from the QRF screen: /projects/:id/extraction?review=<process_id>
    useEffect(() => {
        const reviewId = searchParams.get("review");
        if (!reviewId || processes.length === 0) return;
        const target = processes.find((x) => x.process_id === reviewId);
        if (target) handleView(target, isReadOnly || target.status === "approved");
        const next = new URLSearchParams(searchParams);
        next.delete("review");
        setSearchParams(next, { replace: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [processes, searchParams]);

    // Re-reads the document from the server so a save/approval never overwrites a
    // revision someone else changed or already approved while this one was open.
    const fetchCurrentRevision = async (process) => {
        const latest = (await listProcesses(projectId)).find((x) => x.process_id === process.process_id);
        if (!latest) throw new Error("This document no longer exists. Refresh the list.");
        if (latest.version !== process.version) {
            throw new Error(`A newer revision (v${latest.version}) exists. Close this review and open the latest revision.`);
        }
        if (latest.status === "approved") throw new Error("This revision has already been approved.");
        if (latest.status !== "pending_verification") {
            throw new Error(`This document is "${String(latest.status).replaceAll("_", " ")}" and cannot be edited now.`);
        }
        return latest;
    };

    const handleVerifyConfirm = async () => {
        if (!selectedProcess || processFilesLoading) return;
        if (isReadOnly) {
            toast.error("Your role can view QRF data but cannot save or approve changes.");
            return;
        }
        if (changes.some((c) => (notes[c.path] || "").trim().length < 10)) {
            toast.error("Add a note of at least 10 characters for every changed value.");
            return;
        }

        if (approveAfterSave) {
            const emptyPaths = getAllEmptyDimGeoPaths(editedData);
            if (emptyPaths.length > 0) {
                toast.error(`Cannot approve: ${emptyPaths.length} Dimension & Geometry field(s) have empty/NA values. Please fill them in before approving.`);
                setStage("editing");
                flashEmptyCells(emptyPaths);
                return;
            }
        }

        setProcessFilesLoading(true);
        let changesSaved = false;

        try {
            await fetchCurrentRevision(selectedProcess);
            if (changes.length === 0 && approveAfterSave) {
                await handleApproveProcessFile(selectedProcess.process_id);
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

                const payload = {
                    process_id: selectedProcess.process_id,
                    project_id: projectId,
                    process_type: selectedProcess.process_type,
                    process_json: editedData,
                    comment_json: comment_json,
                };

                const res = await fetch(`${backendUrl}/project/update-process-file`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(payload),
                });

                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    throw new Error(data.message || "Failed to save process file.");
                }

                // Confirm the save actually persisted, and follow the revision the server now holds.
                const saved = (await listProcesses(projectId)).find((x) => x.process_id === selectedProcess.process_id);
                // Only reject a save that visibly did nothing (server data still equals the
                // pre-edit data); the server may legitimately reshape the saved JSON.
                if (!saved || _.isEqual(normalizeQrfData(saved.process_json), normalizeQrfData(originalData))) {
                    throw new Error("The server did not store your changes. Nothing was approved; please retry.");
                }
                changesSaved = true;
                setSelectedProcess(saved);
                if (approveAfterSave) {
                    await handleApproveProcessFile(saved.process_id);
                    toast.success("Process saved and approved successfully!");
                } else {
                    toast.success("Process saved successfully!");
                }
            }

            await loadProcesses();
            setDrafts((prev) => {
                const newDrafts = { ...prev };
                delete newDrafts[selectedProcess.process_id];
                return newDrafts;
            });
            setStage(null);
            setSelectedProcess(null);
            setChanges([]);
            setNotes({});
            setEditedData(null);
            setOriginalData(null);
            setApproveAfterSave(false);
        } catch (err) {
            console.error("Error processing file:", err);
            if (changesSaved && approveAfterSave) {
                // Edits are stored; only approval failed. Keep the screen open so
                // pressing Approve again retries approval without re-saving.
                setChanges([]);
                setOriginalData(editedData);
                toast.error(`Your changes were saved, but approval failed: ${err.message}. Press Approve to retry.`);
            } else {
                toast.error(`An error occurred: ${err.message}`);
            }
        } finally {
            setProcessFilesLoading(false);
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


    const generateExcel = (processData) => {
        if (!processData || !processData.process_json) {
            alert("No data available to generate Excel.");
            return;
        }

        if (processData.process_type === "qrf") {
            generateQRFExcel(processData);
        } else if (processData.process_type === "boq") {
            generateBOQExcel(processData);
        } else {
            alert("Unknown process type: " + processData.process_type);
        }
    };


    const generateQRFExcel = (qrfData) => {
        if (!qrfData || !qrfData.process_json) {
            alert("No QRF data available to generate Excel.");
            return;
        }

        const qrf = qrfData.process_json;
        const wb = XLSX.utils.book_new();
        const ws_data = [];
        const rowStyles = [];
        const merges = [];

        // No title row — start directly with content

        const format = detectQRFFormat(qrf);

        if (format === 'legacy') {
            const { meta, sections, Notes, MarketingContact } = qrf;

            if (meta) {
                const rowIdx = ws_data.length;
                ws_data.push(["Meta Information"]);
                rowStyles.push('sectionHeader');
                addMerge(merges, rowIdx);
                Object.entries(meta).forEach(([key, value]) => {
                    ws_data.push([_.startCase(key), value]);
                    rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                });
                ws_data.push([]);
                rowStyles.push(null);
            }

            if (sections) {
                Object.entries(sections).forEach(([sectionTitle, sectionItems]) => {
                    const rowIdx = ws_data.length;
                    ws_data.push([sectionTitle]);
                    rowStyles.push('sectionHeader');
                    addMerge(merges, rowIdx);
                    if (Array.isArray(sectionItems)) {
                        if (sectionItems.length > 0) {
                            const keys = Object.keys(sectionItems[0]);
                            if (keys.length > 0) {
                                ws_data.push(keys.map(_.startCase));
                                rowStyles.push('tableHeader');
                                sectionItems.forEach(item => {
                                    ws_data.push(keys.map(k => item[k] ?? ''));
                                    rowStyles.push('cell');
                                });
                            }
                        }
                    }
                    ws_data.push([]);
                    rowStyles.push(null);
                });
            }

            if (Notes && Array.isArray(Notes)) {
                const rowIdx = ws_data.length;
                ws_data.push(["Notes"]);
                rowStyles.push('sectionHeader');
                addMerge(merges, rowIdx);
                Notes.forEach((note, index) => {
                    ws_data.push([`Note ${index + 1}`, note]);
                    rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                });
                ws_data.push([]);
                rowStyles.push(null);
            }

            if (MarketingContact) {
                const rowIdx = ws_data.length;
                ws_data.push(["Marketing Contact"]);
                rowStyles.push('sectionHeader');
                addMerge(merges, rowIdx);
                ws_data.push([MarketingContact]);
                rowStyles.push('cell');
                ws_data.push([]);
                rowStyles.push(null);
            }
        } else if (format === 'categorized') {
            const root = getCategorizedRoot(qrf);
            const notes = qrf.Notes;

            if (root) {
                Object.entries(root).forEach(([categoryKey, categoryValue]) => {
                    const label = CATEGORY_LABELS[categoryKey] || _.startCase(categoryKey);
                    const rowIdx = ws_data.length;
                    ws_data.push([label]);
                    rowStyles.push('sectionHeader');
                    addMerge(merges, rowIdx);
                    exportCategorizedValue(categoryValue, ws_data, rowStyles, merges);
                    ws_data.push([]);
                    rowStyles.push(null);
                });
            }

            if (notes !== undefined) {
                const rowIdx = ws_data.length;
                ws_data.push(["Notes"]);
                rowStyles.push('sectionHeader');
                addMerge(merges, rowIdx);
                if (Array.isArray(notes)) {
                    notes.forEach((note, index) => {
                        ws_data.push([`Note ${index + 1}`, note]);
                        rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                    });
                } else {
                    ws_data.push([notes]);
                    rowStyles.push('cell');
                }
                ws_data.push([]);
                rowStyles.push(null);
            }
        } else {
            const rowIdx = ws_data.length;
            ws_data.push(["Unknown QRF format - raw data export"]);
            rowStyles.push('sectionHeader');
            addMerge(merges, rowIdx);
            ws_data.push([JSON.stringify(qrf, null, 2)]);
            rowStyles.push('cell');
        }

        const ws = XLSX.utils.aoa_to_sheet(ws_data);
        applyStylesToWorksheet(ws, rowStyles, merges);

        // Auto column widths — narrow for short values, wider for text
        const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
        const colWidths = [];
        for (let c = range.s.c; c <= range.e.c; c++) {
            let maxLen = 8;
            let allShort = true;
            for (let r = range.s.r; r <= range.e.r; r++) {
                const cellRef = XLSX.utils.encode_cell({ r, c });
                const cell = ws[cellRef];
                if (cell && cell.v !== undefined && cell.v !== null) {
                    const str = String(cell.v);
                    const len = str.length;
                    if (len > maxLen) maxLen = len;
                    if (len > 5) allShort = false;
                }
            }
            let width;
            if (allShort && maxLen <= 5) {
                width = Math.max(maxLen + 2, 10); // numbers / single letters
            } else if (maxLen <= 20) {
                width = maxLen + 4;
            } else {
                width = Math.min(maxLen + 2, 70);
            }
            colWidths.push({ wch: width });
        }
        ws['!cols'] = colWidths;

        XLSX.utils.book_append_sheet(wb, ws, "QRF");

        const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
        saveAs(
            new Blob([wbout], { type: "application/octet-stream" }),
            `QRF_${qrfData.process_id}.xlsx`
        );
    };


    const generateBOQExcel = (boqData) => {
        const boq = boqData.process_json;
        const { meta, sections, MarketingContact } = boq;

        const wb = XLSX.utils.book_new();
        const ws_data = [];
        const rowStyles = [];
        const merges = [];

        // No title row — start directly with content

        // Meta
        if (meta) {
            const rowIdx = ws_data.length;
            ws_data.push(["Project Information"]);
            rowStyles.push('sectionHeader');
            addMerge(merges, rowIdx);
            Object.entries(meta).forEach(([key, value]) => {
                ws_data.push([_.startCase(key), value]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            });
            ws_data.push([]);
            rowStyles.push(null);
        }

        // Sections
        if (sections) {
            Object.entries(sections).forEach(([sectionName, sectionObj]) => {
                const rowIdx = ws_data.length;
                ws_data.push([sectionName]);
                rowStyles.push('sectionHeader');
                addMerge(merges, rowIdx);

                if (sectionObj.items && sectionObj.items.length > 0) {
                    const headers = Object.keys(sectionObj.items[0]);
                    ws_data.push(headers.map(_.startCase));
                    rowStyles.push('tableHeader');

                    sectionObj.items.forEach(item => {
                        ws_data.push(headers.map(h => item[h] ?? ''));
                        rowStyles.push('cell');
                    });
                } else {
                    ws_data.push(["No items"]);
                    rowStyles.push('cell');
                }

                // Totals
                ws_data.push([]);
                rowStyles.push(null);
                if (sectionObj.grand_total_weight !== undefined) {
                    ws_data.push(["Grand Total Weight", sectionObj.grand_total_weight]);
                    rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                }
                if (sectionObj.grand_total_area !== undefined) {
                    ws_data.push(["Grand Total Area", sectionObj.grand_total_area]);
                    rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                }
                if (sectionObj.grand_unit_rate !== undefined) {
                    ws_data.push(["Grand Unit Rate", sectionObj.grand_unit_rate]);
                    rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                }

                ws_data.push([]);
                rowStyles.push(null);
            });
        }

        // Marketing Contact
        if (MarketingContact) {
            const rowIdx = ws_data.length;
            ws_data.push(["Marketing Contact"]);
            rowStyles.push('sectionHeader');
            addMerge(merges, rowIdx);
            ws_data.push([MarketingContact]);
            rowStyles.push('cell');
            ws_data.push([]);
            rowStyles.push(null);
        }

        const ws = XLSX.utils.aoa_to_sheet(ws_data);
        applyStylesToWorksheet(ws, rowStyles, merges);

        const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
        const colWidths = [];
        for (let c = range.s.c; c <= range.e.c; c++) {
            let maxLen = 8;
            let allShort = true;
            for (let r = range.s.r; r <= range.e.r; r++) {
                const cellRef = XLSX.utils.encode_cell({ r, c });
                const cell = ws[cellRef];
                if (cell && cell.v !== undefined && cell.v !== null) {
                    const str = String(cell.v);
                    const len = str.length;
                    if (len > maxLen) maxLen = len;
                    if (len > 5) allShort = false;
                }
            }
            let width;
            if (allShort && maxLen <= 5) {
                width = Math.max(maxLen + 2, 10);
            } else if (maxLen <= 20) {
                width = maxLen + 4;
            } else {
                width = Math.min(maxLen + 2, 70);
            }
            colWidths.push({ wch: width });
        }
        ws['!cols'] = colWidths;

        XLSX.utils.book_append_sheet(wb, ws, "BOQ");

        const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
        saveAs(
            new Blob([wbout], { type: "application/octet-stream" }),
            `BOQ_${boqData.process_id}.xlsx`
        );
    };


    const diffFields = (orig, edit, path = "") => {
        let diffs = [];
        if (
            typeof orig !== "object" ||
            orig === null ||
            typeof edit !== "object" ||
            edit === null
        ) {
            if (orig !== edit)
                diffs.push({ path: path || "root", from: orig, to: edit });
            return diffs;
        }
        if (Array.isArray(orig)) {
            if (!Array.isArray(edit)) return [{ path, from: orig, to: edit }];
            const max = Math.max(orig.length, edit.length);
            for (let i = 0; i < max; i++) {
                const p = `${path}[${i}]`;
                if (i >= orig.length)
                    diffs.push({ path: p, from: undefined, to: edit[i] });
                else if (i >= edit.length)
                    diffs.push({ path: p, from: orig[i], to: undefined });
                else diffs.push(...diffFields(orig[i], edit[i], p));
            }
            return diffs;
        }
        const keys = new Set([...Object.keys(orig), ...Object.keys(edit)]);
        keys.forEach((key) => {
            const p = path ? `${path}.${key}` : key;
            if (!(key in edit))
                diffs.push({ path: p, from: orig[key], to: undefined });
            else if (!(key in orig))
                diffs.push({ path: p, from: undefined, to: edit[key] });
            else diffs.push(...diffFields(orig[key], edit[key], p));
        });
        return diffs;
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

    const uploaders = [
        ...new Set(allFiles.map((file) => file.companyName).filter(Boolean)),
    ];

    const renderAction = (p, readOnly) => {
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
                            onClick={() => {
                                const versionList = p.original_process?.version_list || [];
                                if (versionList.length > 1) {
                                    setSelectedProcessForHistory(p.original_process);
                                    setShowProcessHistory(true);
                                } else {
                                    handleView(p, readOnly);
                                }
                            }}
                            className="tw-bg-yellow-50 tw-text-yellow-700 tw-px-2 tw-py-1 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1"
                        >
                            <Eye size={14} /> View
                        </button>
                    </div>
                );
            case "approved":
                return (
                    <div className="tw-flex tw-items-center">
                        <button
                            onClick={async () => {
                                const versionList = p.original_process?.version_list || [];
                                if (versionList.length > 1) {
                                    setSelectedProcessForHistory(p.original_process);
                                    setShowProcessHistory(true);
                                    return;
                                }
                                // Only 1 version — check if wind calculations exist
                                setCheckingViewId(p.process_id);
                                try {
                                    const res = await fetch(
                                        `${backendUrl}/boq/calculation/process/${p.original_process?.process_id || p.process_id}`,
                                        { headers: { Authorization: `Bearer ${token}` } }
                                    );
                                    if (res.status === 404) {
                                        handleView(p, readOnly);
                                        return;
                                    }
                                    if (!res.ok) {
                                        handleView(p, readOnly);
                                        return;
                                    }
                                    const json = await res.json();
                                    const windCount = (json.data || []).length;
                                    if (windCount > 0) {
                                        setSelectedProcessForHistory(p.original_process);
                                        setShowProcessHistory(true);
                                    } else {
                                        handleView(p, readOnly);
                                    }
                                } catch {
                                    handleView(p, readOnly);
                                } finally {
                                    setCheckingViewId(null);
                                }
                            }}
                            disabled={checkingViewId === p.process_id}
                            className={`tw-bg-blue-50 tw-text-blue-700 tw-px-2 tw-py-1 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 ${checkingViewId === p.process_id ? "tw-opacity-70 tw-cursor-wait" : ""}`}
                        >
                            {checkingViewId === p.process_id ? (
                                <Loader2 className="tw-animate-spin" size={14} />
                            ) : (
                                <Eye size={14} />
                            )}
                            View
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
        <div className="tw-relative tw-flex tw-flex-col tw-w-full tw-h-full tw-bg-gray-50">
            {/* ✅ PAGE LOADING OVERLAY */}
            {/* {isPageLoading && (
                <div className="tw-absolute tw-inset-0 tw-bg-black tw-bg-opacity-50 tw-flex tw-items-center tw-justify-center tw-z-50">
                    <Loader2 className="tw-animate-spin tw-text-white" size={48} />
                </div>
            )} */}

            <div className="tw-flex tw-flex-col md:tw-flex-row tw-flex-1 tw-overflow-scroll">
                {/* File Selection Panel */}
                {isProjectPage && (
                    <div className="tw-w-full md:tw-w-[40%] lg:tw-w-1/3 tw-p-3 tw-border-r tw-flex tw-flex-col tw-bg-white">
                        <h3 className="tw-font-medium tw-mb-2 tw-text-gray-700">
                            Available Files
                        </h3>

                        {/* ✅ COMPANIES LOADING - Inline in left panel */}
                        {companiesLoading ? (
                            <div className="tw-flex tw-items-center tw-justify-center tw-h-full">
                                <div className="tw-flex tw-flex-col tw-items-center">
                                    <Loader2 className="tw-animate-spin tw-text-blue-600 tw-mb-2" size={24} />
                                    <span className="tw-text-sm tw-text-gray-600">Loading files...</span>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="tw-mb-2 tw-flex tw-flex-col sm:tw-flex-row tw-gap-2">
                                    <input
                                        type="text"
                                        placeholder="Search by name"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="tw-w-full tw-p-1.5 tw-border tw-rounded tw-text-sm"
                                    />
                                    <select
                                        value={selectedUploader}
                                        onChange={(e) => setSelectedUploader(e.target.value)}
                                        className="tw-w-full sm:tw-w-auto tw-p-1.5 tw-border tw-rounded tw-text-sm"
                                    >
                                        <option value="">All Uploaders</option>
                                        {uploaders.map((uploader) => (
                                            <option key={uploader} value={uploader}>
                                                {uploader}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="tw-flex-1 tw-overflow-y-auto">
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
                                            <h4 className="tw-font-semibold tw-text-gray-600 tw-text-sm tw-mb-1">
                                                {companyName}
                                            </h4>
                                            {files.map((f, index) => (
                                                <div
                                                    key={f.file_id || index}
                                                    className={`tw-flex tw-items-center tw-p-2 tw-rounded tw-mb-1 tw-text-sm ${selectedFiles.includes(f.file_id)
                                                        ? "tw-bg-blue-50 tw-border-blue-200"
                                                        : "tw-bg-gray-50 tw-border-gray-200 hover:tw-bg-gray-100"
                                                        }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedFiles.includes(f.file_id)}
                                                        onChange={() => toggleSelect(f.file_id)}
                                                        className="tw-mr-2 tw-cursor-pointer"
                                                    />
                                                    <FileIcon
                                                        size={16}
                                                        className="tw-text-gray-400 tw-mr-2"
                                                    />
                                                    <div className="tw-truncate">
                                                        <div className="tw-truncate">
                                                            <a
                                                                href={f.file_url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="tw-truncate tw-text-blue-600 hover:tw-underline tw-cursor-pointer"
                                                                title={f.filename}
                                                            >
                                                                {f.filename}
                                                            </a>
                                                        </div>
                                                        <div className="tw-text-xs tw-text-gray-500">
                                                            {formatDate(f?.created_at)} {" • "} {f.file_size} MB
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* Processes Table */}
                <div className="tw-w-full tw-p-3 tw-flex tw-flex-col tw-bg-white">
                    <div className="tw-flex tw-justify-between tw-items-center tw-mb-3">
                        <h3 className="tw-font-medium tw-text-gray-700">Processes ({processes.length})</h3>
                        <div className="tw-flex tw-gap-3 tw-items-center tw-pr-5">
                            <button
                                onClick={handleRemoveFailedProcess}
                                disabled={removingFailedLoading}
                                title="Remove Failed Process"
                                className="tw-text-red-500 hover:tw-text-red-600 disabled:tw-text-gray-400 disabled:tw-cursor-not-allowed tw-transition-colors"
                            >
                                {removingFailedLoading ? (
                                    <Loader2 className="tw-animate-spin tw-w-4 tw-h-4" />
                                ) : (
                                    <Trash2 className="tw-w-4 tw-h-4" />
                                )}
                            </button>


                            {/* <span className="tw-text-xs tw-text-gray-500">
                                {processes.length} total
                            </span> */}
                        </div>
                    </div>

                    {/* ✅ PROCESSES LOADING */}
                    {processesLoading ? (
                        <div className="tw-flex tw-items-center tw-justify-center tw-flex-1">
                            <div className="tw-flex tw-flex-col tw-items-center">
                                <Loader2 className="tw-animate-spin tw-text-blue-600 tw-mb-2" size={24} />
                                <span className="tw-text-sm tw-text-gray-600">Loading processes...</span>
                            </div>
                        </div>
                    ) : (
                        <div className="tw-flex-1 tw-overflow-y-auto">
                            {processes.length === 0 ? (
                                <div className="tw-text-center tw-text-gray-500 tw-pt-6 tw-text-sm">
                                    No processes yet
                                </div>
                            ) : (
                                <div className="tw-h-full tw-overflow-x-auto">
                                    <table className="tw-w-full tw-border-collapse tw-text-sm">
                                        <thead className="tw-bg-gray-50">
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
                                                        {p.process_id?.slice(0, 8)}...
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
                                                        {p.status.replaceAll("_", " ")}
                                                        {onOpenSummary && p.status !== "failed" && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onOpenSummary(p)}
                                                                className="tw-ml-2 tw-text-blue-600 hover:tw-underline tw-normal-case"
                                                            >
                                                                Summary
                                                            </button>
                                                        )}
                                                    </td>
                                                    <td className="tw-p-1.5">{renderAction(p, false)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Footer */}
            {isProjectPage && (
                <div className="tw-border-t tw-p-2 tw-flex tw-justify-between tw-items-center tw-bg-white">
                    <div className="tw-text-sm tw-text-gray-600">
                        {selectedFiles.length} selected
                    </div>
                    <button
                        onClick={handleCreateProcess}
                        disabled={!selectedFiles.length || processFilesLoading}
                        className="tw-flex tw-items-center tw-gap-1 tw-bg-blue-600 tw-text-white tw-px-3 tw-py-1.5 tw-rounded tw-text-sm disabled:tw-bg-gray-400"
                    >
                        {/* ✅ PROCESS FILES LOADING - Button loading state */}
                        {processFilesLoading ? (
                            <>
                                <Loader2 className="tw-animate-spin" size={14} />
                                Processing...
                            </>
                        ) : (
                            <>
                                <Play size={14} /> Process
                            </>
                        )}
                    </button>
                </div>
            )}

            {/* Edit Process Modal */}
            <EditProcessModal
                isOpen={stage === "editing"}
                onClose={() => setStage(null)}
                selectedProcess={selectedProcess}
                editedData={editedData}
                onFormSubmit={handleFormSubmit}
                onDownload={generateExcel}
                setDrafts={setDrafts}
                loadProcesses={loadProcesses}
            />

            {/* Human Verification Modal */}
            {stage === "reviewing" && (
                <HumanVerification
                    changes={changes}
                    notes={notes}
                    onNoteChange={(path, value) =>
                        setNotes((prev) => ({ ...prev, [path]: value }))
                    }
                    onConfirm={handleVerifyConfirm}
                    onCancel={() => setStage(null)}
                    creating={processFilesLoading}
                    onBack={() => setStage("editing")}
                    editedData={editedData}
                    approveAfterSave={approveAfterSave}
                />
            )}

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
                        handleFormSubmit={handleFormSubmit}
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
                            handleView(version, isReadOnly);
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

        </div>
    );
}