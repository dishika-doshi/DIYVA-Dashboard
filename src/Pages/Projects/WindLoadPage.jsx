import React, { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useRecoilValue } from "recoil";
import { socketState } from "../../State/Socket";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

import { backendUrl } from "../../Utils/constant";
import { toast } from "react-toastify";
import TerrainAnalysis from "../../Components/projects/TerrainAnalysis";
import TerrainRationalePanel from "../../Components/projects/TerrainRationalePanel";
import {
    ChevronLeft,
    Wind,
    MapPin,
    Building2,
    Calculator,
    Download,
    Loader2,
    AlertCircle,
    AlertTriangle,
    CheckCircle,
    Clock,
    MinusCircle,
    FileText,
    Info,
} from "lucide-react";

const SECTION_NAMES = {
    wind_calculation: "Wind Load Calculation",
    girts_purlins: "Girts & Purlins",
    canopy: "Canopy Design",
    mezzanine: "Mezzanine Design",
    accessories: "Accessories",
    design_loads: "Design Loads",
    part_b_synthesis: "Cold Form Structures Synthesis",
    part_c_synthesis: "Civil & Sheeting Synthesis",
};

const StatusBadge = ({ status }) => {
    const styles = {
        pending: "tw-bg-gray-100 tw-text-gray-700",
        running: "tw-bg-blue-100 tw-text-blue-700",
        completed: "tw-bg-green-100 tw-text-green-700",
        failed: "tw-bg-red-100 tw-text-red-700",
        not_started: "tw-bg-gray-100 tw-text-gray-500",
    };
    const icons = {
        pending: <Clock size={14} />,
        running: <Loader2 size={14} className="tw-animate-spin" />,
        completed: <CheckCircle size={14} />,
        failed: <AlertCircle size={14} />,
        not_started: <MinusCircle size={14} />,
    };
    return (
        <span className={`tw-inline-flex tw-items-center tw-gap-1 tw-px-2.5 tw-py-0.5 tw-rounded-full tw-text-xs tw-font-medium ${styles[status] || styles.pending}`}>
            {icons[status] || icons.pending}
            {(status || "pending").replace("_", " ")}
        </span>
    );
};

const Card = ({ title, icon: Icon, children, ...rest }) => (
    <div className="tw-bg-white tw-rounded-lg tw-shadow-sm tw-border tw-border-gray-200 tw-overflow-hidden" {...rest}>
        <div className="tw-px-4 tw-py-3 tw-border-b tw-border-gray-100 tw-bg-gray-50 tw-flex tw-items-center tw-gap-2">
            {Icon && <Icon size={18} className="tw-text-gray-500" />}
            <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800">{title}</h3>
        </div>
        <div className="tw-p-4">{children}</div>
    </div>
);

const formatMax3Decimals = (val) => {
    if (val === undefined || val === null) return null;
    const str = String(val);
    const dotIndex = str.indexOf(".");
    if (dotIndex === -1) return str;
    return str.slice(0, dotIndex + 4);
};

const DataRow = ({ label, value, unit = "" }) => {
    const display =
        value !== undefined && value !== null
            ? `${typeof value === "number" ? formatMax3Decimals(value) : value}${unit ? ` ${unit}` : ""}`
            : "—";
    return (
        <div className="tw-flex tw-items-center tw-gap-3 tw-py-2 tw-border-b tw-border-gray-100 last:tw-border-0">
            <span className="tw-text-sm tw-font-bold tw-text-gray-600">{label}:</span>
            <span className="tw-text-sm tw-font-bold tw-text-gray-900 tw-ml-auto">{display}</span>
        </div>
    );
};

