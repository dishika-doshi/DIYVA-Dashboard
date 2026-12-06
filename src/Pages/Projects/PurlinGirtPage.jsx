import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
    ChevronLeft,
    ChevronDown,
    ChevronUp,
    CheckCircle,
    AlertCircle,
    Loader2,
    Weight,
    Ruler,
    Settings,
    History,
    Play,
    ShieldCheck,
    ShieldAlert,
    Clock,
    FileText,
    Trash2,
    BookOpen,
    Info,
} from "lucide-react";
import { backendUrl } from "../../Utils/constant";
import ContinuousBeamAnalysis from "../../Components/projects/ContinuousBeamAnalysis.jsx";

const MEMBER_TYPE_LABELS = {
    end_bay_purlin: "End Bay Purlin",
    int_bay_purlin: "Intermediate Bay Purlin",
    sw_end_bay_girt: "Side Wall End Bay Girt",
    sw_int_bay_girt: "Side Wall Intermediate Bay Girt",
    ew_end_bay_girt: "End Wall End Bay Girt",
    ew_int_bay_girt: "End Wall Intermediate Bay Girt",
    simple_purlin: "Simple Span Purlin",
    simple_girt: "Simple Span Girt",
    cable_tray_runner: "Cable Tray Runner",
};

const INTERMEDIATE_TYPES = ["int_bay_purlin", "sw_int_bay_girt", "ew_int_bay_girt"];

const END_BAY_MAP = {
    int_bay_purlin: "end_bay_purlin",
    sw_int_bay_girt: "sw_end_bay_girt",
    ew_int_bay_girt: "ew_end_bay_girt",
};

const parseSectionFamily = (designation) => {
    if (!designation) return "";
    const match = designation.match(/^([A-Za-z]+\d+)/);
    return match ? match[1] : designation;
};

const getEndBayType = (memberType) => END_BAY_MAP[memberType] || null;

const PROPERTY_TOOLTIPS = {
    // Design Info
    "Governing Load Case": "Load combination producing the maximum demand on this member (e.g., DL+LL, DL+WL_Suction).",
    "Section": "Cold-formed steel section chosen from the section library for this member.",
    "Px (major)": "Major-axis line load (kN/m) = governing pressure × member spacing. Inputs: spacing_mm and governing wind/dead/live pressures.",
    "Py (minor)": "Minor-axis line load (kN/m) from wind pressure component parallel to the member flange. Inputs: spacing_mm, roof slope, wind pressure.",
    "Weight/m": "Self-weight of the selected section per meter, taken from the section property table (kg/m).",
    "Total Weight": "Total steel weight = weight/m × total length × quantity. Inputs: weight_kg_m, span_m, quantity.",
    "Iterations": "Number of section/spacing combinations evaluated by the optimizer before selecting this member.",
    // Moment & Stress
    "Mxx (midspan)": "Major-axis bending moment at midspan from continuous-beam coefficients using Px and span (kN·m).",
    "Mxx (support)": "Major-axis bending moment over the support from continuous-beam coefficients (kN·m).",
    "Mxx (lap)": "Major-axis bending moment at the lap splice location (kN·m).",
    "Myy": "Minor-axis bending moment from Py (kN·m).",
    "σbx": "Major-axis bending stress = Mxx / section modulus Sx (MPa).",
    "σby": "Minor-axis bending stress = Myy / section modulus Sy (MPa).",
    "τv": "Shear stress in the web = shear force / web area (MPa).",
    // Checks
    "Bending Stress Unity": "Combined bending check: σbx/fbx + σby/fby ≤ 1.0 per IS 801 / IS 800.",
    "Shear Stress": "Shear unity check: τv / allowable shear stress ≤ 1.0.",
    "Deflection": "Serviceability check: actual deflection under service loads vs allowable = span / deflection_limit_ratio.",
    "Axial Combined Unity": "Combined axial compression + bending unity check per IS 800 / IS 801.",
    "Web Crippling": "Bearing/crippling capacity at support reaction using input bearing_length_mm.",
    "Web Depth": "Web depth-to-thickness ratio limitation check.",
    "Web Bending": "Web bending stress limitation check.",
    "Flat Width": "Flat width-to-thickness ratio check (w/t ≤ 60) per IS 801 Clause 5.2.3.",
    "Combined Shear + Bending": "Shear + bending interaction check per design standard.",
    // Forces Summary
    "UDL (major axis)": "Uniformly distributed load acting on the major axis (kN/m).",
    "UDL (minor axis)": "Uniformly distributed load acting on the minor axis (kN/m).",
    "Support Reaction": "Reaction force at the support from applied loads (kN).",
    "Mxx at Midspan": "Major-axis bending moment at midspan (kN·m).",
    "Mxx at Support": "Major-axis bending moment over the support (kN·m).",
    "Mxx at Lap": "Major-axis bending moment at the lap splice (kN·m).",
    "Myy (sag rods)": "Minor-axis bending moment resisted with sag rods (kN·m).",
    // Inputs Snapshot
    "PURLIN SECTION": "Section designation used in the calculation.",
    "Member type": "Member classification (purlin/girt/end bay/intermediate bay).",
    "Type of section": "Section arrangement such as single or double section.",
    "SPAN OF THE PURLIN": "Clear span of the member from frame center to center (m).",
    "ROOF SLOPE": "Roof slope as a ratio (e.g., 1 in 10).",
    "NO OF SAG RODS": "Number of sag rods / anti-sag bars per member.",
    "PURLIN LAP": "Lap length at supports (mm).",
    "SPACING OF MEMBER": "Center-to-center spacing of the member (mm).",
    "Optimized Spacing": "Spacing selected by the optimizer (mm).",
    "ROOF ANGLE": "Roof slope angle in degrees.",
    "Continuous": "Whether the member is modeled as continuous over multiple spans.",
    "Number of spans": "Number of continuous spans.",
    "Internal Pressure coeff.": "Internal pressure coefficient (Cpi) from wind load input.",
    "External Pressure coeff.": "External pressure coefficient (Cpe) from wind load input.",
    "Dead Load inc. Self weight": "Dead load input including member self-weight (kN/m²).",
    "Live load (Inc. of collateral, if any)": "Live / collateral load input (kN/m²).",
    "Design Wind pressure (Pd)": "Design wind pressure = base wind pressure × kd × kc × ka × pressure coefficient (kN/m²).",
    "Load combination factors": "Factors applied to dead, live and wind loads in the governing load combination.",
    "Total Nos. of Purlins": "Total number of members calculated from bay counts and purlin lines.",
    // Optimizer summary
    "Candidates checked": "Number of section candidates evaluated by the optimizer.",
    "Combinations": "Total section × spacing × sag-rod combinations checked.",
    "Passing found": "Number of combinations that satisfy all design checks.",
    "Selected spacing": "Final optimizer-selected spacing for this member.",
    // Passing options headers
    "Weight": "Section weight per meter (kg/m).",
    "Spacing": "Center-to-center spacing of the member (mm).",
    "Nos": "Total number of members required.",
    "Pd": "Design wind pressure used for this spacing (kN/m²).",
    "Selected": "Whether this is the currently selected option.",
};

const LabelWithTip = ({ label, text, className = "" }) => (
    <span
        className={`tw-inline-flex tw-items-center tw-gap-1 ${className}`}
        title={text || undefined}
    >
        {label}
        {text && (
            <Info
                size={12}
                className="tw-text-gray-400 hover:tw-text-gray-600 tw-shrink-0"
            />
        )}
    </span>
);

