import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import {
    ChevronLeft,
    ChevronDown,
    ChevronUp,
    Loader2,
    Weight,
    Building2,
    Ruler,
    Settings,
    Play,
    ShieldCheck,
    AlertCircle,
    Info,
    Trash2,
} from "lucide-react";
import { backendUrl } from "../../Utils/constant";

const Card = ({ title, icon: Icon, children, className = "" }) => (
    <div className={`tw-bg-white tw-rounded-lg tw-shadow-sm tw-border tw-border-gray-200 tw-overflow-hidden ${className}`}>
        <div className="tw-px-4 tw-py-3 tw-border-b tw-border-gray-100 tw-bg-gray-50 tw-flex tw-items-center tw-gap-2">
            {Icon && <Icon size={18} className="tw-text-gray-500" />}
            <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800">{title}</h3>
        </div>
        <div className="tw-p-4">{children}</div>
    </div>
);

const DataRow = ({ label, value, unit = "" }) => {
    const display = value !== undefined && value !== null
        ? `${typeof value === "number" ? value.toFixed(3) : value}${unit ? ` ${unit}` : ""}`
        : "—";
    return (
        <div className="tw-flex tw-items-center tw-gap-3 tw-py-1.5 tw-border-b tw-border-gray-100 last:tw-border-0">
            <span className="tw-text-sm tw-text-gray-500">{label}</span>
            <span className="tw-text-sm tw-font-semibold tw-text-gray-900 tw-ml-auto">{display}</span>
        </div>
    );
};