const WindLoadPage = () => {
    const { projectId, runId } = useParams();
    const navigate = useNavigate();
    const token = localStorage.getItem("token");
    const socket = useRecoilValue(socketState);

    const [sections, setSections] = useState({});
    const [windData, setWindData] = useState(null);
    const [qrfData, setQrfData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [runError, setRunError] = useState(null);
    const [overallStatus, setOverallStatus] = useState(null);
    const [isPdfGenerating, setIsPdfGenerating] = useState(false);
    const [showTerrainDetails, setShowTerrainDetails] = useState(false);
    const pollRef = useRef(null);
    const pdfContentRef = useRef(null);

    // ── Fetch section detail ──
    const fetchSectionDetail = async (sectionName) => {
        try {
            const res = await fetch(
                `${backendUrl}/boq/calculation/${runId}/section/${sectionName}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (!res.ok) throw new Error("Failed to fetch section detail");
            const json = await res.json();
            return json.data;
        } catch (err) {
            console.error(err);
            return null;
        }
    };

    // ── Fetch full run status ──
    const fetchRunStatus = async () => {
        try {
            const res = await fetch(
                `${backendUrl}/boq/calculation/${runId}/status`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (!res.ok) throw new Error("Failed to fetch run status");
            const json = await res.json();
            const data = json.data;

            if (data?.sections) {
                setSections(data.sections);
            }
            if (data?.status) {
                setOverallStatus(data.status);
            }

            // If wind_calculation completed and we don't have windData yet, fetch it
            const windSection = data?.sections?.wind_calculation;
            if (windSection?.status === "completed" && !windData) {
                const detail = await fetchSectionDetail("wind_calculation");
                if (detail?.outputs) {
                    setWindData(detail.outputs);
                }
            }

            return data;
        } catch (err) {
            console.error(err);
            setRunError(err.message);
            return null;
        } finally {
            setLoading(false);
        }
    };

    // ── Fetch QRF data for PDF cover page ──
    const fetchQrfData = async () => {
        if (!projectId) return;
        try {
            const res = await fetch(`${backendUrl}/project/${projectId}/processed-docs`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return;
            const json = await res.json();
            const data = json.data || [];

            // Find latest QRF process
            let latestQrf = null;
            for (const process of data) {
                const versions = process.version_list || [];
                for (const v of versions) {
                    if (v.process_type?.toLowerCase() === 'qrf') {
                        if (!latestQrf || (v.version > latestQrf.version)) {
                            latestQrf = v;
                        }
                    }
                }
            }

            if (latestQrf?.process_json) {
                setQrfData(latestQrf.process_json);
            }
        } catch (err) {
            console.error('Failed to fetch QRF data:', err);
        }
    };

    useEffect(() => {
        if (projectId) fetchQrfData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, token]);

    // ── Start polling ──
    const startPolling = () => {
        if (pollRef.current) return;
        pollRef.current = setInterval(async () => {
            const data = await fetchRunStatus();
            if (
                data &&
                ["completed", "failed", "partial"].includes(data.status)
            ) {
                clearInterval(pollRef.current);
                pollRef.current = null;
            }
        }, 3000);
    };

    // ── Initial load + polling ──
    useEffect(() => {
        setLoading(true);
        fetchRunStatus().then((data) => {
            if (data && !["completed", "failed", "partial"].includes(data.status)) {
                startPolling();
            }
        });

        return () => {
            if (pollRef.current) {
                clearInterval(pollRef.current);
                pollRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [runId, token]);

    // ── Socket.IO listener ──
    useEffect(() => {
        if (!socket || !runId) return;

        const handleNotification = (payload) => {
            if (payload?.type !== "boq_calculation_progress") return;
            const meta = payload.meta;
            if (!meta || meta.run_id !== runId) return;

            setSections((prev) => ({
                ...prev,
                [meta.section]: {
                    ...(prev[meta.section] || {}),
                    status: meta.status,
                    progress_percent: meta.progress_percent,
                    message: meta.message,
                },
            }));

            if (meta.status === "completed" && meta.section === "wind_calculation") {
                fetchSectionDetail("wind_calculation").then((detail) => {
                    if (detail?.outputs) setWindData(detail.outputs);
                });
            }

            if (meta.status === "failed") {
                toast.error(`${SECTION_NAMES[meta.section] || meta.section} failed`);
            }
        };

        socket.on("notification", handleNotification);
        return () => {
            socket.off("notification", handleNotification);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [socket, runId]);

    // ── Download handlers ──
    const downloadStaadFile = (content, filename) => {
        const blob = new Blob([JSON.stringify(content, null, 2)], {
            type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    const windSection = sections.wind_calculation || {};
    const isWindFailed = windSection.status === "failed";
    const isOverallRunning = ["pending", "running"].includes(overallStatus);
    const isOverallTerminal = ["completed", "failed", "partial"].includes(overallStatus);
    const allSectionsCompleted = Object.keys(SECTION_NAMES).every(
        (key) => sections[key]?.status === "completed"
    );

    return (
        <div className="tw-min-h-screen tw-bg-gray-50">
            {/* Header */}
            <header className="tw-bg-white tw-border-b tw-border-gray-200 tw-px-4 tw-py-3 tw-sticky tw-top-0 tw-z-10">
                <div className="tw-flex tw-items-center tw-gap-3">
                    <button
                        onClick={() => navigate(-1)}
                        className="tw-p-2 tw-text-gray-600 hover:tw-bg-gray-100 tw-rounded-lg"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <div className="tw-flex-1">
                        <nav className="tw-text-xs tw-text-gray-500 tw-mb-0.5">
                            <Link to="/projects" className="hover:tw-underline">Projects</Link>
                            <span className="tw-mx-1">/</span>
                            <span>BOQ Calculation</span>
                        </nav>
                        <h1 className="tw-text-lg tw-font-bold tw-text-gray-900 tw-flex tw-items-center tw-gap-2">
                            <Wind size={22} className="tw-text-blue-600" />
                            Wind Load Calculation
                            <StatusBadge status={overallStatus || "pending"} />
                        </h1>
                        {isWindFailed && isOverallRunning && (
                            <span className="tw-text-xs tw-text-amber-600 tw-bg-amber-50 tw-px-2 tw-py-0.5 tw-rounded-full tw-font-medium">
                                wind section failed — workflow continuing
                            </span>
                        )}
                    </div>
                    <div className="tw-text-xs tw-text-gray-500 tw-hidden sm:tw-block tw-font-mono">
                        Run ID: {runId}
                    </div>
                </div>
            </header>

            <div className="tw-p-4 md:tw-p-6 tw-max-w-6xl tw-mx-auto tw-space-y-6">
                {/* Overall Progress */}
                {Object.keys(sections).length > 0 && (
                    <Card title="Calculation Progress" icon={Clock}>
                        <div className="tw-grid tw-grid-cols-1 sm:tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-3">
                            {Object.entries(sections).map(([key, sec]) => {
                                const displayStatus = sec.started_at === null ? "not_started" : sec.status;
                                const isFailed = displayStatus === "failed";
                                const isWind = key === "wind_calculation";
                                return (
                                    <div
                                        key={key}
                                        className={`tw-p-3 tw-rounded-md tw-border ${
                                            isFailed
                                                ? "tw-border-red-300 tw-bg-red-50"
                                                : isWind
                                                  ? "tw-border-blue-300 tw-bg-blue-50"
                                                  : "tw-border-gray-200 tw-bg-gray-50"
                                        }`}
                                    >
                                        <div className="tw-text-xs tw-text-gray-500 tw-mb-1">{SECTION_NAMES[key] || key}</div>
                                        <StatusBadge status={displayStatus} />
                                        {sec.progress_percent !== undefined && sec.progress_percent !== null && displayStatus !== "not_started" && (
                                            <div className="tw-mt-2 tw-w-full tw-bg-gray-200 tw-rounded-full tw-h-1.5">
                                                <div
                                                    className="tw-bg-blue-600 tw-h-1.5 tw-rounded-full tw-transition-all"
                                                    style={{ width: `${sec.progress_percent}%` }}
                                                />
                                            </div>
                                        )}
                                        {isFailed && sec.error && (
                                            <div className="tw-mt-2 tw-text-xs tw-text-red-600 tw-leading-snug">
                                                {sec.error}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </Card>
                )}

                {/* Loading state */}
                {loading && !windData && (
                    <div className="tw-flex tw-flex-col tw-items-center tw-justify-center tw-py-16">
                        <Loader2 size={40} className="tw-animate-spin tw-text-blue-600 tw-mb-4" />
                        <p className="tw-text-gray-600">Loading calculation status...</p>
                    </div>
                )}

                {/* Overall running / in-progress state */}
                {isOverallRunning && !windData && !loading && (
                    <div className="tw-flex tw-flex-col tw-items-center tw-justify-center tw-py-16">
                        <Loader2 size={40} className="tw-animate-spin tw-text-blue-600 tw-mb-4" />
                        <p className="tw-text-gray-600">
                            {isWindFailed
                                ? "Wind calculation failed — waiting for remaining sections..."
                                : "Calculation in progress..."}
                        </p>
                        <p className="tw-text-xs tw-text-gray-400 tw-mt-2">Polling every 3 seconds for updates</p>
                    </div>
                )}

                {/* Terminal error state — only when overall run is done and wind failed */}
                {(isWindFailed || runError) && isOverallTerminal && !windData && (
                    <div className="tw-bg-red-50 tw-border tw-border-red-200 tw-rounded-lg tw-p-6 tw-text-center">
                        <AlertCircle size={32} className="tw-text-red-500 tw-mx-auto tw-mb-3" />
                        <h3 className="tw-text-red-800 tw-font-semibold tw-mb-1">Wind Calculation Failed</h3>
                        <p className="tw-text-red-600 tw-text-sm">{runError || windSection.error || "An error occurred during calculation."}</p>
                    </div>
                )}

                {/* Wind Data Display */}
                {windData && (
                    <>
                        {/* PDF-printable content */}
                        <div ref={pdfContentRef} className="tw-space-y-6">
                        {/* Location */}
                        {windData.location && (
                            <Card title="Location" icon={MapPin} data-pdf-card>
                                {windData.location.address_accurate === false && (
                                    <div className="tw-bg-amber-50 tw-border tw-border-amber-200 tw-rounded-md tw-p-3 tw-mb-4 tw-flex tw-items-start tw-gap-2">
                                        <AlertTriangle size={16} className="tw-text-amber-600 tw-mt-0.5 tw-shrink-0" />
                                        <div>
                                            <p className="tw-text-sm tw-font-semibold tw-text-amber-800">Site Address not Accurate</p>
                                            <p className="tw-text-xs tw-text-amber-600">Geocoding failed for all lookup attempts. Wind calculations may use approximate coordinates.</p>
                                        </div>
                                    </div>
                                )}
                                <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-2 tw-gap-4">
                                    <DataRow label="Address" value={windData.location.address} />
                                    <DataRow label="Coordinates" value={`${formatMax3Decimals(windData.location.lat)}° N, ${formatMax3Decimals(windData.location.lng)}° E`} />
                                    <DataRow label="Building Elevation" value={windData.location.building_elevation_m} unit="m" />
                                    <DataRow label="Upwind Elevation" value={windData.location.upwind_elevation_m} unit="m" />
                                </div>
                            </Card>
                        )}

                        {/* Building Dimensions */}
                        {windData.building_dimensions && (
                            <Card title="Building Dimensions" icon={Building2} data-pdf-card>
                                <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-2 tw-gap-4">
                                    <DataRow label="Width" value={windData.building_dimensions.width} unit="m" />
                                    <DataRow label="Length" value={windData.building_dimensions.length} unit="m" />
                                    <DataRow label="Eave Height" value={windData.building_dimensions.eave_height} unit="m" />
                                    <DataRow label="Roof Slope" value={`${formatMax3Decimals(windData.building_dimensions.roof_slope_deg)}°`} />
                                    <DataRow label="Girt Spacing" value={windData.building_dimensions.girt_spacing} unit="m" />
                                    <DataRow label="Purlin Spacing" value={windData.building_dimensions.purlin_spacing} unit="m" />
                                    <DataRow label="Tributary Bay Spacing" value={windData.building_dimensions.bay_spacing} unit="m" />
                                    <div />
                                </div>
                            </Card>
                        )}

                        {/* Tributary Areas */}
                        {windData.tributary_areas && (
                            <Card title="Tributary Areas" icon={Building2} data-pdf-card>
                                <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-4">
                                    {[
                                        { key: "rafter", label: "Rafter" },
                                        { key: "column", label: "Column" },
                                        { key: "purlin", label: "Purlin" },
                                        { key: "girt", label: "Girt" },
                                    ].map(({ key, label }) => (
                                        <div key={key} className="tw-bg-indigo-50 tw-rounded-lg tw-p-4 tw-text-center">
                                            <div className="tw-text-xs tw-text-indigo-500 tw-mb-1">{label}</div>
                                            <div className="tw-flex tw-items-baseline tw-justify-center tw-gap-1">
                                                <span className="tw-text-xl tw-font-bold tw-text-indigo-700">
                                                    {formatMax3Decimals(windData.tributary_areas[key])}
                                                </span>
                                                <span className="tw-text-xs tw-text-indigo-500">m²</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        )}

                        {/* Wind Factors */}
                        {windData.wind_factors && (
                            <Card title="Wind Factors (IS 875 Part 3)" icon={Calculator} data-pdf-card>
                                <div className="tw-overflow-x-auto">
                                    <table className="tw-w-full tw-text-sm">
                                        <thead className="tw-bg-gray-50">
                                            <tr>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600 tw-w-[15%]">Factor</th>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600 tw-w-[45%]">Value</th>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600 tw-w-[40%]">Description</th>
                                            </tr>
                                        </thead>
                                        <tbody className="tw-divide-y tw-divide-gray-100">
                                            <tr>
                                                <td className="tw-px-3 tw-py-2 tw-font-medium">Vb</td>
                                                <td className="tw-px-3 tw-py-2">{windData.wind_factors.Vb} m/s</td>
                                                <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Basic Wind Speed</td>
                                            </tr>
                                            <tr>
                                                <td className="tw-px-3 tw-py-2 tw-font-medium">K1</td>
                                                <td className="tw-px-3 tw-py-2">{windData.wind_factors.K1}</td>
                                                <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Risk Coefficient (Industrial Building)</td>
                                            </tr>
                                            <tr>
                                                <td className="tw-px-3 tw-py-2 tw-font-medium">K2</td>
                                                <td className="tw-px-3 tw-py-2">{windData.wind_factors.K2}</td>
                                                <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Terrain & Height Factor</td>
                                            </tr>
                                            <tr>
                                                <td className="tw-px-3 tw-py-2 tw-font-medium">K3</td>
                                                <td className="tw-px-3 tw-py-2">{windData.wind_factors.K3}</td>
                                                <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Topography Factor (Flat terrain)</td>
                                            </tr>
                                            <tr>
                                                <td className="tw-px-3 tw-py-2 tw-font-medium">K4</td>
                                                <td className="tw-px-3 tw-py-2">{windData.wind_factors.K4}</td>
                                                <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Cyclone Importance Factor</td>
                                            </tr>
                                            <tr>
                                                <td className="tw-px-3 tw-py-2 tw-font-medium">Kd</td>
                                                <td className="tw-px-3 tw-py-2">{windData.wind_factors.Kd}</td>
                                                <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Wind Directionality Factor</td>
                                            </tr>
                                            <tr>
                                                <td className="tw-px-3 tw-py-2 tw-font-medium">Kc</td>
                                                <td className="tw-px-3 tw-py-2">{windData.wind_factors.Kc}</td>
                                                <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Combination Factor (Frames)</td>
                                            </tr>
                                            {windData.wind_factors.Ka && (
                                                <tr>
                                                    <td className="tw-px-3 tw-py-2 tw-font-medium">Ka</td>
                                                    <td className="tw-px-3 tw-py-2">
                                                        R: {windData.wind_factors.Ka.rafter},
                                                        C: {windData.wind_factors.Ka.column},
                                                        P: {windData.wind_factors.Ka.purlin},
                                                        G: {windData.wind_factors.Ka.girt}
                                                    </td>
                                                    <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Area Averaging Factor</td>
                                                </tr>
                                            )}
                                            {windData.wind_factors.offshore_velocity_factor !== undefined && (
                                                <tr>
                                                    <td className="tw-px-3 tw-py-2 tw-font-medium">Offshore Factor</td>
                                                    <td className="tw-px-3 tw-py-2">{windData.wind_factors.offshore_velocity_factor}</td>
                                                    <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">Offshore Velocity Factor</td>
                                                </tr>
                                            )}
                                            {windData.wind_factors.terrain_category !== undefined && (
                                                <>
                                                    <tr>
                                                        <td className="tw-px-3 tw-py-2 tw-font-medium">Terrain Category</td>
                                                        <td className="tw-px-3 tw-py-2">
                                                            <span className="tw-inline-flex tw-items-center tw-gap-1.5">
                                                                <span className="tw-font-bold">{windData.wind_factors.terrain_category}</span>
                                                                {windData.wind_factors.terrain_confidence && (
                                                                    <span className={`tw-text-xs tw-px-1.5 tw-py-0.5 tw-rounded-full tw-font-medium ${
                                                                        windData.wind_factors.terrain_confidence === "high"
                                                                            ? "tw-bg-green-100 tw-text-green-700"
                                                                            : windData.wind_factors.terrain_confidence === "medium"
                                                                              ? "tw-bg-yellow-100 tw-text-yellow-700"
                                                                              : "tw-bg-red-100 tw-text-red-700"
                                                                    }`}>
                                                                        {windData.wind_factors.terrain_confidence}
                                                                    </span>
                                                                )}
                                                            </span>
                                                        </td>
                                                        <td className="tw-px-3 tw-py-2 tw-text-gray-500 tw-break-words">
                                                            <div className="tw-flex tw-items-center tw-justify-between tw-gap-2">
                                                                <span>
                                                                    {windData.wind_factors.terrain_description || "IS 875 Table 2"}
                                                                    {windData.wind_factors.terrain_source && (
                                                                        <span className="tw-text-xs tw-text-gray-400 tw-ml-1">(via {windData.wind_factors.terrain_source})</span>
                                                                    )}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setShowTerrainDetails((v) => !v)}
                                                                    className="tw-p-1 tw-rounded-full hover:tw-bg-gray-100 tw-text-gray-400 hover:tw-text-blue-600 tw-shrink-0"
                                                                    title="Why this terrain category?"
                                                                >
                                                                    <Info size={16} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                    {showTerrainDetails && (
                                                        <tr>
                                                            <td colSpan={3} className="tw-px-3 tw-py-0">
                                                                <TerrainRationalePanel windData={windData} />
                                                            </td>
                                                        </tr>
                                                    )}
                                                </>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </Card>
                        )}

                        {/* Terrain Analysis */}
                        {windData.wind_factors?.terrain_profiles && (
                            <TerrainAnalysis
                                terrainProfiles={windData.wind_factors.terrain_profiles}
                                location={windData.location}
                                designHeight={windData.building_dimensions?.eave_height}
                                governingK2={windData.wind_factors?.K2}
                                runId={runId}
                                token={token}
                            />
                        )}

                        {/* Wind Results */}
                        {windData.wind_results && (
                            <Card title="Wind Results" icon={Wind} data-pdf-card>
                                <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-3 tw-gap-4">
                                    <div className="tw-bg-blue-50 tw-rounded-lg tw-p-4 tw-text-center">
                                        <div className="tw-text-xs tw-text-gray-500 tw-mb-1">Design Wind Speed (Vz)</div>
                                        <div className="tw-flex tw-items-baseline tw-justify-center tw-gap-1">
                                            <span className="tw-text-2xl tw-font-bold tw-text-blue-700">
                                                {formatMax3Decimals(windData.wind_results.Vz)}
                                            </span>
                                            <span className="tw-text-xs tw-text-gray-500">m/s</span>
                                        </div>
                                    </div>
                                    <div className="tw-bg-blue-50 tw-rounded-lg tw-p-4 tw-text-center">
                                        <div className="tw-text-xs tw-text-gray-500 tw-mb-1">Design Wind Pressure (Pz)</div>
                                        <div className="tw-flex tw-items-baseline tw-justify-center tw-gap-1">
                                            <span className="tw-text-2xl tw-font-bold tw-text-blue-700">
                                                {formatMax3Decimals(windData.wind_results.Pz_kN_m2)}
                                            </span>
                                            <span className="tw-text-xs tw-text-gray-500">kN/m²</span>
                                        </div>
                                    </div>
                                    <div className="tw-bg-blue-50 tw-rounded-lg tw-p-4 tw-text-center">
                                        <div className="tw-text-xs tw-text-gray-500 tw-mb-1">Reduction Factor</div>
                                        <div className="tw-flex tw-items-baseline tw-justify-center tw-gap-1">
                                            <span className="tw-text-2xl tw-font-bold tw-text-blue-700">
                                                {formatMax3Decimals(windData.wind_results.reduction_factor)}
                                            </span>
                                            <span className="tw-text-xs tw-text-gray-500">
                                                {windData.wind_results.reduction_factor >= 1.0 ? 'Height > 10m' : 'Height ≤ 10m'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        )}

                        {/* Design Pressures */}
                        {windData.design_pressures && (
                            <Card title="Design Wind Pressure (Pd) per Member" icon={Building2} data-pdf-card>
                                <div className="tw-overflow-x-auto">
                                    <table className="tw-w-full tw-text-sm">
                                        <thead className="tw-bg-gray-50">
                                            <tr>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Member</th>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Pd (kN/m²)</th>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Ka Used</th>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Formula</th>
                                            </tr>
                                        </thead>
                                        <tbody className="tw-divide-y tw-divide-gray-100">
                                            {[
                                                { key: "rafter", label: "Rafter" },
                                                { key: "column", label: "Column" },
                                                { key: "purlin", label: "Purlin" },
                                                { key: "girt", label: "Girt" },
                                            ].map(({ key, label }) => {
                                                const ka = windData.wind_factors?.Ka?.[key];
                                                return (
                                                    <tr key={key}>
                                                        <td className="tw-px-3 tw-py-2 tw-font-medium">{label}</td>
                                                        <td className="tw-px-3 tw-py-2">{formatMax3Decimals(windData.design_pressures[key])}</td>
                                                        <td className="tw-px-3 tw-py-2">{ka}</td>
                                                        <td className="tw-px-3 tw-py-2 tw-text-gray-500">Pz × Kd × Ka × Kc</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </Card>
                        )}

                        {/* Pressure Coefficients */}
                        {windData.pressure_coefficients && (
                            <Card title="Pressure Coefficients (Cpe / Cpi)" icon={Calculator} data-pdf-card>
                                <div className="tw-space-y-4">
                                    {windData.pressure_coefficients.wall_00 && (
                                        <div>
                                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-mb-2">Wall 00°</h4>
                                            <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-3">
                                                {Object.entries(windData.pressure_coefficients.wall_00).map(([k, v]) => (
                                                    <div key={k} className="tw-bg-emerald-50 tw-rounded tw-p-2 tw-text-center">
                                                        <div className="tw-text-xs tw-text-emerald-500">{k}</div>
                                                        <div className="tw-text-sm tw-font-semibold tw-text-emerald-700">{formatMax3Decimals(v)}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {windData.pressure_coefficients.wall_90 && (
                                        <div>
                                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-mb-2">Wall 90°</h4>
                                            <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-3">
                                                {Object.entries(windData.pressure_coefficients.wall_90).map(([k, v]) => (
                                                    <div key={k} className="tw-bg-emerald-50 tw-rounded tw-p-2 tw-text-center">
                                                        <div className="tw-text-xs tw-text-emerald-500">{k}</div>
                                                        <div className="tw-text-sm tw-font-semibold tw-text-emerald-700">{formatMax3Decimals(v)}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {windData.pressure_coefficients.roof && (
                                        <div>
                                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-mb-2">Roof</h4>
                                            <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-3">
                                                {Object.entries(windData.pressure_coefficients.roof).map(([k, v]) => (
                                                    <div key={k} className="tw-bg-emerald-50 tw-rounded tw-p-2 tw-text-center">
                                                        <div className="tw-text-xs tw-text-emerald-500">{k}</div>
                                                        <div className="tw-text-sm tw-font-semibold tw-text-emerald-700">{formatMax3Decimals(v)}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Governing Cpe — worst-case single value, sign preserved */}
                                    {(windData.pressure_coefficients.governing_wall_00 !== undefined ||
                                      windData.pressure_coefficients.governing_wall_90 !== undefined ||
                                      windData.pressure_coefficients.governing_roof !== undefined) && (
                                        <div>
                                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-mb-2">Governing Cpe</h4>
                                            <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-3 tw-gap-3">
                                                {[
                                                    { label: "Wall 00°", value: windData.pressure_coefficients.governing_wall_00 },
                                                    { label: "Wall 90°", value: windData.pressure_coefficients.governing_wall_90 },
                                                    { label: "Roof", value: windData.pressure_coefficients.governing_roof },
                                                ].map(({ label, value }) => {
                                                    if (value === undefined || value === null) return null;
                                                    const isSuction = value < 0;
                                                    return (
                                                        <div
                                                            key={label}
                                                            className={`tw-rounded tw-p-2 tw-text-center ${
                                                                isSuction ? "tw-bg-rose-50" : "tw-bg-emerald-50"
                                                            }`}
                                                        >
                                                            <div className={`tw-text-xs ${isSuction ? "tw-text-rose-500" : "tw-text-emerald-500"}`}>
                                                                {label}
                                                            </div>
                                                            <div className={`tw-text-sm tw-font-semibold ${isSuction ? "tw-text-rose-700" : "tw-text-emerald-700"}`}>
                                                                {formatMax3Decimals(value)}
                                                            </div>
                                                            <div className={`tw-text-[10px] ${isSuction ? "tw-text-rose-400" : "tw-text-emerald-400"}`}>
                                                                {isSuction ? "suction / uplift" : "pressure"}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    <div className="tw-flex tw-flex-wrap tw-gap-x-6 tw-gap-y-2 tw-pt-3 tw-border-t tw-border-gray-100">
                                        {[
                                            { label: "Cpi", value: windData.pressure_coefficients.Cpi },
                                            { label: "H/W", value: windData.pressure_coefficients.H_W },
                                            { label: "L/W", value: windData.pressure_coefficients.L_W },
                                        ].map(({ label, value }) => (
                                            <div key={label} className="tw-flex tw-items-center tw-gap-1.5">
                                                <span className="tw-text-xs tw-font-bold tw-text-gray-600">{label}:</span>
                                                <span className="tw-text-sm tw-font-bold tw-text-gray-900">{formatMax3Decimals(value)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </Card>
                        )}

                        {/* Member Forces */}
                        {windData.member_forces && (
                            <Card title="Member Forces (Critical Wind Load)" icon={Calculator} data-pdf-card>
                                <div className="tw-overflow-x-auto">
                                    <table className="tw-w-full tw-text-sm">
                                        <thead className="tw-bg-gray-50">
                                            <tr>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Member</th>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Critical Force (kN)</th>
                                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Critical Surface</th>
                                            </tr>
                                        </thead>
                                        <tbody className="tw-divide-y tw-divide-gray-100">
                                            {[
                                                { key: "rafter", label: "Rafter" },
                                                { key: "column", label: "Column" },
                                                { key: "purlin", label: "Purlin" },
                                                { key: "girt", label: "Girt" },
                                            ].map(({ key, label }) => {
                                                const mf = windData.member_forces[key];
                                                if (!mf) return null;
                                                return (
                                                    <tr key={key}>
                                                        <td className="tw-px-3 tw-py-2 tw-font-medium">{label}</td>
                                                        <td className="tw-px-3 tw-py-2 tw-font-bold tw-text-gray-900">
                                                            {formatMax3Decimals(mf.critical_force_kN)}
                                                        </td>
                                                        <td className="tw-px-3 tw-py-2 tw-text-gray-500">{mf.critical_surface}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </Card>
                        )}

                        </div>

                        {/* STAAD Downloads */}
                        <Card title="STAAD Load Files" icon={Download}>
                            <div className="tw-flex tw-flex-wrap tw-gap-3 tw-items-center">
                                <button
                                    onClick={async () => {
                                        if (!pdfContentRef.current || isPdfGenerating) return;
                                        setIsPdfGenerating(true);
                                        try {
                                            const cards = pdfContentRef.current.querySelectorAll('[data-pdf-card]');
                                            if (cards.length === 0) return;

                                            const pdf = new jsPDF('p', 'mm', 'a4', { compress: true });
                                            const pageWidth = pdf.internal.pageSize.getWidth();
                                            const pageHeight = pdf.internal.pageSize.getHeight();
                                            const margin = 10;
                                            const footerHeight = 10;
                                            const availableWidth = pageWidth - 2 * margin;
                                            const CANVAS_SCALE = 2;

                                            // ── Helper: wait for all images in element to load ──
                                            const waitForImages = (element) => {
                                                const images = Array.from(element.querySelectorAll('img'));
                                                return Promise.all(images.map(img => {
                                                    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
                                                    return new Promise((resolve) => {
                                                        img.onload = () => resolve();
                                                        img.onerror = () => resolve();
                                                    });
                                                }));
                                            };

                                            // ── Helper: load local logo as base64 ──
                                            const fetchLogo = async () => {
                                                return new Promise((resolve) => {
                                                    const img = new Image();
                                                    img.onload = () => {
                                                        const canvas = document.createElement('canvas');
                                                        canvas.width = img.naturalWidth;
                                                        canvas.height = img.naturalHeight;
                                                        canvas.getContext('2d').drawImage(img, 0, 0);
                                                        resolve(canvas.toDataURL('image/png'));
                                                    };
                                                    img.onerror = () => {
                                                        console.warn('Logo load failed');
                                                        resolve(null);
                                                    };
                                                    img.src = '/diyprefab-logo.png';
                                                });
                                            };

                                            // ── Helper: detect image format from data URL ──
                                            const detectFormat = (dataUrl) => {
                                                if (!dataUrl) return 'PNG';
                                                if (dataUrl.includes('image/png')) return 'PNG';
                                                if (dataUrl.includes('image/jpeg') || dataUrl.includes('image/jpg')) return 'JPEG';
                                                return 'PNG';
                                            };

                                            // ── Helper: draw footer ──
                                            const drawFooter = () => {
                                                pdf.setFontSize(8);
                                                pdf.setFont('helvetica', 'normal');
                                                pdf.text('this is a computered generated sheet, for further inquiries contact info@diyprefab.com \u00A9 DIYPREFAB 2026', pageWidth / 2, pageHeight - 5, { align: 'center' });
                                            };

                                            // ── Helper: draw header title ──
                                            const drawHeaderTitle = () => {
                                                pdf.setFontSize(16);
                                                pdf.setFont('helvetica', 'bold');
                                                pdf.text('The Sunil & Co - DIYPREFAB - Wind Calculation', pageWidth / 2, 18, { align: 'center' });
                                            };

                                            // ── Fetch logo ──
                                            const logoData = await fetchLogo();
                                            const logoFormat = detectFormat(logoData);

                                            // ── Extract QRF client/project info ──
                                            const qrfRoot = qrfData || {};
                                            const fm = qrfRoot.field_mapping_rules || {};
                                            const cat1 = fm.category_1_header_metadata || qrfRoot.category_1_header_metadata || {};
                                            const cat2 = fm.category_2_client_project_info || qrfRoot.category_2_client_project_info || {};
                                            const cat3 = fm.category_3_building_identification || qrfRoot.category_3_building_identification || {};

                                            const infoRows = [
                                                ['Company Name', cat1.company_name],
                                                ['Document Type', cat1.document_type],
                                                ['QRF Number', cat1.qrf_number],
                                                ['Revision No', cat1.revision_no],
                                                ['Date of DFQ', cat1.date_of_dfq],
                                                ['Client Name', cat2.client_name],
                                                ['Industry Type', cat2.industry_type],
                                                ['Job Site', cat2.job_site],
                                                ['District', cat2.district],
                                                ['State', cat2.state],
                                                ['Site Locations', cat2.site_locations],
                                                ['Building Name', cat3.building_name],
                                                ['Building Description', cat3.building_description],
                                                ['Frame Type', cat3.frame_type],
                                            ].filter(([, val]) => val && String(val).trim() !== '' && String(val).trim().toUpperCase() !== 'NA');

                                            // ── Page 1: Rasterized cover page (non-extractable) ──
                                            const coverDiv = document.createElement('div');
                                            coverDiv.style.width = '794px';
                                            coverDiv.style.height = '1123px';
                                            coverDiv.style.padding = '40px';
                                            coverDiv.style.boxSizing = 'border-box';
                                            coverDiv.style.background = '#ffffff';
                                            coverDiv.style.fontFamily = 'Arial, Helvetica, sans-serif';
                                            coverDiv.style.position = 'fixed';
                                            coverDiv.style.left = '-9999px';
                                            coverDiv.style.top = '0';
                                            coverDiv.style.zIndex = '-1';
                                            coverDiv.style.overflow = 'hidden';

                                            // Header row with logo + title side by side
                                            const headerRow = document.createElement('div');
                                            headerRow.style.display = 'flex';
                                            headerRow.style.alignItems = 'center';
                                            headerRow.style.justifyContent = 'center';
                                            headerRow.style.gap = '16px';
                                            headerRow.style.marginBottom = '30px';

                                            const logoImg = document.createElement('img');
                                            logoImg.src = logoData || '/diyprefab-logo.png';
                                            logoImg.crossOrigin = 'anonymous';
                                            logoImg.style.width = '80px';
                                            logoImg.style.height = 'auto';
                                            logoImg.style.display = 'block';
                                            logoImg.style.flexShrink = '0';
                                            headerRow.appendChild(logoImg);

                                            const titleEl = document.createElement('h1');
                                            titleEl.style.fontSize = '24px';
                                            titleEl.style.fontWeight = 'bold';
                                            titleEl.style.color = '#111827';
                                            titleEl.style.margin = '0';
                                            titleEl.style.lineHeight = '1.2';
                                            titleEl.textContent = 'The Sunil & Co - DIYPREFAB - Wind Calculation';
                                            headerRow.appendChild(titleEl);

                                            coverDiv.appendChild(headerRow);

                                            if (infoRows.length > 0) {
                                                const sectionTitle = document.createElement('h2');
                                                sectionTitle.style.fontSize = '18px';
                                                sectionTitle.style.fontWeight = 'bold';
                                                sectionTitle.style.marginBottom = '16px';
                                                sectionTitle.style.color = '#111827';
                                                sectionTitle.textContent = 'Project Information';
                                                coverDiv.appendChild(sectionTitle);

                                                const table = document.createElement('table');
                                                table.style.width = '100%';
                                                table.style.borderCollapse = 'collapse';
                                                table.style.fontSize = '14px';
                                                table.style.color = '#374151';

                                                for (let i = 0; i < infoRows.length; i += 2) {
                                                    const tr = document.createElement('tr');
                                                    const [label1, val1] = infoRows[i];
                                                    const td1 = document.createElement('td');
                                                    td1.style.width = '50%';
                                                    td1.style.padding = '6px 12px 6px 0';
                                                    td1.innerHTML = `<strong style="color:#111827;">${label1}:</strong> ${val1}`;
                                                    tr.appendChild(td1);

                                                    if (infoRows[i + 1]) {
                                                        const [label2, val2] = infoRows[i + 1];
                                                        const td2 = document.createElement('td');
                                                        td2.style.width = '50%';
                                                        td2.style.padding = '6px 0 6px 12px';
                                                        td2.innerHTML = `<strong style="color:#111827;">${label2}:</strong> ${val2}`;
                                                        tr.appendChild(td2);
                                                    }
                                                    table.appendChild(tr);
                                                }
                                                coverDiv.appendChild(table);
                                            }

                                            const footerEl = document.createElement('div');
                                            footerEl.style.position = 'absolute';
                                            footerEl.style.bottom = '20px';
                                            footerEl.style.left = '40px';
                                            footerEl.style.right = '40px';
                                            footerEl.style.fontSize = '10px';
                                            footerEl.style.color = '#6b7280';
                                            footerEl.style.textAlign = 'center';
                                            footerEl.textContent = 'this is a computered generated sheet, for further inquiries contact info@diyprefab.com \u00A9 DIYPREFAB 2026';
                                            coverDiv.appendChild(footerEl);

                                            document.body.appendChild(coverDiv);
                                            await waitForImages(coverDiv);

                                            const coverCanvas = await html2canvas(coverDiv, { scale: CANVAS_SCALE, useCORS: true, logging: false });
                                            const coverImgData = coverCanvas.toDataURL('image/png');
                                            document.body.removeChild(coverDiv);

                                            // Fit cover page to PDF page while maintaining aspect ratio
                                            const coverAspect = coverCanvas.width / coverCanvas.height;
                                            const pageAspect = pageWidth / pageHeight;
                                            let drawW = pageWidth, drawH = pageHeight, drawX = 0, drawY = 0;
                                            if (coverAspect > pageAspect) {
                                                drawH = drawW / coverAspect;
                                                drawY = (pageHeight - drawH) / 2;
                                            } else {
                                                drawW = drawH * coverAspect;
                                                drawX = (pageWidth - drawW) / 2;
                                            }
                                            pdf.addImage(coverImgData, 'PNG', drawX, drawY, drawW, drawH);
                                            pdf.addPage();

                                            // ── Pages 2+: Wind calculation cards ──
                                            let currentY = 26;
                                            let isFirstContentPage = true;

                                            for (const card of cards) {
                                                const canvas = await html2canvas(card, {
                                                    scale: CANVAS_SCALE,
                                                    useCORS: true,
                                                    logging: false,
                                                });
                                                const imgData = canvas.toDataURL('image/png');
                                                let imgWidth = availableWidth;
                                                let imgHeight = (canvas.height * imgWidth) / canvas.width;

                                                const availablePageHeight = pageHeight - footerHeight - margin;

                                                // Start new page if card doesn't fit on current page
                                                if (currentY + imgHeight > availablePageHeight) {
                                                    drawFooter();
                                                    pdf.addPage();
                                                    isFirstContentPage = true;
                                                    currentY = 26;
                                                }

                                                // Title on each new content page
                                                if (isFirstContentPage) {
                                                    if (logoData) {
                                                        pdf.addImage(logoData, logoFormat, margin, 6, 30, 15);
                                                    }
                                                    drawHeaderTitle();
                                                    isFirstContentPage = false;
                                                }

                                                // If card is still taller than available space, scale down to fit
                                                const spaceAvailable = availablePageHeight - currentY;
                                                if (imgHeight > spaceAvailable) {
                                                    const scale = spaceAvailable / imgHeight;
                                                    imgHeight = spaceAvailable;
                                                    imgWidth = imgWidth * scale;
                                                }

                                                pdf.addImage(imgData, 'PNG', margin, currentY, imgWidth, imgHeight);
                                                currentY += imgHeight + 4;
                                            }

                                            drawFooter();
                                            pdf.save(`Wind_Calculation_${runId?.slice(0, 8)}.pdf`);
                                        } catch (err) {
                                            console.error('PDF generation failed:', err);
                                            toast.error('Failed to generate PDF');
                                        } finally {
                                            setIsPdfGenerating(false);
                                        }
                                    }}
                                    disabled={isPdfGenerating}
                                    className={`tw-inline-flex tw-items-center tw-gap-2 tw-px-4 tw-py-2 tw-rounded-md tw-text-sm tw-transition-colors ${
                                        isPdfGenerating
                                            ? 'tw-bg-blue-400 tw-text-white tw-cursor-wait'
                                            : 'tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white'
                                    }`}
                                >
                                    {isPdfGenerating ? (
                                        <>
                                            <Loader2 size={16} className="tw-animate-spin" />
                                            Generating...
                                        </>
                                    ) : (
                                        <>
                                            <FileText size={16} />
                                            Download PDF
                                        </>
                                    )}
                                </button>
                                {windData.staad_3d && (
                                    <button
                                        onClick={() => allSectionsCompleted && downloadStaadFile(windData.staad_3d, `STAAD_3D_${runId?.slice(0, 8)}.json`)}
                                        disabled={!allSectionsCompleted}
                                        className={`tw-inline-flex tw-items-center tw-gap-2 tw-px-4 tw-py-2 tw-rounded-md tw-text-sm tw-transition-colors ${
                                            allSectionsCompleted
                                                ? "tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white"
                                                : "tw-bg-gray-200 tw-text-gray-400 tw-cursor-not-allowed"
                                        }`}
                                    >
                                        <Download size={16} />
                                        Download STAAD 3D Load File
                                    </button>
                                )}
                                {windData.staad_2d && (
                                    <button
                                        onClick={() => allSectionsCompleted && downloadStaadFile(windData.staad_2d, `STAAD_2D_${runId?.slice(0, 8)}.json`)}
                                        disabled={!allSectionsCompleted}
                                        className={`tw-inline-flex tw-items-center tw-gap-2 tw-px-4 tw-py-2 tw-rounded-md tw-text-sm tw-transition-colors ${
                                            allSectionsCompleted
                                                ? "tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white"
                                                : "tw-bg-gray-200 tw-text-gray-400 tw-cursor-not-allowed"
                                        }`}
                                    >
                                        <Download size={16} />
                                        Download STAAD 2D Load File
                                    </button>
                                )}
                                {!allSectionsCompleted && (
                                    <span className="tw-text-xs tw-text-amber-600 tw-bg-amber-50 tw-px-2 tw-py-1 tw-rounded-full tw-font-medium">
                                        Available after all calculations complete
                                    </span>
                                )}
                            </div>
                        </Card>
                    </>
                )}
            </div>
        </div>
    );
};

export default WindLoadPage;