const StatusBadge = ({ pass }) => (
    <span
        className={`tw-inline-flex tw-items-center tw-gap-1 tw-px-2 tw-py-0.5 tw-rounded-full tw-text-xs tw-font-semibold ${
            pass
                ? "tw-bg-green-100 tw-text-green-700"
                : "tw-bg-red-100 tw-text-red-700"
        }`}
    >
        {pass ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
        {pass ? "PASS" : "FAIL"}
    </span>
);

const StatusBanner = ({ status, allPass, totalWeight, failCount }) => {
    if (status === "failed") {
        return (
            <div className="tw-bg-red-50 tw-border tw-border-red-200 tw-rounded-lg tw-p-4 tw-flex tw-items-start tw-gap-3">
                <AlertCircle size={20} className="tw-text-red-500 tw-shrink-0 tw-mt-0.5" />
                <div>
                    <h2 className="tw-text-base tw-font-bold tw-text-red-800">Structural Design Failed</h2>
                    <p className="tw-text-sm tw-text-red-600">{failCount} member{failCount !== 1 ? "s" : ""} did not pass required checks. Review failures below and adjust overrides.</p>
                </div>
            </div>
        );
    }
    if (allPass) {
        return (
            <div className="tw-bg-green-50 tw-border tw-border-green-200 tw-rounded-lg tw-p-4 tw-flex tw-items-start tw-gap-3">
                <CheckCircle size={20} className="tw-text-green-500 tw-shrink-0 tw-mt-0.5" />
                <div>
                    <h2 className="tw-text-base tw-font-bold tw-text-green-800">All Members Pass</h2>
                    <p className="tw-text-sm tw-text-green-600">Total steel weight: {totalWeight?.toFixed(1)} kg</p>
                </div>
            </div>
        );
    }
    return (
        <div className="tw-bg-amber-50 tw-border tw-border-amber-200 tw-rounded-lg tw-p-4 tw-flex tw-items-start tw-gap-3">
            <AlertCircle size={20} className="tw-text-amber-500 tw-shrink-0 tw-mt-0.5" />
            <div>
                <h2 className="tw-text-base tw-font-bold tw-text-amber-800">Partial Pass</h2>
                <p className="tw-text-sm tw-text-amber-600">Some members passed, others failed.</p>
            </div>
        </div>
    );
};

const StandardsSection = ({ standards }) => {
    const [expanded, setExpanded] = useState(false);
    if (!standards) return null;
    const { total_references, standards_used, checks_performed, vector_db_validations } = standards;
    return (
        <div className="tw-bg-white tw-rounded-lg tw-border tw-border-gray-200 tw-overflow-hidden">
            <button
                onClick={() => setExpanded(!expanded)}
                className="tw-w-full tw-px-4 tw-py-3 tw-flex tw-items-center tw-justify-between hover:tw-bg-gray-50 tw-transition-colors tw-bg-gray-50 tw-border-b tw-border-gray-100"
            >
                <div className="tw-flex tw-items-center tw-gap-2">
                    <BookOpen size={18} className="tw-text-gray-500" />
                    <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800">Standards &amp; References</h3>
                    <span className="tw-text-xs tw-text-gray-500 tw-ml-2">{total_references || 0} formulas</span>
                </div>
                {expanded ? <ChevronUp size={16} className="tw-text-gray-400" /> : <ChevronDown size={16} className="tw-text-gray-400" />}
            </button>
            {expanded && (
                <div className="tw-p-4 tw-space-y-4">
                    {standards_used && Object.entries(standards_used).length > 0 && (
                        <div>
                            <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Standards Used</h4>
                            <div className="tw-space-y-2">
                                {Object.entries(standards_used).map(([std, clauses]) => (
                                    <div key={std} className="tw-text-sm">
                                        <span className="tw-font-semibold tw-text-gray-800">{std}</span>
                                        <span className="tw-text-gray-500 tw-ml-2">{clauses.join(", ")}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    {checks_performed && checks_performed.length > 0 && (
                        <div>
                            <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Checks Performed ({checks_performed.length})</h4>
                            <div className="tw-flex tw-flex-wrap tw-gap-1.5">
                                {checks_performed.map((check) => (
                                    <span key={check} className="tw-px-2 tw-py-0.5 tw-bg-gray-100 tw-text-gray-700 tw-text-xs tw-rounded-full">
                                        {check}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                    {vector_db_validations && vector_db_validations.length > 0 && (
                        <div>
                            <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Vector DB Cross-Check</h4>
                            <div className="tw-space-y-1.5">
                                {vector_db_validations.map((v, i) => (
                                    <div key={i} className={`tw-flex tw-items-center tw-justify-between tw-px-3 tw-py-2 tw-rounded-md tw-text-sm ${v.found ? 'tw-bg-green-50' : 'tw-bg-red-50'}`}>
                                        <div className="tw-flex tw-items-center tw-gap-2">
                                            <span className="tw-font-medium tw-text-gray-800">{v.formula_id}</span>
                                            <span className="tw-text-gray-500">{v.standard} {v.clause}</span>
                                        </div>
                                        <div className="tw-flex tw-items-center tw-gap-3">
                                            <span className={`tw-font-semibold ${v.found ? 'tw-text-green-700' : 'tw-text-red-700'}`}>{v.found ? '✓ Found' : '✗ Missing'}</span>
                                            <span className="tw-text-gray-500">{(v.confidence * 100).toFixed(0)}%</span>
                                            <span className="tw-text-gray-400 tw-truncate tw-max-w-[200px]" title={v.file_name}>{v.file_name}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const ForcesSummary = ({ member }) => {
    const rows = [
        { label: "UDL (major axis)", value: member.px_governing_kn_m, unit: "kN/m" },
        { label: "UDL (minor axis)", value: member.py_governing_kn_m, unit: "kN/m" },
        { label: "Support Reaction", value: member.actual_reaction_kn, unit: "kN" },
        { label: "Mxx at Midspan", value: member.mxx_midspan_knm, unit: "kN·m" },
        { label: "Mxx at Support", value: member.mxx_support_knm, unit: "kN·m" },
        { label: "Mxx at Lap", value: member.mxx_lap_knm, unit: "kN·m" },
        { label: "Myy (sag rods)", value: member.myy_knm, unit: "kN·m" },
    ].filter(r => r.value !== undefined && r.value !== null);

    return (
        <div className="tw-mt-4">
            <h4 className="tw-text-xs tw-font-semibold tw-text-gray-700 tw-mb-2">Forces &amp; Moments Summary</h4>
            <div className="tw-grid tw-grid-cols-2 sm:tw-grid-cols-4 tw-gap-2">
                {rows.map((r) => (
                    <div key={r.label} className="tw-bg-gray-50 tw-rounded-md tw-px-3 tw-py-2">
                        <LabelWithTip label={r.label} text={PROPERTY_TOOLTIPS[r.label]} className="tw-text-sm tw-text-gray-500 tw-uppercase tw-tracking-wide" />
                        <div className="tw-text-base tw-font-bold tw-text-gray-900">
                            {typeof r.value === "number" ? r.value.toFixed(2) : r.value} <span className="tw-text-sm tw-font-normal tw-text-gray-500">{r.unit}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

const InputsSnapshot = ({ member, compact = false }) => {
    const snap = member.inputs_snapshot;
    if (!snap) return null;

    const lcf = snap.load_combination_factors;
    const lcfDisplay = lcf
        ? Object.entries(lcf)
              .map(([k, v]) => `${k}=${v}`)
              .join(", ")
        : null;

    const sections = [
        {
            title: "Section & Geometry",
            items: [
                { label: "PURLIN SECTION", value: snap.section_designation },
                { label: "Member type", value: snap.member_type },
                { label: "Type of section", value: snap.section_arrangement },
                { label: "SPAN OF THE PURLIN", value: snap.span_m, unit: "m" },
                { label: "ROOF SLOPE", value: snap.roof_slope_str },
                { label: "NO OF SAG RODS", value: snap.number_of_sag_rods },
                { label: "PURLIN LAP", value: snap.lap_length_mm, unit: "mm" },
                { label: "SPACING OF MEMBER", value: snap.spacing_mm, unit: "mm" },
                { label: "Optimized Spacing", value: snap.optimized_spacing_mm, unit: "mm" },
                { label: "ROOF ANGLE", value: snap.roof_angle_deg, unit: "deg" },
                { label: "Continuous", value: snap.is_continuous !== undefined ? (snap.is_continuous ? "Yes" : "No") : null },
                { label: "Number of spans", value: snap.number_of_spans },
            ],
        },
        {
            title: "Pressure Coefficients",
            items: [
                { label: "Internal Pressure coeff.", value: snap.internal_pressure_coefficient },
                { label: "External Pressure coeff.", value: snap.external_pressure_coefficient },
            ],
        },
        {
            title: "Load Data",
            items: [
                { label: "Dead Load inc. Self weight", value: snap.dead_load_kn_m2, unit: "kN/m²" },
                { label: "Live load (Inc. of collateral, if any)", value: snap.live_load_kn_m2, unit: "kN/m²" },
                { label: "Design Wind pressure (Pd)", value: snap.wind_pressure_kn_m2, unit: "kN/m²" },
                { label: "Load combination factors", value: lcfDisplay },
            ],
        },
    ];

    const qty = member.quantity ?? snap?.quantity;
    const qtyFormula = member.quantity_formula ?? snap?.quantity_formula;

    const inner = (
        <div className={compact ? "" : "tw-space-y-3"}>
            {qty !== undefined && qty !== null && (
                <div className={`${compact ? "tw-mb-3 tw-p-2 tw-bg-blue-50 tw-rounded-md" : "tw-bg-blue-50 tw-rounded-md tw-p-3 tw-mb-3"}`}>
                    <LabelWithTip label="Total Nos. of Purlins" text={PROPERTY_TOOLTIPS["Total Nos. of Purlins"]} className={`${compact ? "tw-text-sm" : "tw-text-xs"} tw-text-gray-500 tw-uppercase tw-tracking-wide`} />
                    <span className={`${compact ? "tw-text-xl" : "tw-text-lg"} tw-font-bold tw-text-blue-700 tw-block`}>{qty}</span>
                    {qtyFormula && (
                        <span className={`${compact ? "tw-text-xs" : "tw-text-[10px]"} tw-text-gray-500 tw-block tw-mt-0.5`}>{qtyFormula}</span>
                    )}
                </div>
            )}
            {sections.map((sec) => {
                const hasValues = sec.items.some((it) => it.value !== undefined && it.value !== null);
                if (!hasValues) return null;
                return (
                    <div key={sec.title} className={`${compact ? "tw-mb-3" : "tw-bg-gray-50 tw-rounded-md tw-p-3"}`}>
                        <h5 className={`${compact ? "tw-text-sm" : "tw-text-xs"} tw-font-semibold tw-text-gray-500 tw-uppercase tw-tracking-wide tw-mb-1.5`}>
                            {sec.title}
                        </h5>
                        <div className={`tw-gap-x-3 tw-gap-y-1.5 ${compact ? "tw-space-y-1.5" : "tw-grid tw-grid-cols-2 sm:tw-grid-cols-3 tw-gap-x-4 tw-gap-y-2"}`}>
                            {sec.items.map((it) => {
                                if (it.value === undefined || it.value === null) return null;
                                const display = typeof it.value === "number" ? it.value.toFixed(2) : it.value;
                                return (
                                    <div key={it.label} className="tw-flex tw-flex-col">
                                        <LabelWithTip label={it.label} text={PROPERTY_TOOLTIPS[it.label]} className={`${compact ? "tw-text-sm" : "tw-text-xs"} tw-text-gray-500`} />
                                        <span className={`${compact ? "tw-text-base" : "tw-text-sm"} tw-font-semibold tw-text-gray-900`}>
                                            {display} {it.unit ? <span className="tw-font-normal tw-text-gray-500">{it.unit}</span> : null}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </div>
    );

    if (compact) return inner;

    return (
        <div className="tw-mt-4">
            <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Inputs Used in Calculation</h4>
            {inner}
        </div>
    );
};

const OptimizerTrace = ({ member, onManualSelect, manualOverride, allMembers }) => {
    const opt = member.optimized_parameters;
    const iterations = member.debug_iterations;

    const [showAllIterations, setShowAllIterations] = useState(false);
    const [filter, setFilter] = useState("all"); // all | pass | fail
    const [errorRow, setErrorRow] = useState(null);

    const totalChecked = opt?.total_combinations_checked || iterations?.length || 0;
    const passingCount = opt?.passing_sections_found || 0;
    const isIntermediate = INTERMEDIATE_TYPES.includes(member.member_type);

    const optionKey = (o) => `${o.section_designation}|${Number(o.spacing_mm) || 0}`;
    const memberKey = optionKey(member);

    const { displayOptions, allPassingCount } = useMemo(() => {
        const rawPassingOptions = opt?.all_passing_options || [];
        const mustIncludeKeys = new Set([memberKey]);
        if (manualOverride) mustIncludeKeys.add(optionKey(manualOverride));

        let combined = rawPassingOptions;
        if (!rawPassingOptions.some((po) => optionKey(po) === memberKey)) {
            combined = [
                {
                    section_designation: member.section_designation,
                    spacing_mm: member.spacing_mm,
                    sag_rods: member.sag_rods ?? member.number_of_sag_rods ?? opt?.number_of_sag_rods,
                    stress_unity: member.stress_unity,
                    weight_kg_m: member.weight_kg_m,
                    total_weight_kg: member.total_weight_kg,
                    quantity: member.quantity,
                    pd_kn_m2: member.pd_kn_m2 ?? member.inputs_snapshot?.wind_pressure_kn_m2,
                },
                ...rawPassingOptions,
            ];
        }
        if (
            manualOverride &&
            !combined.some((po) => optionKey(po) === optionKey(manualOverride))
        ) {
            combined = [manualOverride, ...combined];
        }

        const sorted = [...combined].sort((a, b) => {
            const wa = a.weight_kg_m != null ? a.weight_kg_m : Infinity;
            const wb = b.weight_kg_m != null ? b.weight_kg_m : Infinity;
            return wa - wb;
        });

        const TOP_N = 10;
        const included = new Set();
        const result = [];
        for (const po of sorted) {
            const key = optionKey(po);
            if (included.has(key)) continue;
            if (result.length < TOP_N || mustIncludeKeys.has(key)) {
                result.push(po);
                included.add(key);
            }
            if (result.length >= TOP_N && [...mustIncludeKeys].every((k) => included.has(k))) break;
        }
        return { displayOptions: result, allPassingCount: sorted.length };
    }, [opt, member, manualOverride, memberKey]);

    const filteredIterations = useMemo(() => {
        if (!iterations) return [];
        if (filter === "pass") return iterations.filter((it) => it.all_pass);
        if (filter === "fail") return iterations.filter((it) => !it.all_pass);
        return iterations;
    }, [iterations, filter]);

    if (!opt && !iterations) return null;

    const handleRowClick = (po, index) => {
        if (!isIntermediate || !onManualSelect) return;

        const family = parseSectionFamily(po.section_designation);
        const spacing = po.spacing_mm;

        // Find corresponding end bay member
        const endBayType = getEndBayType(member.member_type);
        const endBayMember = allMembers?.find((m) => m.member_type === endBayType);
        const endBayOptions = endBayMember?.optimized_parameters?.all_passing_options || [];

        // Check if end bay has ANY passing option with same family + same spacing
        const endBayHasMatch = endBayOptions.some((opt) => {
            return parseSectionFamily(opt.section_designation) === family && opt.spacing_mm === spacing;
        });

        if (!endBayHasMatch) {
            setErrorRow(index);
            setTimeout(() => setErrorRow(null), 2000);
            return;
        }

        setErrorRow(null);
        onManualSelect(member.member_type, po);
    };

    return (
        <div className="tw-mt-4">
            <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Optimizer Trace</h4>

            {/* Summary cards */}
            <div className="tw-grid tw-grid-cols-2 sm:tw-grid-cols-4 tw-gap-2 tw-mb-3">
                <div className="tw-bg-blue-50 tw-rounded-md tw-px-3 tw-py-2">
                    <LabelWithTip label="Candidates checked" text={PROPERTY_TOOLTIPS["Candidates checked"]} className="tw-text-xs tw-text-gray-500" />
                    <div className="tw-text-sm tw-font-bold tw-text-gray-900">{opt?.total_candidates_checked ?? "—"}</div>
                </div>
                <div className="tw-bg-blue-50 tw-rounded-md tw-px-3 tw-py-2">
                    <LabelWithTip label="Combinations" text={PROPERTY_TOOLTIPS["Combinations"]} className="tw-text-xs tw-text-gray-500" />
                    <div className="tw-text-sm tw-font-bold tw-text-gray-900">{totalChecked}</div>
                </div>
                <div className="tw-bg-green-50 tw-rounded-md tw-px-3 tw-py-2">
                    <LabelWithTip label="Passing found" text={PROPERTY_TOOLTIPS["Passing found"]} className="tw-text-xs tw-text-gray-500" />
                    <div className="tw-text-sm tw-font-bold tw-text-green-700">{passingCount}</div>
                </div>
                <div className="tw-bg-gray-50 tw-rounded-md tw-px-3 tw-py-2">
                    <LabelWithTip label="Selected spacing" text={PROPERTY_TOOLTIPS["Selected spacing"]} className="tw-text-xs tw-text-gray-500" />
                    <div className="tw-text-sm tw-font-bold tw-text-gray-900">
                        {opt?.spacing_mm ? `${opt.spacing_mm.toFixed(0)} mm` : "—"}
                    </div>
                </div>
            </div>

            {/* all_passing_options table */}
            {displayOptions.length > 0 && (
                <div className="tw-mb-3">
                    <h5 className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-uppercase tw-tracking-wide tw-mb-1.5">
                        Top Passing Options (lightest → heaviest)
                        {allPassingCount > displayOptions.length && (
                            <span className="tw-ml-2 tw-font-normal tw-text-gray-400 tw-normal-case">
                                showing {displayOptions.length} of {allPassingCount}
                            </span>
                        )}
                    </h5>
                    <div className="tw-overflow-x-auto tw-border tw-border-gray-200 tw-rounded-md">
                        <table className="tw-w-full tw-text-sm">
                            <thead className="tw-bg-gray-50">
                                <tr>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-left tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Section"]}>Section</th>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-right tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Weight"]}>Weight</th>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-right tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Spacing"]}>Spacing</th>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-right tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Sag Rods"]}>Sag Rods</th>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-right tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Stress Unity"]}>Stress Unity</th>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-right tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Nos"]}>Nos</th>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-right tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Pd"]}>Pd</th>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-right tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Total Weight"]}>Total Weight</th>
                                    <th className="tw-px-2 tw-py-1.5 tw-text-center tw-font-semibold tw-text-gray-600" title={PROPERTY_TOOLTIPS["Selected"]}>Selected</th>
                                </tr>
                            </thead>
                            <tbody className="tw-divide-y tw-divide-gray-100">
                                {displayOptions.map((po, i) => {
                                    const isAutoSelected = po.section_designation === member.section_designation && po.spacing_mm === member.spacing_mm;
                                    const isManualSelected = manualOverride?.section_designation === po.section_designation && manualOverride?.spacing_mm === po.spacing_mm;
                                    const isSelected = isManualSelected || (!manualOverride && isAutoSelected);
                                    const isError = errorRow === i;
                                    const canClick = isIntermediate && onManualSelect && !isSelected;

                                    return (
                                        <tr
                                            key={i}
                                            className={`${isSelected ? "tw-bg-green-50" : ""} ${canClick ? "tw-cursor-pointer hover:tw-bg-blue-50" : ""} ${isError ? "tw-bg-red-50" : ""}`}
                                            onClick={canClick ? () => handleRowClick(po, i) : undefined}
                                        >
                                            <td className="tw-px-2 tw-py-1.5 tw-font-medium tw-text-gray-800">{po.section_designation}</td>
                                            <td className="tw-px-2 tw-py-1.5 tw-text-right tw-text-gray-600">{po.weight_kg_m?.toFixed(2)} kg/m</td>
                                            <td className="tw-px-2 tw-py-1.5 tw-text-right tw-text-gray-600">{po.spacing_mm?.toFixed(0)} mm</td>
                                            <td className="tw-px-2 tw-py-1.5 tw-text-right tw-text-gray-600">{po.sag_rods}</td>
                                            <td className="tw-px-2 tw-py-1.5 tw-text-right tw-text-gray-600">{po.stress_unity?.toFixed(3)}</td>
                                            <td className="tw-px-2 tw-py-1.5 tw-text-right tw-text-gray-600">{po.quantity}</td>
                                            <td className="tw-px-2 tw-py-1.5 tw-text-right tw-text-gray-600">{po.pd_kn_m2?.toFixed(4)} kN/m²</td>
                                            <td className="tw-px-2 tw-py-1.5 tw-text-right tw-text-gray-600">{po.total_weight_kg?.toLocaleString()} kg</td>
                                            <td className="tw-px-2 tw-py-1.5 tw-text-center">
                                                {isError ? (
                                                    <span className="tw-text-xs tw-font-semibold tw-text-red-600">Error</span>
                                                ) : isManualSelected ? (
                                                    <span className="tw-text-xs tw-font-semibold tw-text-blue-600">Manual</span>
                                                ) : isAutoSelected ? (
                                                    <CheckCircle size={14} className="tw-text-green-600 tw-inline" />
                                                ) : null}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Debug iterations toggle */}
            {iterations && iterations.length > 0 && (
                <div>
                    <button
                        onClick={() => setShowAllIterations(!showAllIterations)}
                        className="tw-flex tw-items-center tw-gap-2 tw-text-xs tw-font-medium tw-text-blue-600 hover:tw-text-blue-700 tw-mb-2"
                    >
                        {showAllIterations ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        Full Iteration Trace ({iterations.length} iterations)
                    </button>
                    {showAllIterations && (
                        <div className="tw-border tw-border-gray-200 tw-rounded-md tw-overflow-hidden">
                            <div className="tw-flex tw-gap-2 tw-p-2 tw-bg-gray-50 tw-border-b tw-border-gray-200">
                                {["all", "pass", "fail"].map((f) => (
                                    <button
                                        key={f}
                                        onClick={() => setFilter(f)}
                                        className={`tw-px-2 tw-py-0.5 tw-text-xs tw-rounded-full tw-border ${
                                            filter === f
                                                ? "tw-bg-blue-600 tw-text-white tw-border-blue-600"
                                                : "tw-bg-white tw-text-gray-600 tw-border-gray-300 hover:tw-bg-gray-100"
                                        }`}
                                    >
                                        {f === "all" ? "All" : f === "pass" ? "Pass" : "Fail"}
                                    </button>
                                ))}
                                <span className="tw-text-xs tw-text-gray-500 tw-ml-auto tw-self-center">
                                    Showing {filteredIterations.length} of {iterations.length}
                                </span>
                            </div>
                            <div className="tw-overflow-x-auto tw-max-h-80 tw-overflow-y-auto">
                                <table className="tw-w-full tw-text-xs">
                                    <thead className="tw-bg-gray-50 tw-sticky tw-top-0">
                                        <tr>
                                            <th className="tw-px-2 tw-py-1 tw-text-left tw-font-semibold tw-text-gray-600">Section</th>
                                            <th className="tw-px-2 tw-py-1 tw-text-right tw-font-semibold tw-text-gray-600">Spacing</th>
                                            <th className="tw-px-2 tw-py-1 tw-text-right tw-font-semibold tw-text-gray-600">Sag</th>
                                            <th className="tw-px-2 tw-py-1 tw-text-right tw-font-semibold tw-text-gray-600">Unity</th>
                                            <th className="tw-px-2 tw-py-1 tw-text-right tw-font-semibold tw-text-gray-600">Weight/m</th>
                                            <th className="tw-px-2 tw-py-1 tw-text-right tw-font-semibold tw-text-gray-600">Total Weight</th>
                                            <th className="tw-px-2 tw-py-1 tw-text-center tw-font-semibold tw-text-gray-600">Pass</th>
                                            <th className="tw-px-2 tw-py-1 tw-text-left tw-font-semibold tw-text-gray-600">Failure Reasons</th>
                                        </tr>
                                    </thead>
                                    <tbody className="tw-divide-y tw-divide-gray-100">
                                        {filteredIterations.map((it, i) => (
                                            <tr key={i} className={it.all_pass ? "tw-bg-green-50/50" : ""}>
                                                <td className="tw-px-2 tw-py-1 tw-font-medium tw-text-gray-800 tw-whitespace-nowrap">{it.section_designation}</td>
                                                <td className="tw-px-2 tw-py-1 tw-text-right tw-text-gray-600">{it.spacing_mm?.toFixed(0)}</td>
                                                <td className="tw-px-2 tw-py-1 tw-text-right tw-text-gray-600">{it.sag_rods}</td>
                                                <td className="tw-px-2 tw-py-1 tw-text-right tw-text-gray-600">{it.stress_unity?.toFixed(3)}</td>
                                                <td className="tw-px-2 tw-py-1 tw-text-right tw-text-gray-600">{it.weight_kg_m != null ? `${it.weight_kg_m.toFixed(2)} kg/m` : "—"}</td>
                                                <td className="tw-px-2 tw-py-1 tw-text-right tw-text-gray-600">{it.total_weight_kg != null ? `${Math.round(it.total_weight_kg).toLocaleString()} kg` : "—"}</td>
                                                <td className="tw-px-2 tw-py-1 tw-text-center">
                                                    {it.all_pass ? (
                                                        <CheckCircle size={12} className="tw-text-green-600 tw-inline" />
                                                    ) : (
                                                        <AlertCircle size={12} className="tw-text-red-500 tw-inline" />
                                                    )}
                                                </td>
                                                <td className="tw-px-2 tw-py-1 tw-text-gray-600 tw-max-w-[200px] tw-truncate" title={it.failure_reasons?.join("; ")}>
                                                    {it.failure_reasons?.join("; ") || "—"}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const StructuralDiagrams = ({ member }) => {
    const dd = member.diagram_data;
    if (!dd) return <ForcesSummary member={member} />;

    const {
        x_array_m,
        mxx_array_knm,
        vx_array_kn,
        delta_array_mm,
        support_positions_m,
        span_lengths_m,
    } = dd;

    if (!x_array_m || x_array_m.length < 2) return <ForcesSummary member={member} />;

    const W = 720;
    const H = 440;
    const padL = 52;
    const padR = 16;
    const plotW = W - padL - padR;
    const minX = x_array_m[0];
    const maxX = x_array_m[x_array_m.length - 1];

    const scaleX = (x) => padL + ((x - minX) / (maxX - minX)) * plotW;

    const panelH = 82;
    const gap = 16;
    const topY = 18;

    const pLoading = { top: topY, h: panelH };
    const pBMD = { top: topY + panelH + gap, h: panelH };
    const pSFD = { top: topY + 2 * (panelH + gap), h: panelH };
    const pDefl = { top: topY + 3 * (panelH + gap), h: panelH };

    const makeScaleCenterZero = (values, panelTop, panelHeight, padding) => {
        const minVal = Math.min(...values);
        const maxVal = Math.max(...values);
        const range = Math.max(Math.abs(maxVal), Math.abs(minVal));
        const avail = panelHeight - 2 * padding;
        const pxPerUnit = range > 0 ? avail / (2 * range) : 0;
        const zeroY = panelTop + panelHeight / 2;
        return { scale: (val) => zeroY - val * pxPerUnit, zeroY, range };
    };

    const makeScaleFromZero = (values, panelTop, panelHeight, padding) => {
        const maxVal = Math.max(...values);
        const avail = panelHeight - 2 * padding;
        const pxPerUnit = maxVal > 0 ? avail / maxVal : 0;
        const zeroY = panelTop + panelHeight - padding;
        return { scale: (val) => zeroY - val * pxPerUnit, zeroY, range: maxVal };
    };

    const bmd = makeScaleCenterZero(mxx_array_knm, pBMD.top, pBMD.h, 10);
    const sfd = makeScaleCenterZero(vx_array_kn, pSFD.top, pSFD.h, 10);
    const defl = makeScaleFromZero(delta_array_mm, pDefl.top, pDefl.h, 10);

    const makePath = (xArr, yArr, scX, scY) =>
        xArr.map((x, i) => `${i === 0 ? "M" : "L"} ${scX(x).toFixed(2)} ${scY(yArr[i]).toFixed(2)}`).join(" ");

    const makeFillPath = (xArr, yArr, scX, scY, zeroY) => {
        const pts = xArr.map((x, i) => `${scX(x).toFixed(2)},${scY(yArr[i]).toFixed(2)}`).join(" ");
        return `M ${scX(xArr[0]).toFixed(2)} ${zeroY.toFixed(2)} L ${pts} L ${scX(xArr[xArr.length - 1]).toFixed(2)} ${zeroY.toFixed(2)} Z`;
    };

    const supportXs = (support_positions_m || []).map(scaleX);
    const beamY = pLoading.top + pLoading.h / 2;
    const w = member.px_governing_kn_m || 0;
    const reaction = member.actual_reaction_kn || 0;

    const mPath = makePath(x_array_m, mxx_array_knm, scaleX, bmd.scale);
    const mFill = makeFillPath(x_array_m, mxx_array_knm, scaleX, bmd.scale, bmd.zeroY);
    const vPath = makePath(x_array_m, vx_array_kn, scaleX, sfd.scale);
    const vFill = makeFillPath(x_array_m, vx_array_kn, scaleX, sfd.scale, sfd.zeroY);
    const dPath = makePath(x_array_m, delta_array_mm, scaleX, defl.scale);

    const panelTitle = (text, y) => (
        <text x={padL} y={y} fontSize="10" fontWeight="600" fill="#374151">{text}</text>
    );

    const zeroLine = (panel, zY) => (
        <line x1={padL} y1={zY} x2={W - padR} y2={zY} stroke="#9ca3af" strokeWidth="1" strokeDasharray="3,3" />
    );

    const supportsInPanel = (panel) =>
        supportXs.map((sx, i) => (
            <g key={`s-${i}`}>
                <polygon
                    points={`${sx - 5},${panel.top + panel.h - 6} ${sx + 5},${panel.top + panel.h - 6} ${sx},${panel.top + panel.h + 2}`}
                    fill="#374151"
                />
                <text x={sx} y={panel.top + panel.h + 14} fontSize="8" textAnchor="middle" fill="#6b7280">
                    {String.fromCharCode(65 + i)}
                </text>
            </g>
        ));

    const supportsInLoading = () =>
        supportXs.map((sx, i) => (
            <g key={`sl-${i}`}>
                <polygon points={`${sx - 5},${beamY} ${sx + 5},${beamY} ${sx},${beamY + 10}`} fill="#374151" />
                <text x={sx} y={beamY + 22} fontSize="8" textAnchor="middle" fill="#374151">
                    {String.fromCharCode(65 + i)}
                </text>
                <text x={sx} y={beamY + 32} fontSize="7" textAnchor="middle" fill="#6b7280">
                    R = {reaction.toFixed(2)} kN
                </text>
            </g>
        ));

    const axisLabel = (text, x, y, anchor = "middle") => (
        <text x={x} y={y} fontSize="8" textAnchor={anchor} fill="#6b7280">{text}</text>
    );

    const minMaxLabels = (arr, scale, panel, unit) => {
        const minVal = Math.min(...arr);
        const maxVal = Math.max(...arr);
        const minIdx = arr.indexOf(minVal);
        const maxIdx = arr.indexOf(maxVal);
        return (
            <g>
                <text x={scaleX(x_array_m[maxIdx])} y={scale(maxVal) - 6} fontSize="8" textAnchor="middle" fill="#dc2626">
                    {maxVal.toFixed(2)} {unit}
                </text>
                <text x={scaleX(x_array_m[minIdx])} y={scale(minVal) + 14} fontSize="8" textAnchor="middle" fill="#2563eb">
                    {minVal.toFixed(2)} {unit}
                </text>
            </g>
        );
    };

    const spanLabels = () => {
        if (!span_lengths_m || span_lengths_m.length === 0) return null;
        const positions = [0];
        let cum = 0;
        for (let i = 0; i < span_lengths_m.length; i++) {
            cum += span_lengths_m[i];
            positions.push(cum);
        }
        return positions.slice(0, -1).map((pos, i) => {
            const x1 = scaleX(pos);
            const x2 = scaleX(positions[i + 1]);
            const mid = (x1 + x2) / 2;
            return (
                <text key={`span-${i}`} x={mid} y={beamY - 42} fontSize="8" textAnchor="middle" fill="#6b7280">
                    L{i + 1} = {span_lengths_m[i].toFixed(2)} m
                </text>
            );
        });
    };

    const udlArrows = () => {
        const n = Math.max(12, span_lengths_m ? span_lengths_m.length * 6 : 12);
        const step = (maxX - minX) / (n - 1);
        return Array.from({ length: n }).map((_, i) => {
            const xm = minX + i * step;
            const ax = scaleX(xm);
            return (
                <line key={`udl-${i}`} x1={ax} y1={beamY - 28} x2={ax} y2={beamY - 8} stroke="#dc2626" strokeWidth="1" markerEnd="url(#arrowdown)" />
            );
        });
    };

    const panelBorder = (panel) => (
        <rect x={padL} y={panel.top} width={plotW} height={panel.h} fill="none" stroke="#e5e7eb" strokeWidth="1" rx="2" />
    );

    return (
        <div className="tw-mt-4">
            <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Structural Diagrams</h4>
            <svg viewBox={`0 0 ${W} ${H}`} className="tw-w-full tw-max-w-[80%] tw-border tw-border-gray-200 tw-rounded-md tw-bg-white">
                <defs>
                    <marker id="arrowdown" markerWidth="6" markerHeight="6" refX="3" refY="5" orient="auto">
                        <polygon points="0 0, 6 0, 3 5" fill="#dc2626" />
                    </marker>
                </defs>

                {/* === LOADING DIAGRAM === */}
                {panelTitle("Loading Diagram", pLoading.top - 4)}
                {panelBorder(pLoading)}
                <line x1={padL} y1={beamY} x2={W - padR} y2={beamY} stroke="#dc2626" strokeWidth="2" />
                {supportsInLoading()}
                {udlArrows()}
                {spanLabels()}
                <text x={W - padR} y={pLoading.top + 12} fontSize="9" textAnchor="end" fill="#dc2626">
                    w = {w.toFixed(3)} kN/m
                </text>

                {/* === BMD === */}
                {panelTitle("Bending Moment Diagram (Mxx)", pBMD.top - 4)}
                {panelBorder(pBMD)}
                {zeroLine(pBMD, bmd.zeroY)}
                <path d={mFill} fill="rgba(220,38,38,0.08)" stroke="none" />
                <path d={mPath} fill="none" stroke="#dc2626" strokeWidth="1.5" />
                {supportsInPanel(pBMD)}
                {minMaxLabels(mxx_array_knm, bmd.scale, pBMD, "kN·m")}
                {axisLabel("kN·m", 24, bmd.zeroY + 3, "end")}

                {/* === SFD === */}
                {panelTitle("Shear Force Diagram (Vxx)", pSFD.top - 4)}
                {panelBorder(pSFD)}
                {zeroLine(pSFD, sfd.zeroY)}
                <path d={vFill} fill="rgba(37,99,235,0.08)" stroke="none" />
                <path d={vPath} fill="none" stroke="#2563eb" strokeWidth="1.5" />
                {supportsInPanel(pSFD)}
                {minMaxLabels(vx_array_kn, sfd.scale, pSFD, "kN")}
                {axisLabel("kN", 24, sfd.zeroY + 3, "end")}

                {/* === DEFLECTION === */}
                {panelTitle("Deflected Shape (δ)", pDefl.top - 4)}
                {panelBorder(pDefl)}
                {zeroLine(pDefl, defl.zeroY)}
                <path d={dPath} fill="none" stroke="#059669" strokeWidth="1.5" />
                {supportsInPanel(pDefl)}
                {axisLabel("mm", 24, defl.zeroY + 3, "end")}
                <text x={scaleX(x_array_m[delta_array_mm.indexOf(Math.max(...delta_array_mm))])} y={defl.scale(Math.max(...delta_array_mm)) - 6} fontSize="8" textAnchor="middle" fill="#059669">
                    {Math.max(...delta_array_mm).toFixed(2)} mm
                </text>

                {/* X-axis labels */}
                {axisLabel(`0 m`, padL, H - 4, "middle")}
                {axisLabel(`${maxX.toFixed(2)} m`, W - padR, H - 4, "middle")}
            </svg>
        </div>
    );
};

const Card = ({ title, icon: Icon, children, className = "" }) => (
    <div className={`tw-bg-white tw-rounded-lg tw-shadow-sm tw-border tw-border-gray-200 tw-overflow-hidden ${className}`}>
        <div className="tw-px-4 tw-py-3 tw-border-b tw-border-gray-100 tw-bg-gray-50 tw-flex tw-items-center tw-gap-2">
            {Icon && <Icon size={18} className="tw-text-gray-500" />}
            <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800">{title}</h3>
        </div>
        <div className="tw-p-4">{children}</div>
    </div>
);

const DataRow = ({ label, value, unit = "", tooltip = "" }) => {
    const display =
        value !== undefined && value !== null
            ? `${typeof value === "number" ? value.toFixed(3) : value}${unit ? ` ${unit}` : ""}`
            : "—";
    return (
        <div className="tw-flex tw-items-center tw-gap-3 tw-py-1.5 tw-border-b tw-border-gray-100 last:tw-border-0">
            <LabelWithTip label={label} text={tooltip} className="tw-text-sm tw-text-gray-500" />
            <span className="tw-text-sm tw-font-semibold tw-text-gray-900 tw-ml-auto">{display}</span>
        </div>
    );
};

const CheckRow = ({ label, pass, value, limit, unit = "", tooltip = "" }) => (
    <div className="tw-flex tw-items-center tw-gap-2 tw-py-1">
        {pass ? (
            <CheckCircle size={14} className="tw-text-green-500 tw-shrink-0" />
        ) : (
            <AlertCircle size={14} className="tw-text-red-500 tw-shrink-0" />
        )}
        <LabelWithTip
            label={label}
            text={tooltip}
            className={`tw-text-sm ${pass ? "tw-text-gray-700" : "tw-text-red-600 tw-font-medium"}`}
        />
        {value !== undefined && limit !== undefined && (
            <span className="tw-text-sm tw-text-gray-500">
                ({typeof value === "number" ? value.toFixed(3) : value} / {typeof limit === "number" ? limit.toFixed(3) : limit} {unit})
            </span>
        )}
    </div>
);

const MemberCard = ({ member, originalMember, allMembers, onManualSelect, manualOverride }) => {
    const [expanded, setExpanded] = useState(false);
    const label = MEMBER_TYPE_LABELS[member.member_type] || member.member_type;

    return (
        <div
            className={`tw-bg-white tw-rounded-lg tw-border tw-overflow-hidden ${
                member.all_pass ? "tw-border-gray-200" : "tw-border-red-300 tw-ring-1 tw-ring-red-100"
            }`}
        >
            <button
                onClick={() => setExpanded(!expanded)}
                className="tw-w-full tw-px-4 tw-py-3 tw-flex tw-items-center tw-justify-between hover:tw-bg-gray-50 tw-transition-colors"
            >
                <div className="tw-flex tw-items-center tw-gap-3">
                    <StatusBadge pass={member.all_pass} />
                    <span className="tw-text-base tw-font-semibold tw-text-gray-800">{label}</span>
                    {manualOverride && (
                        <span className="tw-text-[10px] tw-px-1.5 tw-py-0.5 tw-bg-blue-100 tw-text-blue-700 tw-rounded-full tw-font-medium tw-uppercase tw-tracking-wide">
                            Manual
                        </span>
                    )}
                </div>
                <div className="tw-flex tw-items-center tw-gap-3">
                    <span className="tw-text-sm tw-text-gray-500">
                        {member.section_designation}
                    </span>
                    <span className="tw-text-sm tw-text-gray-400">
                        {member.total_weight_kg?.toFixed(1)} kg
                    </span>
                    {expanded ? <ChevronUp size={16} className="tw-text-gray-400" /> : <ChevronDown size={16} className="tw-text-gray-400" />}
                </div>
            </button>

            {expanded && (
                <div className="tw-px-4 tw-pb-4 tw-border-t tw-border-gray-100 tw-mt-3">
                    <div className="tw-flex tw-gap-4">
                        {/* LEFT SIDE — all content stacked */}
                        <div className="tw-flex-1 tw-min-w-0 tw-space-y-4">
                            {/* Row 1: Design Info | Moment & Stress | Checks */}
                            <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-3 tw-gap-4">
                                <div>
                                    <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Design Info</h4>
                                    <DataRow label="Governing Load Case" value={member.governing_load_case} tooltip={PROPERTY_TOOLTIPS["Governing Load Case"]} />
                                    <DataRow label="Section" value={member.section_designation} tooltip={PROPERTY_TOOLTIPS["Section"]} />
                                    <DataRow label="Px (major)" value={member.px_governing_kn_m} unit="kN/m" tooltip={PROPERTY_TOOLTIPS["Px (major)"]} />
                                    <DataRow label="Py (minor)" value={member.py_governing_kn_m} unit="kN/m" tooltip={PROPERTY_TOOLTIPS["Py (minor)"]} />
                                    <DataRow label="Weight/m" value={member.weight_kg_m} unit="kg/m" tooltip={PROPERTY_TOOLTIPS["Weight/m"]} />
                                    <DataRow label="Total Weight" value={member.total_weight_kg} unit="kg" tooltip={PROPERTY_TOOLTIPS["Total Weight"]} />
                                    <DataRow label="Iterations" value={member.iterations_tried} tooltip={PROPERTY_TOOLTIPS["Iterations"]} />
                                </div>
                                <div>
                                    <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Moment &amp; Stress</h4>
                                    <DataRow label="Mxx (midspan)" value={member.mxx_midspan_knm} unit="kN·m" tooltip={PROPERTY_TOOLTIPS["Mxx (midspan)"]} />
                                    <DataRow label="Mxx (support)" value={member.mxx_support_knm} unit="kN·m" tooltip={PROPERTY_TOOLTIPS["Mxx (support)"]} />
                                    <DataRow label="Mxx (lap)" value={member.mxx_lap_knm} unit="kN·m" tooltip={PROPERTY_TOOLTIPS["Mxx (lap)"]} />
                                    <DataRow label="Myy" value={member.myy_knm} unit="kN·m" tooltip={PROPERTY_TOOLTIPS["Myy"]} />
                                    <DataRow label="σbx" value={member.sigma_bx_mpa} unit="MPa" tooltip={PROPERTY_TOOLTIPS["σbx"]} />
                                    <DataRow label="σby" value={member.sigma_by_mpa} unit="MPa" tooltip={PROPERTY_TOOLTIPS["σby"]} />
                                    <DataRow label="τv" value={member.tau_v_mpa} unit="MPa" tooltip={PROPERTY_TOOLTIPS["τv"]} />
                                </div>
                                <div>
                                    <h4 className="tw-text-sm tw-font-semibold tw-text-gray-700 tw-mb-2">Checks</h4>
                                    <div className="tw-space-y-1">
                                        <CheckRow
                                            label="Bending Stress Unity"
                                            pass={member.stress_passes}
                                            value={member.stress_unity}
                                            limit={1.0}
                                            tooltip={PROPERTY_TOOLTIPS["Bending Stress Unity"]}
                                        />
                                        <CheckRow
                                            label="Shear Stress"
                                            pass={member.shear_passes}
                                            value={member.tau_v_mpa}
                                            limit={member.fv_allowable_mpa}
                                            unit="MPa"
                                            tooltip={PROPERTY_TOOLTIPS["Shear Stress"]}
                                        />
                                        <CheckRow
                                            label="Deflection"
                                            pass={member.deflection_passes}
                                            value={member.delta_actual_mm}
                                            limit={member.delta_allowable_mm}
                                            unit="mm"
                                            tooltip={PROPERTY_TOOLTIPS["Deflection"]}
                                        />
                                        {member.axial_applicable && (
                                            <CheckRow
                                                label="Axial Combined Unity"
                                                pass={member.axial_passes}
                                                value={member.axial_combined_unity}
                                                limit={1.0}
                                                tooltip={PROPERTY_TOOLTIPS["Axial Combined Unity"]}
                                            />
                                        )}
                                        <CheckRow
                                            label="Web Crippling"
                                            pass={member.web_crippling_passes}
                                            value={member.actual_reaction_kn}
                                            limit={member.pmax_kn}
                                            unit="kN"
                                            tooltip={PROPERTY_TOOLTIPS["Web Crippling"]}
                                        />
                                        <CheckRow label="Web Depth" pass={member.web_depth_passes} tooltip={PROPERTY_TOOLTIPS["Web Depth"]} />
                                        <CheckRow label="Web Bending" pass={member.web_bending_passes} tooltip={PROPERTY_TOOLTIPS["Web Bending"]} />
                                        <CheckRow label="Flat Width" pass={member.flat_width_passes} tooltip={PROPERTY_TOOLTIPS["Flat Width"]} />
                                        <CheckRow label="Combined Shear + Bending" pass={member.combined_shear_bending_passes} tooltip={PROPERTY_TOOLTIPS["Combined Shear + Bending"]} />
                                    </div>
                                </div>
                            </div>

                            {/* SVG — full width of left column */}
                            <StructuralDiagrams member={member} />

                            {/* Continuous beam check (additional in-browser analysis) */}
                            <ContinuousBeamAnalysis member={member} />

                            {/* Optimizer Trace */}
                            <OptimizerTrace
                                member={originalMember || member}
                                allMembers={allMembers}
                                onManualSelect={onManualSelect}
                                manualOverride={manualOverride}
                            />

                            {/* Failure Reasons */}
                            {member.failure_reasons && member.failure_reasons.length > 0 && (
                                <div className="tw-p-3 tw-bg-red-50 tw-rounded-md">
                                    <h4 className="tw-text-sm tw-font-semibold tw-text-red-700 tw-mb-1">Failure Reasons</h4>
                                    <ul className="tw-list-disc tw-list-inside tw-text-sm tw-text-red-600">
                                        {member.failure_reasons.map((reason, idx) => (
                                            <li key={idx}>{reason}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>

                        {/* RIGHT SIDE — Inputs panel, full height */}
                        <div className="tw-w-[340px] tw-flex-shrink-0 tw-border tw-border-gray-300 tw-rounded-md tw-bg-white tw-overflow-hidden tw-flex tw-flex-col tw-shadow-sm tw-self-start">
                            <div className="tw-px-3 tw-py-2 tw-bg-gray-100 tw-border-b tw-border-gray-200 tw-flex tw-items-center tw-gap-2">
                                <span className="tw-text-sm tw-font-semibold tw-text-gray-600 tw-uppercase tw-tracking-wide">Inputs Used</span>
                            </div>
                            <div className="tw-flex-1 tw-overflow-y-auto tw-p-3">
                                <InputsSnapshot member={member} compact />
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const PurlinGirtPage = () => {
    const { projectId, designRunId } = useParams();
    const navigate = useNavigate();
    const token = localStorage.getItem("token");

    const [designData, setDesignData] = useState(null);
    const [runHistory, setRunHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [rerunLoading, setRerunLoading] = useState(false);
    const [showOverrides, setShowOverrides] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [isPdfGenerating, setIsPdfGenerating] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [deleteAllLoading, setDeleteAllLoading] = useState(false);
    const [saveOverridesLoading, setSaveOverridesLoading] = useState(false);

    // Manual override state: { memberType: { section_designation, spacing_mm, sag_rods, ... } }
    const [manualOverrides, setManualOverrides] = useState({});

    // Override form state
    const [overrides, setOverrides] = useState({
        purlin_section_designation: "",
        purlin_span_mm: "",
        roof_slope_degrees: "",
        number_of_sag_rods: "",
        purlin_lap_length_mm: "",
        purlin_spacing_mm: "",
    });

    const fetchDesignRun = useCallback(async (id) => {
        try {
            const res = await fetch(`${backendUrl}/boq/purlin-girt-design/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.detail || "Failed to fetch design run.");
            }
            return json.data;
        } catch (err) {
            console.error("Error fetching design run:", err);
            throw err;
        }
    }, [token]);

    const fetchRunHistory = useCallback(async () => {
        try {
            const res = await fetch(`${backendUrl}/boq/purlin-girt-design/project/${projectId}?limit=20`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const json = await res.json();
            if (json.success && json.data) {
                setRunHistory(json.data);
            }
        } catch (err) {
            console.warn("Failed to fetch run history:", err);
        }
    }, [projectId, token]);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                const data = await fetchDesignRun(designRunId);
                setDesignData(data);
                fetchRunHistory();
            } catch (err) {
                setError(err.message);
                toast.error(err.message);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [designRunId, fetchDesignRun, fetchRunHistory, token]);

    const handleRerun = async () => {
        const activeOverrides = Object.fromEntries(
            Object.entries(overrides)
                .filter(([, v]) => v !== "" && v !== null && v !== undefined)
                .map(([k, v]) => {
                    // Numeric fields
                    const numericFields = [
                        "purlin_span_mm",
                        "roof_slope_degrees",
                        "number_of_sag_rods",
                        "purlin_lap_length_mm",
                        "purlin_spacing_mm",
                    ];
                    if (numericFields.includes(k)) {
                        const num = Number(v);
                        return [k, isNaN(num) ? v : num];
                    }
                    return [k, v];
                })
        );

        setRerunLoading(true);
        try {
            const res = await fetch(`${backendUrl}/boq/calculate-purlin-girt-design`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    project_id: projectId,
                    process_id: designData?.process_id,
                    run_id: designData?.boq_run_id,
                    overrides: activeOverrides,
                }),
            });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.detail || "Failed to run purlin & girt design.");
            }
            toast.success("Purlin & Girt design completed!");
            if (json.data?.design_run_id) {
                navigate(`/projects/${projectId}/purlin-girt/${json.data.design_run_id}`);
            }
        } catch (err) {
            console.error("Re-run error:", err);
            toast.error(err.message || "Re-run failed.");
        } finally {
            setRerunLoading(false);
        }
    };

    const handleDeleteRun = async (runId) => {
        setDeleteLoading(true);
        try {
            const res = await fetch(`${backendUrl}/boq/purlin-girt-design/${runId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const json = await res.json().catch(() => ({}));
                throw new Error(json.detail || "Failed to delete design run.");
            }
            toast.success("Design run deleted.");
            if (runId === designRunId) {
                navigate(-1);
            } else {
                fetchRunHistory();
            }
        } catch (err) {
            console.error("Delete error:", err);
            toast.error(err.message || "Delete failed.");
        } finally {
            setDeleteLoading(false);
        }
    };

    const handleDeleteAllRuns = async () => {
        setDeleteAllLoading(true);
        try {
            const res = await fetch(`${backendUrl}/boq/purlin-girt-design/project/${projectId}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const json = await res.json().catch(() => ({}));
                throw new Error(json.detail || "Failed to delete all design runs.");
            }
            toast.success("All design runs deleted.");
            navigate(-1);
        } catch (err) {
            console.error("Delete all error:", err);
            toast.error(err.message || "Delete all failed.");
        } finally {
            setDeleteAllLoading(false);
        }
    };

    const handleSaveOverrides = async () => {
        if (Object.keys(manualOverrides).length === 0) return;
        setSaveOverridesLoading(true);
        try {
            const res = await fetch(`${backendUrl}/boq/purlin-girt-design/${designRunId}/override`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ manual_overrides: manualOverrides }),
            });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.detail || "Failed to save overrides.");
            }
            toast.success("Manual overrides saved successfully.");
            // Refresh data to show persisted overrides
            if (json.data) {
                setDesignData(json.data);
                setManualOverrides({});
            }
        } catch (err) {
            console.error("Save overrides error:", err);
            toast.error(err.message || "Save overrides failed.");
        } finally {
            setSaveOverridesLoading(false);
        }
    };

    const handleOverrideChange = (key, value) => {
        setOverrides((prev) => ({ ...prev, [key]: value }));
    };

    const handleManualSelect = (memberType, option) => {
        setManualOverrides((prev) => {
            const next = { ...prev, [memberType]: option };

            // Auto-update corresponding end bay to best matching option
            const endBayType = getEndBayType(memberType);
            if (endBayType) {
                const endBayMember = designData?.members?.find((m) => m.member_type === endBayType);
                const endBayOptions = endBayMember?.optimized_parameters?.all_passing_options || [];
                const family = parseSectionFamily(option.section_designation);
                const spacing = option.spacing_mm;

                // Find end bay options matching same family + spacing
                const matches = endBayOptions.filter(
                    (opt) => parseSectionFamily(opt.section_designation) === family && opt.spacing_mm === spacing
                );

                if (matches.length > 0) {
                    // Pick the one with stress unity closest to 1.0
                    const best = matches.reduce((a, b) =>
                        Math.abs(a.stress_unity - 1.0) < Math.abs(b.stress_unity - 1.0) ? a : b
                    );
                    next[endBayType] = best;
                }
            }
            return next;
        });
    };

    const getEffectiveMemberData = (member) => {
        const override = manualOverrides[member.member_type];
        if (!override) return member;

        // Merge override values into member data for display
        return {
            ...member,
            section_designation: override.section_designation,
            spacing_mm: override.spacing_mm,
            sag_rods: override.sag_rods,
            stress_unity: override.stress_unity,
            weight_kg_m: override.weight_kg_m,
            total_weight_kg: override.total_weight_kg,
            quantity: override.quantity,
            // Keep other fields (moments, checks, diagram_data) from original
            // since they belong to the specific member's structural response
        };
    };

    // ── PDF Generation ──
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

    const detectFormat = (dataUrl) => {
        if (!dataUrl) return 'PNG';
        if (dataUrl.includes('image/png')) return 'PNG';
        if (dataUrl.includes('image/jpeg') || dataUrl.includes('image/jpg')) return 'JPEG';
        return 'PNG';
    };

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

    const handleDownloadPdf = async () => {
        if (!members.length || isPdfGenerating) return;
        setIsPdfGenerating(true);
        try {
            const pdf = new jsPDF('p', 'mm', 'a4', { compress: true });
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 10;
            const footerHeight = 10;
            const availableWidth = pageWidth - 2 * margin;
            const COVER_SCALE = 2;
            const MEMBER_SCALE = 1.5;
            const JPEG_QUALITY = 0.8;

            const logoData = await fetchLogo();
            const logoFormat = detectFormat(logoData);

            const drawFooter = () => {
                pdf.setFontSize(8);
                pdf.setFont('helvetica', 'normal');
                pdf.text('this is a computer generated sheet, for further inquiries contact info@diyprefab.com \u00A9 DIYPREFAB 2026', pageWidth / 2, pageHeight - 5, { align: 'center' });
            };

            const drawHeaderTitle = () => {
                pdf.setFontSize(14);
                pdf.setFont('helvetica', 'bold');
                pdf.text('Purlin & Girt Design Report', pageWidth / 2, 18, { align: 'center' });
            };

            // ── Cover Page ──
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
            titleEl.textContent = 'Purlin & Girt Design Report';
            headerRow.appendChild(titleEl);
            coverDiv.appendChild(headerRow);

            const infoTable = document.createElement('table');
            infoTable.style.width = '100%';
            infoTable.style.borderCollapse = 'collapse';
            infoTable.style.fontSize = '14px';
            infoTable.style.color = '#374151';
            infoTable.style.marginBottom = '24px';

            const infoRows = [
                ['Project ID', projectId],
                ['Design Run ID', designRunId],
                ['Date', new Date().toLocaleString()],
                ['Total Weight', `${totalWeight.toFixed(1)} kg`],
                ['Overall Status', allPass ? 'ALL PASS' : `${failCount} FAILED`],
                ['Members Designed', members.length],
            ];
            infoRows.forEach(([label, val]) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `<td style="width:40%;padding:8px 12px 8px 0;border-bottom:1px solid #e5e7eb;font-weight:600;color:#111827;">${label}</td><td style="width:60%;padding:8px 0 8px 12px;border-bottom:1px solid #e5e7eb;">${val}</td>`;
                infoTable.appendChild(tr);
            });
            coverDiv.appendChild(infoTable);

            const sectionTitle = document.createElement('h2');
            sectionTitle.style.fontSize = '18px';
            sectionTitle.style.fontWeight = 'bold';
            sectionTitle.style.marginBottom = '16px';
            sectionTitle.style.color = '#111827';
            sectionTitle.textContent = 'Member Summary';
            coverDiv.appendChild(sectionTitle);

            const memberTable = document.createElement('table');
            memberTable.style.width = '100%';
            memberTable.style.borderCollapse = 'collapse';
            memberTable.style.fontSize = '13px';
            memberTable.style.color = '#374151';
            memberTable.innerHTML = `
                <thead>
                    <tr style="background:#f3f4f6;">
                        <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #d1d5db;font-weight:600;">Member</th>
                        <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #d1d5db;font-weight:600;">Section</th>
                        <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #d1d5db;font-weight:600;">Load Case</th>
                        <th style="padding:8px 12px;text-align:center;border-bottom:2px solid #d1d5db;font-weight:600;">Status</th>
                        <th style="padding:8px 12px;text-align:right;border-bottom:2px solid #d1d5db;font-weight:600;">Weight (kg)</th>
                    </tr>
                </thead>
                <tbody>
                    ${members.map((m) => {
                        const label = MEMBER_TYPE_LABELS[m.member_type] || m.member_type;
                        return `<tr>
                            <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;">${label}</td>
                            <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;">${m.section_designation}</td>
                            <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;">${m.governing_load_case}</td>
                            <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;text-align:center;"><span style="color:${m.all_pass ? '#16a34a' : '#dc2626'};font-weight:600;">${m.all_pass ? 'PASS' : 'FAIL'}</span></td>
                            <td style="padding:6px 12px;border-bottom:1px solid #e5e7eb;text-align:right;">${m.total_weight_kg?.toFixed(1)}</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            `;
            coverDiv.appendChild(memberTable);

            const footerEl = document.createElement('div');
            footerEl.style.position = 'absolute';
            footerEl.style.bottom = '20px';
            footerEl.style.left = '40px';
            footerEl.style.right = '40px';
            footerEl.style.fontSize = '10px';
            footerEl.style.color = '#6b7280';
            footerEl.style.textAlign = 'center';
            footerEl.textContent = 'this is a computer generated sheet, for further inquiries contact info@diyprefab.com \u00A9 DIYPREFAB 2026';
            coverDiv.appendChild(footerEl);

            document.body.appendChild(coverDiv);
            await waitForImages(coverDiv);
            const coverCanvas = await html2canvas(coverDiv, { scale: COVER_SCALE, useCORS: true, logging: false });
            const coverImgData = coverCanvas.toDataURL('image/png');
            document.body.removeChild(coverDiv);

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

            // ── Per-Member Pages ──
            for (const member of members) {
                pdf.addPage();
                if (logoData) {
                    pdf.addImage(logoData, logoFormat, margin, 6, 30, 15);
                }
                drawHeaderTitle();

                const label = MEMBER_TYPE_LABELS[member.member_type] || member.member_type;
                const memberDiv = document.createElement('div');
                memberDiv.style.width = '794px';
                memberDiv.style.padding = '30px 40px';
                memberDiv.style.boxSizing = 'border-box';
                memberDiv.style.background = '#ffffff';
                memberDiv.style.fontFamily = 'Arial, Helvetica, sans-serif';
                memberDiv.style.position = 'fixed';
                memberDiv.style.left = '-9999px';
                memberDiv.style.top = '0';
                memberDiv.style.zIndex = '-1';

                memberDiv.innerHTML = `
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;padding-bottom:12px;border-bottom:2px solid #e5e7eb;">
                        <div>
                            <h2 style="font-size:20px;font-weight:bold;color:#111827;margin:0;">${label}</h2>
                            <p style="font-size:13px;color:#6b7280;margin:4px 0 0;">${member.section_designation} | ${member.governing_load_case}</p>
                        </div>
                        <div style="text-align:right;">
                            <span style="display:inline-block;padding:4px 12px;border-radius:9999px;font-size:13px;font-weight:600;${member.all_pass ? 'background:#dcfce7;color:#166534;' : 'background:#fee2e2;color:#991b1b;'}">${member.all_pass ? 'PASS' : 'FAIL'}</span>
                            <p style="font-size:13px;color:#374151;margin:4px 0 0;">${member.total_weight_kg?.toFixed(1)} kg</p>
                        </div>
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;">
                        <div>
                            <h3 style="font-size:14px;font-weight:bold;color:#374151;margin-bottom:10px;">Design Info</h3>
                            <table style="width:100%;border-collapse:collapse;font-size:12px;color:#374151;">
                                ${[
                                    ['Governing Load Case', member.governing_load_case],
                                    ['Section', member.section_designation],
                                    ['Px (major)', member.px_governing_kn_m !== undefined ? `${member.px_governing_kn_m.toFixed(3)} kN/m` : '—'],
                                    ['Py (minor)', member.py_governing_kn_m !== undefined ? `${member.py_governing_kn_m.toFixed(3)} kN/m` : '—'],
                                    ['Weight/m', member.weight_kg_m !== undefined ? `${member.weight_kg_m.toFixed(2)} kg/m` : '—'],
                                    ['Total Weight', member.total_weight_kg !== undefined ? `${member.total_weight_kg.toFixed(1)} kg` : '—'],
                                    ['Iterations', member.iterations_tried !== undefined ? member.iterations_tried : '—'],
                                ].map(([l, v]) => `<tr><td style="padding:4px 0;border-bottom:1px solid #f3f4f6;font-weight:600;">${l}</td><td style="padding:4px 0;border-bottom:1px solid #f3f4f6;text-align:right;">${v}</td></tr>`).join('')}
                            </table>
                        </div>
                        <div>
                            <h3 style="font-size:14px;font-weight:bold;color:#374151;margin-bottom:10px;">Moment & Stress</h3>
                            <table style="width:100%;border-collapse:collapse;font-size:12px;color:#374151;">
                                ${[
                                    ['Mxx (midspan)', member.mxx_midspan_knm !== undefined ? `${member.mxx_midspan_knm.toFixed(2)} kN·m` : '—'],
                                    ['Mxx (support)', member.mxx_support_knm !== undefined ? `${member.mxx_support_knm.toFixed(2)} kN·m` : '—'],
                                    ['Mxx (lap)', member.mxx_lap_knm !== undefined ? `${member.mxx_lap_knm.toFixed(2)} kN·m` : '—'],
                                    ['Myy', member.myy_knm !== undefined ? `${member.myy_knm.toFixed(2)} kN·m` : '—'],
                                    ['σbx', member.sigma_bx_mpa !== undefined ? `${member.sigma_bx_mpa.toFixed(1)} MPa` : '—'],
                                    ['σby', member.sigma_by_mpa !== undefined ? `${member.sigma_by_mpa.toFixed(1)} MPa` : '—'],
                                    ['τv', member.tau_v_mpa !== undefined ? `${member.tau_v_mpa.toFixed(1)} MPa` : '—'],
                                ].map(([l, v]) => `<tr><td style="padding:4px 0;border-bottom:1px solid #f3f4f6;font-weight:600;">${l}</td><td style="padding:4px 0;border-bottom:1px solid #f3f4f6;text-align:right;">${v}</td></tr>`).join('')}
                            </table>
                        </div>
                    </div>
                    <div style="margin-top:20px;">
                        <h3 style="font-size:14px;font-weight:bold;color:#374151;margin-bottom:10px;">Structural Checks</h3>
                        <table style="width:100%;border-collapse:collapse;font-size:12px;color:#374151;">
                            <thead>
                                <tr style="background:#f3f4f6;">
                                    <th style="padding:6px 8px;text-align:left;border-bottom:2px solid #d1d5db;font-weight:600;">Check</th>
                                    <th style="padding:6px 8px;text-align:center;border-bottom:2px solid #d1d5db;font-weight:600;">Status</th>
                                    <th style="padding:6px 8px;text-align:right;border-bottom:2px solid #d1d5db;font-weight:600;">Value</th>
                                    <th style="padding:6px 8px;text-align:right;border-bottom:2px solid #d1d5db;font-weight:600;">Limit</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${[
                                    ['Bending Stress Unity', member.stress_passes, member.stress_unity, 1.0, ''],
                                    ['Shear Stress', member.shear_passes, member.tau_v_mpa, member.fv_allowable_mpa, 'MPa'],
                                    ['Deflection', member.deflection_passes, member.delta_actual_mm, member.delta_allowable_mm, 'mm'],
                                    ...(member.axial_applicable ? [['Axial Combined Unity', member.axial_passes, member.axial_combined_unity, 1.0, '']] : []),
                                    ['Web Crippling', member.web_crippling_passes, member.actual_reaction_kn, member.pmax_kn, 'kN'],
                                    ['Web Depth', member.web_depth_passes, null, null, ''],
                                    ['Web Bending', member.web_bending_passes, null, null, ''],
                                    ['Flat Width', member.flat_width_passes, null, null, ''],
                                    ['Combined Shear + Bending', member.combined_shear_bending_passes, null, null, ''],
                                ].map(([name, pass, val, lim, unit]) => {
                                    const valStr = val !== undefined && val !== null ? (typeof val === 'number' ? val.toFixed(3) : val) : '—';
                                    const limStr = lim !== undefined && lim !== null ? (typeof lim === 'number' ? lim.toFixed(3) : lim) : '—';
                                    return `<tr>
                                        <td style="padding:5px 8px;border-bottom:1px solid #e5e7eb;">${name}</td>
                                        <td style="padding:5px 8px;border-bottom:1px solid #e5e7eb;text-align:center;"><span style="color:${pass ? '#16a34a' : '#dc2626'};font-weight:600;">${pass ? '✓ PASS' : '✗ FAIL'}</span></td>
                                        <td style="padding:5px 8px;border-bottom:1px solid #e5e7eb;text-align:right;">${valStr} ${unit}</td>
                                        <td style="padding:5px 8px;border-bottom:1px solid #e5e7eb;text-align:right;">${limStr} ${unit}</td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                    ${member.failure_reasons && member.failure_reasons.length > 0 ? `
                        <div style="margin-top:16px;padding:12px;background:#fef2f2;border-radius:6px;">
                            <h4 style="font-size:13px;font-weight:bold;color:#991b1b;margin-bottom:6px;">Failure Reasons</h4>
                            <ul style="margin:0;padding-left:18px;font-size:12px;color:#b91c1c;">
                                ${member.failure_reasons.map(r => `<li>${r}</li>`).join('')}
                            </ul>
                        </div>
                    ` : ''}
                `;

                document.body.appendChild(memberDiv);
                const mCanvas = await html2canvas(memberDiv, { scale: MEMBER_SCALE, useCORS: true, logging: false });
                const mImgData = mCanvas.toDataURL('image/jpeg', JPEG_QUALITY);
                document.body.removeChild(memberDiv);

                // Fit to available page space
                const mAspect = mCanvas.width / mCanvas.height;
                const maxHeight = pageHeight - footerHeight - margin - 26;
                let mImgWidth = availableWidth;
                let mImgHeight = (mCanvas.height * mImgWidth) / mCanvas.width;

                if (mImgHeight > maxHeight) {
                    mImgHeight = maxHeight;
                    mImgWidth = mImgHeight * mAspect;
                }
                const mX = margin + (availableWidth - mImgWidth) / 2;
                pdf.addImage(mImgData, 'JPEG', mX, 26, mImgWidth, mImgHeight);
                drawFooter();
            }

            pdf.save(`Purlin_Girt_Design_${designRunId?.slice(0, 8)}.pdf`);
        } catch (err) {
            console.error('PDF generation failed:', err);
            toast.error('Failed to generate PDF');
        } finally {
            setIsPdfGenerating(false);
        }
    };

    if (loading) {
        return (
            <div className="tw-min-h-screen tw-flex tw-items-center tw-justify-center tw-bg-gray-50">
                <div className="tw-flex tw-flex-col tw-items-center tw-gap-3">
                    <Loader2 size={32} className="tw-animate-spin tw-text-blue-600" />
                    <p className="tw-text-sm tw-text-gray-600">Loading design results...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="tw-min-h-screen tw-flex tw-items-center tw-justify-center tw-bg-gray-50 tw-p-4">
                <div className="tw-bg-white tw-rounded-lg tw-shadow-sm tw-border tw-border-red-200 tw-p-6 tw-max-w-md tw-w-full">
                    <div className="tw-flex tw-items-center tw-gap-2 tw-mb-3">
                        <AlertCircle size={20} className="tw-text-red-500" />
                        <h2 className="tw-text-lg tw-font-semibold tw-text-gray-800">Error</h2>
                    </div>
                    <p className="tw-text-sm tw-text-gray-600 tw-mb-4">{error}</p>
                    <button
                        onClick={() => navigate(-1)}
                        className="tw-flex tw-items-center tw-gap-2 tw-text-sm tw-text-blue-600 hover:tw-text-blue-700"
                    >
                        <ChevronLeft size={16} />
                        Go Back
                    </button>
                </div>
            </div>
        );
    }

    const members = designData?.members || [];
    const effectiveMembers = members.map((m) => getEffectiveMemberData(m));
    const totalWeight = effectiveMembers.reduce((sum, m) => sum + (m.total_weight_kg || 0), 0);
    const allPass = designData?.all_members_pass || false;
    const failCount = members.filter((m) => !m.all_pass).length;

    return (
        <div className="tw-min-h-screen tw-bg-gray-50">
            {/* Header */}
            <div className="tw-sticky tw-top-0 tw-z-10 tw-bg-white tw-border-b tw-border-gray-200 tw-px-4 tw-py-3">
                <div className="tw-max-w-[95%] tw-mx-auto tw-flex tw-items-center tw-justify-between">
                    <div className="tw-flex tw-items-center tw-gap-3">
                        <button
                            onClick={() => navigate(-1)}
                            className="tw-p-2 tw-rounded-md hover:tw-bg-gray-100 tw-transition-colors"
                        >
                            <ChevronLeft size={20} className="tw-text-gray-600" />
                        </button>
                        <div>
                            <h1 className="tw-text-xl tw-font-bold tw-text-gray-900">
                                Purlin &amp; Girt Design
                            </h1>
                            <p className="tw-text-xs tw-text-gray-500">
                                Run ID: {designRunId?.slice(0, 12)}...
                            </p>
                        </div>
                    </div>
                    <div className="tw-flex tw-items-center tw-gap-2">
                        <button
                            onClick={() => setShowHistory(!showHistory)}
                            className={`tw-flex tw-items-center tw-gap-1.5 tw-px-3 tw-py-1.5 tw-rounded-md tw-text-xs tw-font-medium tw-transition-colors ${
                                showHistory
                                    ? "tw-bg-gray-800 tw-text-white"
                                    : "tw-bg-gray-100 tw-text-gray-700 hover:tw-bg-gray-200"
                            }`}
                        >
                            <History size={14} />
                            History
                        </button>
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
                        {Object.keys(manualOverrides).length > 0 && (
                            <button
                                onClick={handleSaveOverrides}
                                disabled={saveOverridesLoading}
                                className={`tw-inline-flex tw-items-center tw-gap-1.5 tw-px-3 tw-py-1.5 tw-rounded-md tw-text-xs tw-font-medium tw-transition-colors ${
                                    saveOverridesLoading
                                        ? "tw-bg-green-400 tw-text-white tw-cursor-wait"
                                        : "tw-bg-green-600 hover:tw-bg-green-700 tw-text-white"
                                }`}
                            >
                                {saveOverridesLoading ? (
                                    <>
                                        <Loader2 size={14} className="tw-animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle size={14} />
                                        Save Overrides
                                    </>
                                )}
                            </button>
                        )}
                        <button
                            onClick={handleDownloadPdf}
                            disabled={isPdfGenerating}
                            className={`tw-inline-flex tw-items-center tw-gap-2 tw-px-3 tw-py-1.5 tw-rounded-md tw-text-xs tw-font-medium tw-transition-colors ${
                                isPdfGenerating
                                    ? 'tw-bg-blue-400 tw-text-white tw-cursor-wait'
                                    : 'tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white'
                            }`}
                        >
                            {isPdfGenerating ? (
                                <>
                                    <Loader2 size={14} className="tw-animate-spin" />
                                    Generating...
                                </>
                            ) : (
                                <>
                                    <FileText size={14} />
                                    Download PDF
                                </>
                            )}
                        </button>
                        <button
                            onClick={() => handleDeleteRun(designRunId)}
                            disabled={deleteLoading}
                            className={`tw-inline-flex tw-items-center tw-gap-1.5 tw-px-3 tw-py-1.5 tw-rounded-md tw-text-xs tw-font-medium tw-transition-colors ${
                                deleteLoading
                                    ? 'tw-bg-gray-100 tw-text-gray-400 tw-cursor-not-allowed'
                                    : 'tw-bg-red-50 tw-text-red-700 hover:tw-bg-red-100'
                            }`}
                            title="Delete this design run"
                        >
                            {deleteLoading ? <Loader2 size={14} className="tw-animate-spin" /> : <Trash2 size={14} />}
                        </button>
                    </div>
                </div>
            </div>

            <div className="tw-max-w-[95%] tw-mx-auto tw-p-4 tw-space-y-4">
                {/* Status Banner */}
                <StatusBanner
                    status={designData?.status}
                    allPass={allPass}
                    totalWeight={totalWeight}
                    failCount={failCount}
                />

                {/* Summary Cards */}
                <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-3 tw-gap-4">
                    <Card title="Total Steel Weight" icon={Weight}>
                        <div className="tw-flex tw-items-baseline tw-gap-2">
                            <span className="tw-text-2xl tw-font-bold tw-text-gray-900">
                                {totalWeight.toFixed(1)}
                            </span>
                            <span className="tw-text-sm tw-text-gray-500">kg</span>
                        </div>
                    </Card>
                    <Card
                        title="Overall Status"
                        icon={allPass ? ShieldCheck : ShieldAlert}
                    >
                        <div className="tw-flex tw-items-center tw-gap-2">
                            {allPass ? (
                                <>
                                    <CheckCircle size={20} className="tw-text-green-500" />
                                    <span className="tw-text-lg tw-font-semibold tw-text-green-700">
                                        All Members Pass
                                    </span>
                                </>
                            ) : (
                                <>
                                    <AlertCircle size={20} className="tw-text-red-500" />
                                    <span className="tw-text-lg tw-font-semibold tw-text-red-700">
                                        {failCount} Member{failCount !== 1 ? "s" : ""} Failed
                                    </span>
                                </>
                            )}
                        </div>
                    </Card>
                    <Card title="Member Count" icon={Ruler}>
                        <div className="tw-flex tw-items-baseline tw-gap-2">
                            <span className="tw-text-2xl tw-font-bold tw-text-gray-900">
                                {members.length}
                            </span>
                            <span className="tw-text-sm tw-text-gray-500">designed</span>
                        </div>
                        {designData?.error_message && (
                            <p className="tw-text-xs tw-text-red-600 tw-mt-2">
                                {designData.error_message}
                            </p>
                        )}
                    </Card>
                </div>

                {/* Run History Panel */}
                {showHistory && (
                    <div className="tw-bg-white tw-rounded-lg tw-border tw-border-gray-200 tw-p-4">
                        <div className="tw-flex tw-items-center tw-justify-between tw-mb-3">
                            <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800">Run History</h3>
                            {runHistory.length > 0 && (
                                <button
                                    onClick={handleDeleteAllRuns}
                                    disabled={deleteAllLoading}
                                    className={`tw-inline-flex tw-items-center tw-gap-1.5 tw-px-2.5 tw-py-1 tw-rounded-md tw-text-xs tw-font-medium tw-transition-colors ${
                                        deleteAllLoading
                                            ? 'tw-bg-gray-100 tw-text-gray-400 tw-cursor-not-allowed'
                                            : 'tw-bg-red-50 tw-text-red-700 hover:tw-bg-red-100'
                                    }`}
                                >
                                    {deleteAllLoading ? <Loader2 size={12} className="tw-animate-spin" /> : <Trash2 size={12} />}
                                    Delete All
                                </button>
                            )}
                        </div>
                        {runHistory.length === 0 ? (
                            <p className="tw-text-xs tw-text-gray-500">No previous runs found.</p>
                        ) : (
                            <div className="tw-space-y-2">
                                {runHistory.map((run) => (
                                    <div
                                        key={run.design_run_id}
                                        className={`tw-flex tw-items-center tw-justify-between tw-px-3 tw-py-2 tw-rounded-md tw-transition-colors ${
                                            run.design_run_id === designRunId
                                                ? "tw-bg-blue-50 tw-border tw-border-blue-200"
                                                : "hover:tw-bg-gray-50 tw-border tw-border-transparent"
                                        }`}
                                    >
                                        <button
                                            onClick={() => {
                                                navigate(`/projects/${projectId}/purlin-girt/${run.design_run_id}`);
                                                setShowHistory(false);
                                            }}
                                            className="tw-flex tw-items-center tw-gap-2 tw-flex-1 tw-text-left"
                                        >
                                            {run.all_members_pass ? (
                                                <CheckCircle size={14} className="tw-text-green-500" />
                                            ) : (
                                                <AlertCircle size={14} className="tw-text-red-500" />
                                            )}
                                            <span className="tw-text-xs tw-font-medium tw-text-gray-700">
                                                {new Date(run.created_at).toLocaleString()}
                                            </span>
                                            <span className="tw-text-xs tw-text-gray-500">
                                                {run.total_weight_kg?.toFixed(1)} kg
                                            </span>
                                            <span className="tw-text-xs tw-text-gray-400">
                                                {run.design_run_id?.slice(0, 8)}...
                                            </span>
                                        </button>
                                        <button
                                            onClick={() => handleDeleteRun(run.design_run_id)}
                                            disabled={deleteLoading}
                                            className="tw-p-1 tw-rounded hover:tw-bg-red-100 tw-text-red-500 tw-transition-colors tw-ml-2"
                                            title="Delete run"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Override Form */}
                {showOverrides && (
                    <div className="tw-bg-white tw-rounded-lg tw-border tw-border-gray-200 tw-p-4">
                        <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800 tw-mb-3">
                            Design Overrides
                        </h3>
                        <p className="tw-text-xs tw-text-gray-500 tw-mb-4">
                            Adjust parameters and re-run the design. Leave blank to use QRF defaults.
                        </p>
                        <div className="tw-grid tw-grid-cols-1 sm:tw-grid-cols-2 lg:tw-grid-cols-3 tw-gap-4">
                            {[
                                { key: "purlin_section_designation", label: "Type of Section", type: "text", placeholder: "auto-design" },
                                { key: "purlin_span_mm", label: "Span of the Purlin (mm)", type: "number" },
                                { key: "roof_slope_degrees", label: "Roof Slope (°)", type: "number" },
                                { key: "number_of_sag_rods", label: "No of Sag Rods", type: "number" },
                                { key: "purlin_lap_length_mm", label: "Purlin Lap (mm)", type: "number" },
                                { key: "purlin_spacing_mm", label: "Spacing of Member (mm)", type: "number" },
                            ].map((field) => (
                                <div key={field.key}>
                                    <label className="tw-block tw-text-xs tw-font-medium tw-text-gray-700 tw-mb-1">
                                        {field.label}
                                    </label>
                                    <input
                                        type={field.type}
                                        value={overrides[field.key] || ""}
                                        onChange={(e) => handleOverrideChange(field.key, e.target.value)}
                                        placeholder={field.placeholder || "Default"}
                                        className="tw-w-full tw-px-3 tw-py-2 tw-text-xs tw-rounded-md tw-border tw-border-gray-300 focus:tw-border-blue-500 focus:tw-ring-1 focus:tw-ring-blue-500 tw-outline-none"
                                    />
                                </div>
                            ))}
                        </div>
                        <div className="tw-mt-4 tw-flex tw-justify-end">
                            <button
                                onClick={handleRerun}
                                disabled={rerunLoading}
                                className="tw-inline-flex tw-items-center tw-gap-2 tw-px-4 tw-py-2 tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white tw-text-sm tw-font-medium tw-rounded-md tw-transition-colors disabled:tw-opacity-60"
                            >
                                {rerunLoading ? (
                                    <>
                                        <Loader2 size={14} className="tw-animate-spin" />
                                        Running...
                                    </>
                                ) : (
                                    <>
                                        <Play size={14} />
                                        Re-run with Overrides
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {/* Member Cards */}
                <div className="tw-space-y-3">
                    {members.map((member) => {
                        const effectiveMember = getEffectiveMemberData(member);
                        return (
                            <MemberCard
                                key={member.member_type}
                                member={effectiveMember}
                                originalMember={member}
                                allMembers={members.map((m) => getEffectiveMemberData(m))}
                                onManualSelect={handleManualSelect}
                                manualOverride={manualOverrides[member.member_type] || null}
                            />
                        );
                    })}
                </div>

                {/* Standards & References */}
                <StandardsSection standards={designData?.standards_referenced} />

                {members.length === 0 && !loading && (
                    <div className="tw-text-center tw-py-12">
                        <AlertCircle size={32} className="tw-text-gray-400 tw-mx-auto tw-mb-2" />
                        <p className="tw-text-sm tw-text-gray-500">No member data available.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PurlinGirtPage;
