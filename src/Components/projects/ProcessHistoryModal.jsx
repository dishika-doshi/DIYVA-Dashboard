// src/Components/projects/ProcessHistoryModal.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, FileDown, X, File, Play, Loader2, Trash2, Box, Download } from "lucide-react";
import DynamicForm from "../Forms/DynamicForm";
import { formatDate } from "../../Utils/Functions/utils";
import { backendUrl, file_server_url } from "../../Utils/constant";
import { getPurlinGirtRuns, computePurlinGirtSummary, removePurlinGirtRun } from "../../Utils/purlinGirtHelper";

const StaadDownloadLinks = ({ files }) => {
    if (!files) return null;

    const links = [
        { key: "std", label: "Model (.std)" },
        { key: "anl", label: "Analysis (.anl)" },
        { key: "optimized_std", label: "Optimized (.std)" },
        { key: "result_zip", label: "Results ZIP" },
    ];

    return (
        <div className="tw-flex tw-flex-wrap tw-items-center tw-gap-2">
            {links.map(({ key, label }) => {
                const url = files[key];
                if (!url) return null;
                return (
                    <a
                        key={key}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="tw-flex tw-items-center tw-gap-1.5 tw-px-3 tw-py-1.5 tw-bg-white/20 hover:tw-bg-white/30 tw-text-white tw-text-xs tw-rounded tw-font-medium tw-transition-colors"
                    >
                        <Download size={14} />
                        {label}
                    </a>
                );
            })}
        </div>
    );
};