const CategorySection = ({ category, defaultOpen = false }) => {
    const [open, setOpen] = useState(defaultOpen);
    const { label, total_weight_mt, percent_of_grand_total, line_items } = category;

    return (
        <div className="tw-bg-white tw-rounded-lg tw-border tw-border-gray-200 tw-overflow-hidden">
            <button
                onClick={() => setOpen(!open)}
                className="tw-w-full tw-px-4 tw-py-3 tw-flex tw-items-center tw-justify-between hover:tw-bg-gray-50 tw-transition-colors tw-bg-gray-50 tw-border-b tw-border-gray-100"
            >
                <div className="tw-flex tw-items-center tw-gap-3">
                    <span className="tw-text-sm tw-font-semibold tw-text-gray-800">{label}</span>
                    <span className="tw-text-xs tw-text-gray-500">{total_weight_mt?.toFixed(3)} MT</span>
                    <span className="tw-text-xs tw-text-gray-400">({percent_of_grand_total?.toFixed(1)}%)</span>
                </div>
                {open ? <ChevronUp size={16} className="tw-text-gray-400" /> : <ChevronDown size={16} className="tw-text-gray-400" />}
            </button>
            {open && (
                <div className="tw-overflow-x-auto">
                    <table className="tw-w-full tw-text-xs">
                        <thead className="tw-bg-gray-50">
                            <tr>
                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-semibold tw-text-gray-600">Row</th>
                                <th className="tw-px-3 tw-py-2 tw-text-left tw-font-semibold tw-text-gray-600">Description</th>
                                <th className="tw-px-3 tw-py-2 tw-text-right tw-font-semibold tw-text-gray-600">NOS</th>
                                <th className="tw-px-3 tw-py-2 tw-text-right tw-font-semibold tw-text-gray-600">Unit Wt</th>
                                <th className="tw-px-3 tw-py-2 tw-text-right tw-font-semibold tw-text-gray-600">F1</th>
                                <th className="tw-px-3 tw-py-2 tw-text-right tw-font-semibold tw-text-gray-600">F2</th>
                                <th className="tw-px-3 tw-py-2 tw-text-right tw-font-semibold tw-text-gray-600">Length</th>
                                <th className="tw-px-3 tw-py-2 tw-text-right tw-font-semibold tw-text-gray-600">Total Qty</th>
                                <th className="tw-px-3 tw-py-2 tw-text-right tw-font-semibold tw-text-gray-600">Weight MT</th>
                            </tr>
                        </thead>
                        <tbody className="tw-divide-y tw-divide-gray-100">
                            {line_items?.map((item, i) => (
                                <tr key={i} className="hover:tw-bg-gray-50" title={item.formula_note}>
                                    <td className="tw-px-3 tw-py-2 tw-text-gray-500">{i + 1}</td>
                                    <td className="tw-px-3 tw-py-2 tw-font-medium tw-text-gray-800">{item.row_label}</td>
                                    <td className="tw-px-3 tw-py-2 tw-text-right tw-text-gray-600">{item.nos}</td>
                                    <td className="tw-px-3 tw-py-2 tw-text-right tw-text-gray-600">{item.unit_weight} {item.unit_weight_uom}</td>
                                    <td className="tw-px-3 tw-py-2 tw-text-right tw-text-gray-600">{item.f1}</td>
                                    <td className="tw-px-3 tw-py-2 tw-text-right tw-text-gray-600">{item.f2}</td>
                                    <td className="tw-px-3 tw-py-2 tw-text-right tw-text-gray-600">{item.length_m}</td>
                                    <td className="tw-px-3 tw-py-2 tw-text-right tw-text-gray-600">{item.total_qty_kg?.toLocaleString()} kg</td>
                                    <td className="tw-px-3 tw-py-2 tw-text-right tw-font-semibold tw-text-gray-900">{item.weight_mt?.toFixed(3)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

const OverrideInput = ({ label, value, onChange, type = "text", options, placeholder }) => {
    if (options) {
        return (
            <div>
                <label className="tw-block tw-text-xs tw-font-medium tw-text-gray-700 tw-mb-1">{label}</label>
                <select
                    value={value || ""}
                    onChange={(e) => onChange(e.target.value)}
                    className="tw-w-full tw-px-3 tw-py-2 tw-text-xs tw-rounded-md tw-border tw-border-gray-300 focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500 tw-outline-none tw-bg-white"
                >
                    <option value="">Default</option>
                    {options.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </select>
            </div>
        );
    }
    if (type === "checkbox") {
        return (
            <label className="tw-flex tw-items-center tw-gap-2 tw-text-sm tw-text-gray-700 tw-cursor-pointer">
                <input
                    type="checkbox"
                    checked={!!value}
                    onChange={(e) => onChange(e.target.checked)}
                    className="tw-rounded tw-border-gray-300 tw-text-blue-600 focus:tw-ring-blue-500"
                />
                {label}
            </label>
        );
    }
    return (
        <div>
            <label className="tw-block tw-text-xs tw-font-medium tw-text-gray-700 tw-mb-1">{label}</label>
            <input
                type={type}
                value={value || ""}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder || "Default"}
                className="tw-w-full tw-px-3 tw-py-2 tw-text-xs tw-rounded-md tw-border tw-border-gray-300 focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500 tw-outline-none"
            />
        </div>
    );
};

const DESPage = () => {
    const { projectId, desRunId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const inlineData = location.state?.inlineDesData;
    const token = localStorage.getItem("token");

    const [desData, setDesData] = useState(null);
    const [, setDesDetail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [recalculateLoading, setRecalculateLoading] = useState(false);
    const [showOverrides, setShowOverrides] = useState(false);

    const [overrides, setOverrides] = useState({
        primary: {},
        secondary: {},
        sheeting: {},
        accessories: {},
        material_fy_mpa: "",
        material_e_mpa: "",
        design_code: "",
    });

    const fetchDESRun = async (id) => {
        try {
            const res = await fetch(`${backendUrl}/des/calculation/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error("Failed to fetch DES run.");
            const json = await res.json();
            return json.data || json;
        } catch (err) {
            console.error("Error fetching DES run:", err);
            throw err;
        }
    };

    const fetchDESDetail = async (id) => {
        try {
            const res = await fetch(`${backendUrl}/des/calculation/${id}/detail`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error("Failed to fetch DES detail.");
            const json = await res.json();
            return json.data || json;
        } catch (err) {
            console.error("Error fetching DES detail:", err);
            throw err;
        }
    };

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                if (inlineData) {
                    // Use inline data from navigation state (backend returned data without run_id)
                    setDesData(inlineData);
                    setDesDetail(inlineData);
                } else if (desRunId && desRunId !== "inline") {
                    const [data, detail] = await Promise.all([
                        fetchDESRun(desRunId),
                        fetchDESDetail(desRunId),
                    ]);
                    setDesData(data);
                    setDesDetail(detail);
                } else {
                    throw new Error("No DES run ID or inline data available.");
                }
            } catch (err) {
                setError(err.message);
                toast.error(err.message);
            } finally {
                setLoading(false);
            }
        };
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [desRunId, token, inlineData]);

    const handleOverrideChange = (section, key, value) => {
        setOverrides((prev) => ({
            ...prev,
            [section]: { ...prev[section], [key]: value },
        }));
    };

    const handleTopLevelOverride = (key, value) => {
        setOverrides((prev) => ({ ...prev, [key]: value }));
    };

    const handleRecalculate = async () => {
        setRecalculateLoading(true);
        try {
            const payload = {
                process_id: desData?.process_id,
                project_id: projectId,
                user_id: localStorage.getItem("user_id"),
                overrides: {
                    primary: Object.fromEntries(Object.entries(overrides.primary).filter(([, v]) => v !== "" && v !== undefined && v !== null)),
                    secondary: Object.fromEntries(Object.entries(overrides.secondary).filter(([, v]) => v !== "" && v !== undefined && v !== null)),
                    sheeting: Object.fromEntries(Object.entries(overrides.sheeting).filter(([, v]) => v !== "" && v !== undefined && v !== null)),
                    accessories: Object.fromEntries(Object.entries(overrides.accessories).filter(([, v]) => v !== "" && v !== undefined && v !== null)),
                    ...(overrides.material_fy_mpa ? { material_fy_mpa: Number(overrides.material_fy_mpa) } : {}),
                    ...(overrides.material_e_mpa ? { material_e_mpa: Number(overrides.material_e_mpa) } : {}),
                    ...(overrides.design_code ? { design_code: overrides.design_code } : {}),
                },
            };

            const res = await fetch(`${backendUrl}/des/calculate`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.detail || json.message || "DES recalculation failed.");
            }
            toast.success(json.message || "DES recalculated successfully!");
            if (json.des_run_id) {
                navigate(`/projects/${projectId}/des/${json.des_run_id}`);
            }
        } catch (err) {
            console.error("Recalculate error:", err);
            toast.error(err.message || "Recalculation failed.");
        } finally {
            setRecalculateLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="tw-min-h-screen tw-bg-gray-50 tw-flex tw-items-center tw-justify-center">
                <div className="tw-flex tw-items-center tw-gap-3">
                    <Loader2 size={24} className="tw-animate-spin tw-text-blue-600" />
                    <span className="tw-text-sm tw-text-gray-600">Loading DES...</span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="tw-min-h-screen tw-bg-gray-50 tw-flex tw-items-center tw-justify-center">
                <div className="tw-text-center">
                    <AlertCircle size={32} className="tw-text-red-500 tw-mx-auto tw-mb-2" />
                    <p className="tw-text-sm tw-text-red-600">{error}</p>
                    <button
                        onClick={() => navigate(-1)}
                        className="tw-mt-4 tw-text-sm tw-text-blue-600 hover:tw-text-blue-700"
                    >
                        Go Back
                    </button>
                </div>
            </div>
        );
    }

    const breakup = desData?.breakup || {};
    const buildingAreas = desData?.building_areas || {};
    const categories = breakup?.categories || [];
    const isEstimated = desData?.is_primary_estimated;

    return (
        <div className="tw-min-h-screen tw-bg-gray-50">
            {/* Header */}
            <div className="tw-sticky tw-top-0 tw-z-10 tw-bg-white tw-border-b tw-border-gray-200 tw-px-4 tw-py-3">
                <div className="tw-max-w-[95%] tw-mx-auto tw-flex tw-items-center tw-justify-between">
                    <div className="tw-flex tw-items-center tw-gap-3">
                        <button
                            onClick={() => navigate(-1)}
                            className="tw-p-1.5 tw-rounded-md hover:tw-bg-gray-100 tw-transition-colors"
                        >
                            <ChevronLeft size={18} className="tw-text-gray-600" />
                        </button>
                        <div>
                            <h1 className="tw-text-lg tw-font-bold tw-text-gray-900">Design Estimation Sheet</h1>
                            <p className="tw-text-xs tw-text-gray-500">Run ID: {desRunId?.slice(0, 16)}...</p>
                        </div>
                    </div>
                    <div className="tw-flex tw-items-center tw-gap-2">
                        <button
                            onClick={() => setShowOverrides(!showOverrides)}
                            className={`tw-flex tw-items-center tw-gap-1.5 tw-px-3 tw-py-1.5 tw-rounded-md tw-text-xs tw-font-medium tw-transition-colors ${
                                showOverrides
                                    ? "tw-bg-blue-600 tw-text-white"
                                    : "tw-bg-blue-50 tw-text-blue-700 hover:tw-bg-blue-100"
                            }`}
                        >
                            <Settings size={14} />
                            Overrides
                        </button>
                        <button
                            onClick={handleRecalculate}
                            disabled={recalculateLoading}
                            className={`tw-inline-flex tw-items-center tw-gap-2 tw-px-3 tw-py-1.5 tw-rounded-md tw-text-xs tw-font-medium tw-transition-colors ${
                                recalculateLoading
                                    ? "tw-bg-blue-400 tw-text-white tw-cursor-wait"
                                    : "tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white"
                            }`}
                        >
                            {recalculateLoading ? (
                                <>
                                    <Loader2 size={14} className="tw-animate-spin" />
                                    Calculating...
                                </>
                            ) : (
                                <>
                                    <Play size={14} />
                                    Recalculate
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            <div className="tw-max-w-[95%] tw-mx-auto tw-p-4 tw-space-y-4">
                {/* Estimated badge */}
                {isEstimated && (
                    <div className="tw-flex tw-items-center tw-gap-2 tw-px-3 tw-py-2 tw-bg-yellow-50 tw-border tw-border-yellow-200 tw-rounded-md">
                        <Info size={16} className="tw-text-yellow-600 tw-shrink-0" />
                        <span className="tw-text-xs tw-text-yellow-700">
                            Primary steel is estimated. Run STAAD for precise values.
                        </span>
                    </div>
                )}

                {/* Summary Cards */}
                <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-4 tw-gap-4">
                    <Card title="Primary Steel" icon={Building2}>
                        <div className="tw-flex tw-items-baseline tw-gap-2">
                            <span className="tw-text-2xl tw-font-bold tw-text-gray-900">{breakup.primary_total_mt?.toFixed(3)}</span>
                            <span className="tw-text-sm tw-text-gray-500">MT</span>
                        </div>
                        {isEstimated && (
                            <span className="tw-text-[10px] tw-text-yellow-600 tw-font-medium">Estimated</span>
                        )}
                    </Card>
                    <Card title="Secondary Steel" icon={Weight}>
                        <div className="tw-flex tw-items-baseline tw-gap-2">
                            <span className="tw-text-2xl tw-font-bold tw-text-gray-900">{breakup.secondary_total_mt?.toFixed(3)}</span>
                            <span className="tw-text-sm tw-text-gray-500">MT</span>
                        </div>
                    </Card>
                    <Card title="Sheeting" icon={Ruler}>
                        <div className="tw-flex tw-items-baseline tw-gap-2">
                            <span className="tw-text-2xl tw-font-bold tw-text-gray-900">{breakup.sheeting_total_mt?.toFixed(3)}</span>
                            <span className="tw-text-sm tw-text-gray-500">MT</span>
                        </div>
                    </Card>
                    <Card title="Grand Total" icon={ShieldCheck}>
                        <div className="tw-flex tw-items-baseline tw-gap-2">
                            <span className="tw-text-2xl tw-font-bold tw-text-gray-900">{breakup.grand_total_mt?.toFixed(3)}</span>
                            <span className="tw-text-sm tw-text-gray-500">MT</span>
                        </div>
                        <div className="tw-text-xs tw-text-gray-500 tw-mt-1">
                            {breakup.steel_per_m2_kg?.toFixed(1)} kg/m²
                        </div>
                    </Card>
                </div>

                {/* Building Areas */}
                <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-3">
                    {[
                        { label: "Roof Area", value: buildingAreas.roof_area_m2, unit: "m²" },
                        { label: "Wall Area", value: buildingAreas.wall_area_m2, unit: "m²" },
                        { label: "Mezzanine Area", value: buildingAreas.mezzanine_area_m2, unit: "m²" },
                        { label: "Total Building Area", value: buildingAreas.total_building_area_m2, unit: "m²" },
                    ].map((item) => (
                        <div key={item.label} className="tw-bg-white tw-rounded-md tw-border tw-border-gray-200 tw-px-3 tw-py-2">
                            <div className="tw-text-[10px] tw-text-gray-500 tw-uppercase tw-tracking-wide">{item.label}</div>
                            <div className="tw-text-sm tw-font-bold tw-text-gray-900">
                                {item.value?.toLocaleString()} <span className="tw-text-xs tw-font-normal tw-text-gray-500">{item.unit}</span>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Category Tables */}
                <div className="tw-space-y-3">
                    <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800">Detail Estimation</h3>
                    {categories.map((cat, i) => (
                        <CategorySection key={i} category={cat} defaultOpen={i === 0} />
                    ))}
                </div>

                {/* Override Panel */}
                {showOverrides && (
                    <div className="tw-bg-white tw-rounded-lg tw-border tw-border-gray-200 tw-p-4 tw-space-y-4">
                        <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800">Overrides</h3>

                        {/* Primary Overrides */}
                        <div>
                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-tracking-wide tw-mb-2">Primary Steel</h4>
                            <div className="tw-grid tw-grid-cols-1 sm:tw-grid-cols-2 lg:tw-grid-cols-3 tw-gap-3">
                                <OverrideInput label="Connection Factor" value={overrides.primary.connection_factor} onChange={(v) => handleOverrideChange("primary", "connection_factor", Number(v))} type="number" />
                                <OverrideInput label="Frame Weight (kg)" value={overrides.primary.frame_weight_per_frame_kg} onChange={(v) => handleOverrideChange("primary", "frame_weight_per_frame_kg", Number(v))} type="number" />
                                <OverrideInput label="Braced Bays" value={overrides.primary.number_of_braced_bays} onChange={(v) => handleOverrideChange("primary", "number_of_braced_bays", Number(v))} type="number" />
                                <OverrideInput label="Bracing Type" value={overrides.primary.bracing_type} onChange={(v) => handleOverrideChange("primary", "bracing_type", v)} options={[{ value: "rod", label: "Rod" }, { value: "angle", label: "Angle" }, { value: "pipe", label: "Pipe" }, { value: "tube", label: "Tube" }]} />
                                <OverrideInput label="Bracing Size" value={overrides.primary.bracing_member_size} onChange={(v) => handleOverrideChange("primary", "bracing_member_size", v)} placeholder="e.g. 16mm" />
                                <OverrideInput label="Sag Rod Type" value={overrides.primary.sag_rod_type} onChange={(v) => handleOverrideChange("primary", "sag_rod_type", v)} placeholder="e.g. 16mm" />
                                <OverrideInput label="Flange Brace" value={overrides.primary.flange_brace_material} onChange={(v) => handleOverrideChange("primary", "flange_brace_material", v)} placeholder="e.g. GI_50x50x2" />
                            </div>
                        </div>

                        {/* Secondary Overrides */}
                        <div>
                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-tracking-wide tw-mb-2">Secondary Steel</h4>
                            <div className="tw-grid tw-grid-cols-1 sm:tw-grid-cols-2 lg:tw-grid-cols-3 tw-gap-3">
                                <OverrideInput label="Purlin Section" value={overrides.secondary.purlin_section_designation} onChange={(v) => handleOverrideChange("secondary", "purlin_section_designation", v)} placeholder="e.g. Z200X1.5" />
                                <OverrideInput label="Girt Section" value={overrides.secondary.girt_section_designation} onChange={(v) => handleOverrideChange("secondary", "girt_section_designation", v)} placeholder="e.g. Z200X2.0" />
                                <OverrideInput label="Purlin Spacing (m)" value={overrides.secondary.purlin_spacing_m} onChange={(v) => handleOverrideChange("secondary", "purlin_spacing_m", Number(v))} type="number" />
                                <OverrideInput label="Girt Spacing (m)" value={overrides.secondary.girt_spacing_m} onChange={(v) => handleOverrideChange("secondary", "girt_spacing_m", Number(v))} type="number" />
                                <OverrideInput label="Section Arrangement" value={overrides.secondary.section_arrangement} onChange={(v) => handleOverrideChange("secondary", "section_arrangement", v)} options={[{ value: "single", label: "Single" }, { value: "nested", label: "Nested" }]} />
                            </div>
                        </div>

                        {/* Sheeting Overrides */}
                        <div>
                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-tracking-wide tw-mb-2">Sheeting</h4>
                            <div className="tw-grid tw-grid-cols-1 sm:tw-grid-cols-2 lg:tw-grid-cols-3 tw-gap-3">
                                <OverrideInput label="Roof Sheet Type" value={overrides.sheeting.roof_sheet_type} onChange={(v) => handleOverrideChange("sheeting", "roof_sheet_type", v)} placeholder="e.g. SSR_0.52" />
                                <OverrideInput label="Wall Sheet Type" value={overrides.sheeting.wall_sheet_type} onChange={(v) => handleOverrideChange("sheeting", "wall_sheet_type", v)} placeholder="e.g. WALL_0.50" />
                                <OverrideInput label="Roof Liner" value={overrides.sheeting.roof_liner_exists} onChange={(v) => handleOverrideChange("sheeting", "roof_liner_exists", v)} type="checkbox" />
                                <OverrideInput label="Wall Liner" value={overrides.sheeting.wall_liner_exists} onChange={(v) => handleOverrideChange("sheeting", "wall_liner_exists", v)} type="checkbox" />
                            </div>
                        </div>

                        {/* Accessories */}
                        <div>
                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-tracking-wide tw-mb-2">Accessories</h4>
                            <div className="tw-grid tw-grid-cols-1 sm:tw-grid-cols-2 lg:tw-grid-cols-4 tw-gap-3">
                                <OverrideInput label="Life Line" value={overrides.accessories.life_line_required} onChange={(v) => handleOverrideChange("accessories", "life_line_required", v)} type="checkbox" />
                                <OverrideInput label="Canopy" value={overrides.accessories.canopy_exists} onChange={(v) => handleOverrideChange("accessories", "canopy_exists", v)} type="checkbox" />
                                <OverrideInput label="Mezzanine" value={overrides.accessories.mezzanine_exists} onChange={(v) => handleOverrideChange("accessories", "mezzanine_exists", v)} type="checkbox" />
                                <OverrideInput label="Cable Tray" value={overrides.accessories.cable_tray_exists} onChange={(v) => handleOverrideChange("accessories", "cable_tray_exists", v)} type="checkbox" />
                                <OverrideInput label="Staircases" value={overrides.accessories.staircase_count} onChange={(v) => handleOverrideChange("accessories", "staircase_count", Number(v))} type="number" />
                                <OverrideInput label="Downspouts" value={overrides.accessories.downspout_count} onChange={(v) => handleOverrideChange("accessories", "downspout_count", Number(v))} type="number" />
                                <OverrideInput label="Gutter Type" value={overrides.accessories.gutter_type} onChange={(v) => handleOverrideChange("accessories", "gutter_type", v)} options={[{ value: "GI", label: "GI" }, { value: "MS", label: "MS" }, { value: "None", label: "None" }]} />
                            </div>
                        </div>

                        {/* Material */}
                        <div>
                            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-tracking-wide tw-mb-2">Material</h4>
                            <div className="tw-grid tw-grid-cols-1 sm:tw-grid-cols-3 tw-gap-3">
                                <OverrideInput label="Fy (MPa)" value={overrides.material_fy_mpa} onChange={(v) => handleTopLevelOverride("material_fy_mpa", v)} type="number" />
                                <OverrideInput label="E (MPa)" value={overrides.material_e_mpa} onChange={(v) => handleTopLevelOverride("material_e_mpa", v)} type="number" />
                                <OverrideInput label="Design Code" value={overrides.design_code} onChange={(v) => handleTopLevelOverride("design_code", v)} placeholder="IS / AISC" />
                            </div>
                        </div>

                        <div className="tw-flex tw-justify-end tw-pt-2">
                            <button
                                onClick={handleRecalculate}
                                disabled={recalculateLoading}
                                className="tw-inline-flex tw-items-center tw-gap-2 tw-px-4 tw-py-2 tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white tw-text-sm tw-font-medium tw-rounded-md tw-transition-colors disabled:tw-opacity-60"
                            >
                                {recalculateLoading ? (
                                    <>
                                        <Loader2 size={14} className="tw-animate-spin" />
                                        Calculating...
                                    </>
                                ) : (
                                    <>
                                        <Play size={14} />
                                        Recalculate with Overrides
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DESPage;