const ProcessHistoryModal = ({
    isOpen,
    onClose,
    processHistory,
    onDownload,
    handleFormSubmit,
    token,
    projectId,
    onProcessBOQ,
    processBOQLoading,
    onGenerateStaad,
    staadLoading,
    staadStatus,
    staadProgress,
    staadFiles,
    onDeleteAllGeneratedData,
    deleteAllLoading,
    onDeleteWindCalculation,
    deleteWindLoading,
    onDeleteVersion,
    onDeleteSuccess,
    onViewVersion,
    isReadOnly = false,
}) => {
    const navigate = useNavigate();
    const [selectedversionData, setSelecetedVersionData] = useState(null);
    const [pendingDelete, setPendingDelete] = useState(null);
    const [calculationVersions, setCalculationVersions] = useState([]);
    const [calcVersionsLoading, setCalcVersionsLoading] = useState(false);
    const [purlinGirtVersions, setPurlinGirtVersions] = useState([]);
    const [purlinGirtVersionsLoading, setPurlinGirtVersionsLoading] = useState(false);

    // Backend returns all project-level purlin-girt designs; filter to the current QRF/BOQ process.
    // Prefer exact process_id match, fall back to run_id correlation with wind calculations,
    // and use localStorage only as a temporary fallback while the API is still loading.
    const filteredPurlinGirtVersions = useMemo(() => {
        if (!processHistory?.process_id) return [];
        const windRunIds = new Set(calculationVersions.map((c) => c.run_id || c.id));
        const exactMatches = purlinGirtVersions.filter((v) => {
            if (v.process_id === processHistory.process_id) return true;
            if (v.process_id) return false;
            const runId = v.run_id || v.wind_run_id || v.source_run_id;
            return runId && windRunIds.has(runId);
        });

        // Only trust localStorage while the API list is still loading; once the backend
        // has responded, its list is the source of truth. This prevents stale/deleted IDs
        // (e.g. a run that exists in localStorage but not in the database) from appearing.
        let storedMatches = [];
        if (purlinGirtVersionsLoading) {
            try {
                const runs = getPurlinGirtRuns();
                const stored = runs[processHistory.process_id];
                if (stored?.design_run_id) {
                    const alreadyKnown =
                        exactMatches.some((v) => v.design_run_id === stored.design_run_id) ||
                        purlinGirtVersions.some((v) => v.design_run_id === stored.design_run_id);
                    if (!alreadyKnown) {
                        storedMatches.push({
                            design_run_id: stored.design_run_id,
                            project_id: projectId,
                            process_id: processHistory.process_id,
                            status: stored.status || "completed",
                            created_at: stored.created_at || new Date().toISOString(),
                            completed_at: stored.completed_at,
                            version: null,
                        });
                    }
                }
            } catch { /* ignore localStorage errors */ }
        }

        const combined = [...storedMatches, ...exactMatches];
        console.log("[PurlinGirt] filtered versions:", {
            processId: processHistory.process_id,
            exactMatches: exactMatches.length,
            storedMatches: storedMatches.length,
            totalVersions: purlinGirtVersions.length,
        });
        return combined;
    }, [purlinGirtVersions, processHistory?.process_id, calculationVersions, projectId, purlinGirtVersionsLoading]);

    const [purlinGirtSummaries, setPurlinGirtSummaries] = useState({});
    const fetchedSummaryIds = useRef(new Set());

    useEffect(() => {
        if (!token) return;
        const loadSummaries = async () => {
            const toFetch = filteredPurlinGirtVersions.filter(
                (v) => v.design_run_id && !fetchedSummaryIds.current.has(v.design_run_id)
            );
            if (toFetch.length === 0) return;

            const results = {};
            await Promise.all(
                toFetch.map(async (v) => {
                    const id = v.design_run_id;
                    fetchedSummaryIds.current.add(id);
                    try {
                        const res = await fetch(`${backendUrl}/boq/purlin-girt-design/${id}`, {
                            headers: { Authorization: `Bearer ${token}` },
                        });
                        console.log(`[PurlinGirt] design ${id} status:`, res.status);
                        if (!res.ok) {
                            results[id] = null;
                            return;
                        }
                        const json = await res.json();
                        console.log(`[PurlinGirt] design ${id} data:`, json.data);
                        results[id] = computePurlinGirtSummary(json.data) || null;
                    } catch (err) {
                        console.error(`[PurlinGirt] design ${id} fetch failed:`, err);
                        results[id] = null;
                    }
                })
            );
            setPurlinGirtSummaries((prev) => ({ ...prev, ...results }));
        };
        loadSummaries();
    }, [filteredPurlinGirtVersions, token]);

    // Clean up stale localStorage entries once the backend list has loaded.
    // If a stored run is not returned by the API, it is stale/deleted and should be removed.
    useEffect(() => {
        if (purlinGirtVersionsLoading) return;
        if (!processHistory?.process_id) return;
        const stored = getPurlinGirtRuns()[processHistory.process_id];
        if (stored?.design_run_id && !purlinGirtVersions.some((v) => v.design_run_id === stored.design_run_id)) {
            removePurlinGirtRun(processHistory.process_id);
        }
    }, [purlinGirtVersionsLoading, purlinGirtVersions, processHistory?.process_id]);

    const [desVersions, setDesVersions] = useState([]);
    const [desVersionsLoading, setDesVersionsLoading] = useState(false);

    const fetchCalculationVersions = useCallback(async () => {
        if (!processHistory?.process_id || !token) return;
        setCalcVersionsLoading(true);
        try {
            const res = await fetch(
                `${backendUrl}/boq/calculation/process/${processHistory.process_id}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.status === 404) {
                setCalculationVersions([]);
                return;
            }
            if (!res.ok) throw new Error("Failed to fetch wind calculation versions");
            const json = await res.json();
            const versions = json.data || [];
            setCalculationVersions(versions);
        } catch (err) {
            console.error("Failed to fetch wind calculation versions:", err);
            setCalculationVersions([]);
        } finally {
            setCalcVersionsLoading(false);
        }
    }, [processHistory?.process_id, token, setCalcVersionsLoading, setCalculationVersions]);

    const fetchPurlinGirtVersions = useCallback(async () => {
        if (!projectId || !token) return;
        setPurlinGirtVersionsLoading(true);
        try {
            const url = `${backendUrl}/boq/purlin-girt-design/project/${projectId}?limit=50`;
            console.log("[PurlinGirt] fetching versions:", url);
            const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
            if (res.status === 404) {
                console.log("[PurlinGirt] versions endpoint 404");
                setPurlinGirtVersions([]);
                return;
            }
            if (!res.ok) throw new Error(`Failed to fetch purlin & girt versions: ${res.status}`);
            const json = await res.json();
            console.log("[PurlinGirt] versions response:", json);
            setPurlinGirtVersions(json.data || []);
        } catch (err) {
            console.error("[PurlinGirt] Failed to fetch versions:", err);
            setPurlinGirtVersions([]);
        } finally {
            setPurlinGirtVersionsLoading(false);
        }
    }, [projectId, token, setPurlinGirtVersions, setPurlinGirtVersionsLoading]);

    const handleDeletePurlinGirt = (runId) => {
        setPendingDelete({
            type: "purlin_girt",
            title: "Delete Purlin & Girt Design",
            message: "Are you sure you want to delete this design run? This action cannot be undone.",
            action: async () => {
                const res = await fetch(`${backendUrl}/boq/purlin-girt-design/${runId}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) throw new Error("Failed to delete");
                try {
                    const runs = getPurlinGirtRuns();
                    const stored = runs[processHistory?.process_id];
                    if (stored?.design_run_id === runId) {
                        delete runs[processHistory.process_id];
                        localStorage.setItem("boqPurlinGirtRuns", JSON.stringify(runs));
                    }
                } catch { /* ignore */ }
                await fetchPurlinGirtVersions();
            },
        });
    };

    const fetchDESVersions = useCallback(async () => {
        if (!projectId || !token) return;
        setDesVersionsLoading(true);
        let apiVersions = [];
        try {
            const res = await fetch(
                `${backendUrl}/des/project/${projectId}?limit=50`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (res.status === 404) {
                apiVersions = [];
            } else if (!res.ok) {
                apiVersions = [];
            } else {
                const json = await res.json();
                apiVersions = json.data || [];
            }
        } catch {
            apiVersions = [];
        }

        // Only show DES runs linked to the current process.
        const currentProcessId = processHistory?.process_id;
        if (currentProcessId) {
            apiVersions = apiVersions.filter((v) => v.process_id === currentProcessId);
        }

        setDesVersions(apiVersions);
        setDesVersionsLoading(false);
    }, [projectId, token, processHistory?.process_id, setDesVersions, setDesVersionsLoading]);

    const handleDeleteDES = (runId) => {
        setPendingDelete({
            type: "des",
            title: "Delete DES Run",
            message: "Are you sure you want to delete this DES calculation? This action cannot be undone.",
            action: async () => {
                const res = await fetch(`${backendUrl}/des/calculation/${runId}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) throw new Error("Failed to delete");
                await fetchDESVersions();
            },
        });
    };

    useEffect(() => {
        fetchCalculationVersions();
        fetchPurlinGirtVersions();
        fetchDESVersions();
    }, [processHistory?.process_id, projectId, token, fetchCalculationVersions, fetchDESVersions, fetchPurlinGirtVersions]);

    if (!isOpen) return null;
    const formatDuration = (startDate, endDate) => {
        // If start/end missing/null/empty => "--"
        if (!startDate || !endDate || startDate === "" || endDate === "") return "--";

        const start = new Date(startDate);
        const end = new Date(endDate);

        // If invalid date => "--"
        if (isNaN(start) || isNaN(end)) return "--";

        const diffMs = end - start;
        const diffMins = Math.floor(diffMs / 60000);

        // If 0 min OR negative => "--"
        if (diffMins <= 0) return "--";

        const diffHours = Math.floor(diffMins / 60);
        const remainingMins = diffMins % 60;

        return diffHours > 0
            ? `${diffHours}h ${remainingMins}m`
            : `${diffMins}m`;
    };

    // toast.info(`len - ${processHistory.length}`)

    const boqs = processHistory?.version_list?.filter(
        (p) => p.process_type.toLowerCase() === "boq"
    ).sort((a, b) => b.version - a.version) || [];

    const qrfs = processHistory?.version_list?.filter(
        (p) => p.process_type.toLowerCase() === "qrf"
    ).sort((a, b) => b.version - a.version) || [];

    const others = processHistory?.version_list?.filter(
        (p) => p.process_type.toLowerCase() !== "boq" && p.process_type.toLowerCase() !== "qrf"
    ).sort((a, b) => b.version - a.version) || [];

    const sortedVersions = [...boqs, ...qrfs, ...others];

    const fileDetails = processHistory?.version_list[processHistory?.version_list?.length - 1]?.metadata?.file_details || [];

    const hasCalculations =
        filteredPurlinGirtVersions.length > 0 ||
        desVersions.length > 0 ||
        calculationVersions.length > 0 ||
        purlinGirtVersionsLoading ||
        desVersionsLoading ||
        calcVersionsLoading;

    const latestVersion = sortedVersions[0];
    const canProcessBOQ = latestVersion &&
        (latestVersion?.process_type?.toLowerCase() === "qrf" || latestVersion?.process_type?.toLowerCase() === "boq") &&
        latestVersion?.status?.toLowerCase() === "approved";

    // console.log(processHistory)

    return (
        <>
            <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-50">
                <div className="tw-bg-white tw-rounded-lg tw-w-full sm:tw-w-11/12 tw-max-w-6xl tw-shadow-2xl tw-flex tw-flex-col tw-max-h-[90vh]">
                    {/* Header */}
                    <div className="tw-flex tw-justify-between tw-items-center tw-px-6 tw-py-4 tw-bg-gradient-to-r tw-from-blue-600 tw-to-indigo-700 tw-text-white tw-rounded-t-lg tw-border-b tw-border-gray-200">
                        <div>
                            <h2 className="tw-text-xl tw-font-bold">Process History</h2>
                            <p className="tw-text-sm tw-opacity-90">
                                {/* ID: {processHistory.process_id.slice(0, 8)}... */}
                                ID: {processHistory.process_id}
                            </p>
                        </div>
                        <div className="tw-flex tw-items-center tw-gap-3">
                            {canProcessBOQ && !isReadOnly && (
                                <>
                                    <button
                                        onClick={() => onProcessBOQ?.(latestVersion)}
                                        disabled={processBOQLoading || true}
                                        title="Process BOQ is temporarily disabled"
                                        className="tw-px-3 tw-py-2 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-2 tw-font-medium tw-transition-colors tw-bg-white/10 tw-text-white/60 tw-cursor-not-allowed"
                                    >
                                        <Play size={16} />
                                        <span className="tw-hidden sm:tw-inline">Process BOQ</span>
                                    </button>

                                    <button
                                        onClick={() => onGenerateStaad?.(latestVersion)}
                                        disabled={staadLoading}
                                        title="Generate STAAD model from this QRF/BOQ"
                                        className={`tw-px-3 tw-py-2 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-2 tw-font-medium tw-transition-colors ${staadLoading
                                            ? "tw-bg-white/30 tw-text-white/70 tw-cursor-not-allowed"
                                            : "tw-bg-white/20 hover:tw-bg-white/30 tw-text-white"
                                        }`}
                                    >
                                        {staadLoading ? (
                                            <>
                                                <Loader2 size={16} className="tw-animate-spin" />
                                                <span className="tw-hidden sm:tw-inline">
                                                    {staadStatus ? `${staadStatus} ${Math.round(staadProgress || 0)}%` : "Generating..."}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <Box size={16} />
                                                <span className="tw-hidden sm:tw-inline">Generate STAAD</span>
                                            </>
                                        )}
                                    </button>
                                </>
                            )}
                            {staadFiles?.files && (
                                <StaadDownloadLinks files={staadFiles.files} />
                            )}
                            {!isReadOnly && (
                                <button
                                    onClick={() => setPendingDelete({
                                        type: "all",
                                        title: "Delete All Generated Data",
                                        message: "WARNING: This will permanently delete ALL generated data for this process — including calculation runs, BOQ documents, and all processed document versions. This action cannot be undone.",
                                        action: () => onDeleteAllGeneratedData?.(processHistory?.process_id, onDeleteSuccess),
                                    })}
                                    disabled={deleteAllLoading}
                                    className={`tw-px-3 tw-py-2 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-2 tw-font-medium tw-transition-colors ${deleteAllLoading
                                        ? "tw-bg-red-400/50 tw-text-white/70 tw-cursor-not-allowed"
                                        : "tw-bg-red-500 hover:tw-bg-red-600 tw-text-white"
                                        }`}
                                    title="Delete All Generated Data"
                                >
                                    {deleteAllLoading ? (
                                        <Loader2 size={16} className="tw-animate-spin" />
                                    ) : (
                                        <Trash2 size={16} />
                                    )}
                                    <span className="tw-hidden sm:tw-inline">Delete All</span>
                                </button>
                            )}
                            <button
                                onClick={onClose}
                                className="tw-text-white hover:tw-bg-white/20 tw-p-2 tw-rounded-full tw-transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="tw-overflow-y-auto tw-flex-grow tw-flex tw-flex-col">
                        {/* Associated Files Section */}
                        {fileDetails.length > 0 && (
                            <div className="tw-px-6 tw-py-4 tw-border-b tw-border-gray-100 tw-bg-gray-50">
                                <div className="tw-flex tw-items-center tw-gap-2 tw-mb-3">
                                    <File size={18} className="tw-text-blue-600" />
                                    <h3 className="tw-font-semibold tw-text-gray-900 tw-text-sm tw-uppercase tw-tracking-wide">
                                        Associated Files ({fileDetails.length})
                                    </h3>
                                </div>
                                <div className="tw-space-y-1.5">
                                    {fileDetails?.map((file) => (
                                        <a
                                            key={file.file_id}
                                            href={`${file_server_url}${file.file_path}`}
                                            target="_blank"
                                            className="tw-flex tw-items-center tw-gap-2 tw-py-1.5 tw-px-2 tw-text-sm tw-text-gray-700 hover:tw-text-blue-600 tw-transition-colors"
                                        >
                                            <span className="tw-text-gray-400">•</span>
                                            <span className="tw-truncate">{file.filename}</span>
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Version History Section */}
                        <div className="tw-px-6 tw-py-4 tw-flex-grow tw-flex tw-flex-col">
                            <h3 className="tw-font-semibold tw-text-gray-900 tw-mb-3 tw-text-sm tw-uppercase tw-tracking-wide">
                                Version History ({sortedVersions.length})
                            </h3>
                            <div className="tw-overflow-x-auto tw-flex-grow">
                                <table className="tw-w-full tw-border-collapse tw-text-sm">
                                    <thead className="tw-sticky tw-top-0">
                                        <tr className="tw-bg-gray-50 tw-border-b tw-border-gray-200">
                                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                Process Type
                                            </th>
                                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                Version
                                            </th>
                                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                Status
                                            </th>
                                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                {/* Created At */}
                                                Start Time
                                            </th>
                                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                {/* Updated At */}
                                                End Time
                                            </th>
                                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                Process Time
                                            </th>
                                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                Created By
                                            </th>
                                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                Updated By
                                            </th>
                                            <th className="tw-px-4 tw-py-3 tw-text-center tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">
                                                Actions
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="tw-divide-y tw-divide-gray-100">
                                        {sortedVersions.map((version, index) => {
                                            const status = version?.status?.toLowerCase();
                                            const isDisable = status === "processing" || status === "timeout";
                                            const isLastRow = index === sortedVersions.length - 1;

                                            return (
                                                <tr
                                                    key={version.version}
                                                    className="hover:tw-bg-blue-50 tw-transition-colors"
                                                >
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">
                                                        {version?.process_type?.toUpperCase() || "--"}

                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">
                                                        v{version.version}
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs">
                                                        <span
                                                            className={`tw-inline-block tw-px-2.5 tw-py-1 tw-rounded-full tw-font-medium tw-capitalize tw-whitespace-nowrap ${status === "completed"
                                                                ? "tw-bg-green-100 tw-text-green-800"
                                                                : status === "processing"
                                                                    ? "tw-bg-blue-100 tw-text-blue-800"
                                                                    : status === "timeout"
                                                                        ? "tw-bg-red-100 tw-text-red-800"
                                                                        : status === "approved"
                                                                            ? "tw-bg-purple-100 tw-text-purple-800"
                                                                            : "tw-bg-gray-100 tw-text-gray-800"
                                                                }`}
                                                        >
                                                            {version?.status?.replaceAll("_", " ")}
                                                        </span>
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600 tw-whitespace-nowrap">
                                                        {/* {version?.created_at
                                                            ? new Date(version.created_at).toLocaleString()
                                                            : "--"} */}
                                                        {formatDate(version?.created_at)}
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600 tw-whitespace-nowrap">
                                                        {/* {new Date(version?.updated_at)?.toLocaleString()} */}
                                                        {formatDate(version?.updated_at)}
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900 tw-whitespace-nowrap">
                                                        {isLastRow
                                                            ? formatDuration(
                                                                version?.created_at,
                                                                version?.endTime
                                                            )
                                                            : "--"}
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">
                                                        {/* {version?.approved_by?.name || version?.verified_by?.name ||
                                                            version?.last_modified_by ||
                                                            "System"} */}
                                                        {isLastRow ? version?.created_by_name : (version?.approved_by?.name || version?.verified_by?.name)}
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">
                                                        {isLastRow ? status === "processing" ? "--" : "System" : version?.approved_by?.name || version?.verified_by?.name ||
                                                            version?.last_modified_by ||
                                                            "System"}
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs">
                                                        <div className="tw-flex tw-gap-2 tw-justify-center">
                                                            <button
                                                                disabled={isDisable}
                                                                onClick={() => {
                                                                    if (onViewVersion) {
                                                                        onViewVersion(version);
                                                                    } else {
                                                                        setSelecetedVersionData(version);
                                                                    }
                                                                }}
                                                                className={`tw-px-3 tw-py-1.5 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 tw-font-medium tw-transition-all ${isDisable
                                                                    ? "tw-bg-gray-100 tw-text-gray-400 tw-cursor-not-allowed"
                                                                    : "tw-bg-blue-50 tw-text-blue-700 hover:tw-bg-blue-100 tw-border tw-border-blue-200"
                                                                    }`}
                                                                title={
                                                                    isDisable
                                                                        ? "Cannot view this version"
                                                                        : "View this version"
                                                                }
                                                            >
                                                                <Eye size={14} />
                                                                <span className="tw-hidden sm:tw-inline">View</span>
                                                            </button>
                                                            {!isReadOnly && (
                                                                <button
                                                                    disabled={isDisable}
                                                                    onClick={() => setPendingDelete({
                                                                        type: "version",
                                                                        title: `Delete ${version?.process_type?.toUpperCase() || "Version"} v${version.version}`,
                                                                        message: `Are you sure you want to delete this version? This action cannot be undone.`,
                                                                        action: () => onDeleteVersion?.(version.process_id, onDeleteSuccess),
                                                                    })}
                                                                    className={`tw-px-3 tw-py-1.5 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 tw-font-medium tw-transition-all ${isDisable
                                                                        ? "tw-bg-gray-100 tw-text-gray-400 tw-cursor-not-allowed"
                                                                        : "tw-bg-red-50 tw-text-red-700 hover:tw-bg-red-100 tw-border tw-border-red-200"
                                                                        }`}
                                                                    title="Delete this version"
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Related Calculations Section */}
                        {hasCalculations && (
                            <div className="tw-px-6 tw-py-4 tw-border-t tw-border-gray-100 tw-bg-gray-50/50">
                                <h3 className="tw-font-semibold tw-text-gray-900 tw-mb-3 tw-text-sm tw-uppercase tw-tracking-wide">
                                    Related Calculations ({filteredPurlinGirtVersions.length + calculationVersions.length + desVersions.length})
                                </h3>
                                <div className="tw-overflow-x-auto">
                                    <table className="tw-w-full tw-border-collapse tw-text-sm">
                                        <thead>
                                            <tr className="tw-bg-gray-50 tw-border-b tw-border-gray-200">
                                                <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">Process Type</th>
                                                <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">Version</th>
                                                <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">Status</th>
                                                <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">Start Time</th>
                                                <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">End Time</th>
                                                <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">Process Time</th>
                                                <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">Created By</th>
                                                <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">Updated By</th>
                                                <th className="tw-px-4 tw-py-3 tw-text-center tw-text-xs tw-font-semibold tw-text-gray-700 tw-whitespace-nowrap">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="tw-divide-y tw-divide-gray-100">
                                            {desVersionsLoading && (
                                                <tr>
                                                    <td colSpan={9} className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-500 tw-text-center">
                                                        <Loader2 size={16} className="tw-animate-spin tw-inline tw-mr-2" />
                                                        Loading DES calculations...
                                                    </td>
                                                </tr>
                                            )}
                                            {desVersions.map((v) => (
                                                <tr key={v.des_run_id} className="hover:tw-bg-indigo-50 tw-transition-colors tw-bg-indigo-50/30">
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">DES</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">{v.version ? `v${v.version}` : "—"}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs">
                                                        <span className={`tw-inline-block tw-px-2.5 tw-py-1 tw-rounded-full tw-font-medium tw-capitalize tw-whitespace-nowrap ${(v.status || "pending") === "completed" ? "tw-bg-green-100 tw-text-green-800" : (v.status || "pending") === "failed" ? "tw-bg-red-100 tw-text-red-800" : "tw-bg-blue-100 tw-text-blue-800"}`}>
                                                            {(v.status || "pending").replace("_", " ")}
                                                        </span>
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600 tw-whitespace-nowrap">{formatDate(v.created_at)}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600 tw-whitespace-nowrap">{v.completed_at ? formatDate(v.completed_at) : "--"}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900 tw-whitespace-nowrap">{formatDuration(v.created_at, v.completed_at)}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">System</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">System</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs">
                                                        <div className="tw-flex tw-gap-2 tw-justify-center">
                                                            <button onClick={() => navigate(`/projects/${projectId}/des/${v.des_run_id}`)} className="tw-px-3 tw-py-1.5 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 tw-font-medium tw-transition-all tw-bg-indigo-50 tw-text-indigo-700 hover:tw-bg-indigo-100 tw-border tw-border-indigo-200" title="View DES">
                                                                <Eye size={14} /><span className="tw-hidden sm:tw-inline">View</span>
                                                            </button>
                                                            {!isReadOnly && (
                                                                <button onClick={() => handleDeleteDES(v.des_run_id)} disabled={deleteWindLoading} className={`tw-px-3 tw-py-1.5 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 tw-font-medium tw-transition-all ${deleteWindLoading ? "tw-bg-gray-100 tw-text-gray-400 tw-cursor-not-allowed" : "tw-bg-red-50 tw-text-red-700 hover:tw-bg-red-100 tw-border tw-border-red-200"}`} title="Delete DES">
                                                                    {deleteWindLoading ? <Loader2 size={14} className="tw-animate-spin" /> : <Trash2 size={14} />}
                                                                    <span className="tw-hidden sm:tw-inline">Delete</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {purlinGirtVersionsLoading && (
                                                <tr>
                                                    <td colSpan={9} className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-500 tw-text-center">
                                                        <Loader2 size={16} className="tw-animate-spin tw-inline tw-mr-2" />
                                                        Loading purlin &amp; girt calculations...
                                                    </td>
                                                </tr>
                                            )}
                                            {filteredPurlinGirtVersions.map((v) => (
                                                <tr key={v.design_run_id} className="hover:tw-bg-amber-50 tw-transition-colors tw-bg-amber-50/30">
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">
                                                        <div className="tw-flex tw-flex-col">
                                                            <span>Purlin &amp; Girt</span>
                                                            {purlinGirtSummaries[v.design_run_id] && (
                                                                <span className="tw-text-[10px] tw-text-gray-500 tw-font-normal">
                                                                    {purlinGirtSummaries[v.design_run_id]}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">{v.version ? `v${v.version}` : "—"}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs">
                                                        <span className={`tw-inline-block tw-px-2.5 tw-py-1 tw-rounded-full tw-font-medium tw-capitalize tw-whitespace-nowrap ${(v.status || "pending") === "completed" ? "tw-bg-green-100 tw-text-green-800" : (v.status || "pending") === "failed" ? "tw-bg-red-100 tw-text-red-800" : "tw-bg-blue-100 tw-text-blue-800"}`}>
                                                            {(v.status || "pending").replace("_", " ")}
                                                        </span>
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600 tw-whitespace-nowrap">{formatDate(v.created_at)}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600 tw-whitespace-nowrap">{v.completed_at ? formatDate(v.completed_at) : "--"}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900 tw-whitespace-nowrap">{formatDuration(v.created_at, v.completed_at)}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">System</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">System</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs">
                                                        <div className="tw-flex tw-gap-2 tw-justify-center">
                                                            <button onClick={() => navigate(`/projects/${projectId}/purlin-girt/${v.design_run_id}`)} className="tw-px-3 tw-py-1.5 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 tw-font-medium tw-transition-all tw-bg-amber-50 tw-text-amber-700 hover:tw-bg-amber-100 tw-border tw-border-amber-200" title="View Purlin & Girt Design">
                                                                <Eye size={14} /><span className="tw-hidden sm:tw-inline">View</span>
                                                            </button>
                                                            {!isReadOnly && (
                                                                <button onClick={() => handleDeletePurlinGirt(v.design_run_id)} disabled={deleteWindLoading} className={`tw-px-3 tw-py-1.5 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 tw-font-medium tw-transition-all ${deleteWindLoading ? "tw-bg-gray-100 tw-text-gray-400 tw-cursor-not-allowed" : "tw-bg-red-50 tw-text-red-700 hover:tw-bg-red-100 tw-border tw-border-red-200"}`} title="Delete Purlin & Girt Design">
                                                                    {deleteWindLoading ? <Loader2 size={14} className="tw-animate-spin" /> : <Trash2 size={14} />}
                                                                    <span className="tw-hidden sm:tw-inline">Delete</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {calcVersionsLoading && (
                                                <tr>
                                                    <td colSpan={9} className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-500 tw-text-center">
                                                        <Loader2 size={16} className="tw-animate-spin tw-inline tw-mr-2" />
                                                        Loading wind calculations...
                                                    </td>
                                                </tr>
                                            )}
                                            {calculationVersions.map((v) => (
                                                <tr key={v.run_id} className="hover:tw-bg-green-50 tw-transition-colors tw-bg-green-50/30">
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">Wind Load</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">{v.version ? `v${v.version}` : "Legacy"}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs">
                                                        <span className={`tw-inline-block tw-px-2.5 tw-py-1 tw-rounded-full tw-font-medium tw-capitalize tw-whitespace-nowrap ${(v.status || "pending") === "completed" ? "tw-bg-green-100 tw-text-green-800" : (v.status || "pending") === "failed" ? "tw-bg-red-100 tw-text-red-800" : "tw-bg-blue-100 tw-text-blue-800"}`}>
                                                            {(v.status || "pending").replace("_", " ")}
                                                        </span>
                                                    </td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600 tw-whitespace-nowrap">{formatDate(v.created_at)}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600 tw-whitespace-nowrap">{v.sections?.wind_calculation?.completed_at ? formatDate(v.sections.wind_calculation.completed_at) : "--"}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900 tw-whitespace-nowrap">{formatDuration(v.created_at, v.sections?.wind_calculation?.completed_at)}</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">System</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">System</td>
                                                    <td className="tw-px-4 tw-py-3 tw-text-xs">
                                                        <div className="tw-flex tw-gap-2 tw-justify-center">
                                                            <button onClick={() => navigate(`/projects/${projectId}/wind-load/${v.run_id}`)} className="tw-px-3 tw-py-1.5 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 tw-font-medium tw-transition-all tw-bg-green-50 tw-text-green-700 hover:tw-bg-green-100 tw-border tw-border-green-200" title="View Wind Load Calculation">
                                                                <Eye size={14} /><span className="tw-hidden sm:tw-inline">View</span>
                                                            </button>
                                                            {!isReadOnly && (
                                                                <button onClick={() => setPendingDelete({ type: "wind", title: `Delete Wind Load ${v.version ? `v${v.version}` : "Legacy"}`, message: "Are you sure you want to delete this wind load calculation? This action cannot be undone.", action: () => onDeleteWindCalculation?.(v.run_id, processHistory?.process_id, onDeleteSuccess) })} disabled={deleteWindLoading} className={`tw-px-3 tw-py-1.5 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-1 tw-font-medium tw-transition-all ${deleteWindLoading ? "tw-bg-gray-100 tw-text-gray-400 tw-cursor-not-allowed" : "tw-bg-red-50 tw-text-red-700 hover:tw-bg-red-100 tw-border tw-border-red-200"}`} title="Delete Wind Load Calculation">
                                                                    {deleteWindLoading ? <Loader2 size={14} className="tw-animate-spin" /> : <Trash2 size={14} />}
                                                                    <span className="tw-hidden sm:tw-inline">Delete</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Version Details Modal */}
            {selectedversionData && (
                <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-50">
                    <div className="tw-max-h-[90%] tw-overflow-hidden tw-bg-white tw-rounded-lg tw-w-11/12 tw-max-w-5xl tw-flex tw-flex-col tw-shadow-2xl">
                        {/* Modal Header */}
                        <div className="tw-flex tw-justify-between tw-items-center tw-px-6 tw-py-4 tw-bg-gradient-to-r tw-from-blue-600 tw-to-indigo-700 tw-text-white tw-border-b tw-border-gray-200">
                            <div>
                                <h1 className="tw-text-lg tw-font-bold">
                                    {selectedversionData?.process_type?.toUpperCase()} Review Form
                                </h1>
                                <p className="tw-opacity-90 tw-text-sm">
                                    Version {selectedversionData?.version} •{" "}
                                    {selectedversionData?.status?.replaceAll("_", " ")}
                                </p>
                            </div>
                            <div className="tw-flex tw-items-center tw-gap-3">
                                <button
                                    onClick={() => onDownload(selectedversionData)}
                                    className="tw-bg-green-500 hover:tw-bg-green-600 tw-text-white tw-px-4 tw-py-2 tw-rounded tw-text-sm tw-inline-flex tw-items-center tw-gap-2 tw-font-medium tw-transition-colors"
                                >
                                    <FileDown size={16} />
                                    <span className="tw-hidden sm:tw-inline">Download</span>
                                </button>
                                <button
                                    onClick={() => setSelecetedVersionData(null)}
                                    className="tw-text-white hover:tw-bg-white/20 tw-p-2 tw-rounded-full tw-transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Modal Content */}
                        <div className="tw-overflow-y-auto tw-flex-grow">
                            <DynamicForm
                                selectedProcess={selectedversionData}
                                processType={selectedversionData?.process_type}
                                initialData={selectedversionData?.process_json}
                                onSubmit={handleFormSubmit}
                                readOnly={isReadOnly}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {pendingDelete && (
                <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-[60]">
                    <div className="tw-bg-white tw-rounded-lg tw-w-full tw-max-w-md tw-shadow-2xl tw-p-6">
                        <div className="tw-flex tw-items-center tw-gap-3 tw-mb-4">
                            <div className="tw-w-10 tw-h-10 tw-rounded-full tw-bg-red-100 tw-flex tw-items-center tw-justify-center">
                                <Trash2 size={20} className="tw-text-red-600" />
                            </div>
                            <h3 className="tw-text-lg tw-font-bold tw-text-gray-900">
                                {pendingDelete.title}
                            </h3>
                        </div>
                        <p className="tw-text-gray-600 tw-mb-6">
                            {pendingDelete.message}
                        </p>
                        <div className="tw-flex tw-justify-end tw-gap-3">
                            <button
                                onClick={() => setPendingDelete(null)}
                                className="tw-px-4 tw-py-2 tw-bg-gray-100 hover:tw-bg-gray-200 tw-text-gray-700 tw-rounded tw-text-sm tw-font-medium tw-transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={async () => {
                                    await pendingDelete.action?.();
                                    setPendingDelete(null);
                                    await fetchCalculationVersions();
                                    await fetchPurlinGirtVersions();
                                    await fetchDESVersions();
                                }}
                                className="tw-px-4 tw-py-2 tw-bg-red-600 hover:tw-bg-red-700 tw-text-white tw-rounded tw-text-sm tw-font-medium tw-transition-colors"
                            >
                                Confirm Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </>
    );
};

export default ProcessHistoryModal;