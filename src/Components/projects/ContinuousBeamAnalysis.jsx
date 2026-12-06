import React, { useMemo, useState } from "react";
import { analyzePurlinMember } from "../../Utils/continuousBeamSolver.js";

const PLOT_WIDTH = 720;
const PLOT_HEIGHT = 180;
const PAD_L = 48;
const PAD_R = 16;
const PAD_T = 24;
const PAD_B = 32;

function SvgPlot({ title, x, y, unit, color = "#2563eb" }) {
    if (!x || x.length < 2) return null;

    const plotW = PLOT_WIDTH - PAD_L - PAD_R;
    const plotH = PLOT_HEIGHT - PAD_T - PAD_B;

    const minX = x[0];
    const maxX = x[x.length - 1];
    const minY = Math.min(...y);
    const maxY = Math.max(...y);
    const range = maxY - minY || 1;

    const sx = (xi) => PAD_L + ((xi - minX) / (maxX - minX)) * plotW;
    const sy = (yi) => PAD_T + ((maxY - yi) / range) * plotH;

    const zeroY = sy(0);
    const showZero = minY < 0 && maxY > 0;

    const path = y
        .map((yi, i) => `${i === 0 ? "M" : "L"} ${sx(x[i]).toFixed(1)} ${sy(yi).toFixed(1)}`)
        .join(" ");

    const maxIdx = y.indexOf(maxY);
    const minIdx = y.indexOf(minY);

    return (
        <div className="tw-bg-white tw-border tw-border-gray-200 tw-rounded-md tw-p-3">
            <div className="tw-flex tw-items-center tw-justify-between tw-mb-2">
                <h6 className="tw-text-xs tw-font-semibold tw-text-gray-700">{title}</h6>
                <span className="tw-text-[10px] tw-text-gray-400">
                    {maxY.toFixed(2)} / {minY.toFixed(2)} {unit}
                </span>
            </div>
            <svg
                viewBox={`0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`}
                className="tw-w-full tw-h-auto"
                style={{ maxWidth: PLOT_WIDTH }}
            >
                {/* Grid */}
                <line
                    x1={PAD_L}
                    y1={PAD_T + plotH}
                    x2={PAD_L + plotW}
                    y2={PAD_T + plotH}
                    stroke="#e5e7eb"
                    strokeWidth={1}
                />
                <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={PAD_T + plotH} stroke="#e5e7eb" strokeWidth={1} />
                {showZero && (
                    <line
                        x1={PAD_L}
                        y1={zeroY}
                        x2={PAD_L + plotW}
                        y2={zeroY}
                        stroke="#9ca3af"
                        strokeWidth={1}
                        strokeDasharray="4 4"
                    />
                )}

                {/* Plot line */}
                <path d={path} fill="none" stroke={color} strokeWidth={2} />

                {/* Min / max markers */}
                <circle cx={sx(x[maxIdx])} cy={sy(maxY)} r={3} fill={color} />
                <text
                    x={sx(x[maxIdx])}
                    y={sy(maxY) - 8}
                    textAnchor="middle"
                    className="tw-text-[9px] tw-fill-gray-600"
                >
                    {maxY.toFixed(2)}
                </text>
                {minIdx !== maxIdx && (
                    <>
                        <circle cx={sx(x[minIdx])} cy={sy(minY)} r={3} fill={color} />
                        <text
                            x={sx(x[minIdx])}
                            y={sy(minY) + 14}
                            textAnchor="middle"
                            className="tw-text-[9px] tw-fill-gray-600"
                        >
                            {minY.toFixed(2)}
                        </text>
                    </>
                )}

                {/* X axis labels */}
                <text x={PAD_L} y={PLOT_HEIGHT - 8} textAnchor="middle" className="tw-text-[9px] tw-fill-gray-500">
                    0
                </text>
                <text
                    x={PAD_L + plotW}
                    y={PLOT_HEIGHT - 8}
                    textAnchor="middle"
                    className="tw-text-[9px] tw-fill-gray-500"
                >
                    {maxX.toFixed(2)} m
                </text>
            </svg>
        </div>
    );
}

const formatNumber = (val, digits = 2) =>
    val === undefined || val === null || isNaN(val) ? "—" : Number(val).toFixed(digits);

export default function ContinuousBeamAnalysis({ member }) {
    const [axis, setAxis] = useState("major");

    const result = useMemo(() => {
        try {
            return analyzePurlinMember(member, axis);
        } catch (err) {
            console.error("Continuous beam analysis error:", err);
            return { error: err.message };
        }
    }, [member, axis]);

    if (result?.error) {
        return (
            <div className="tw-mt-4 tw-p-3 tw-bg-amber-50 tw-border tw-border-amber-200 tw-rounded-md">
                <p className="tw-text-xs tw-text-amber-700">
                    Could not run in-browser beam analysis: {result.error}
                </p>
            </div>
        );
    }

    const { x, M, V, delta, meta } = result;

    const maxM = Math.max(...M.map(Math.abs));
    const maxV = Math.max(...V.map(Math.abs));
    const maxDelta = Math.max(...delta.map(Math.abs));

    const reactionForces = result.reactions
        ?.filter((r) => r.type === "vertical")
        ?.map((r) => -r.value); // convert to upward positive
    const maxReaction = reactionForces?.length ? Math.max(...reactionForces.map(Math.abs)) : null;

    return (
        <div className="tw-mt-6 tw-border tw-border-blue-200 tw-rounded-lg tw-bg-blue-50/30 tw-p-4">
            <div className="tw-flex tw-items-center tw-justify-between tw-mb-3">
                <h4 className="tw-text-sm tw-font-semibold tw-text-blue-800">
                    Additional Continuous Beam Check (in-browser)
                </h4>
                <div className="tw-flex tw-bg-white tw-rounded-md tw-border tw-border-gray-200 tw-overflow-hidden">
                    {[
                        { key: "major", label: "Major axis" },
                        { key: "minor", label: "Minor axis" },
                    ].map((opt) => (
                        <button
                            key={opt.key}
                            onClick={() => setAxis(opt.key)}
                            className={`tw-px-3 tw-py-1 tw-text-xs tw-font-medium ${
                                axis === opt.key
                                    ? "tw-bg-blue-600 tw-text-white"
                                    : "tw-text-gray-600 hover:tw-bg-gray-50"
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Summary cards */}
            <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-3 tw-mb-4">
                <div className="tw-bg-white tw-rounded-md tw-border tw-border-gray-200 tw-p-3">
                    <div className="tw-text-[10px] tw-text-gray-500 tw-uppercase tw-tracking-wide">Max |Moment|</div>
                    <div className="tw-text-base tw-font-bold tw-text-gray-900">{formatNumber(maxM, 2)} kN·m</div>
                </div>
                <div className="tw-bg-white tw-rounded-md tw-border tw-border-gray-200 tw-p-3">
                    <div className="tw-text-[10px] tw-text-gray-500 tw-uppercase tw-tracking-wide">Max |Shear|</div>
                    <div className="tw-text-base tw-font-bold tw-text-gray-900">{formatNumber(maxV, 2)} kN</div>
                </div>
                <div className="tw-bg-white tw-rounded-md tw-border tw-border-gray-200 tw-p-3">
                    <div className="tw-text-[10px] tw-text-gray-500 tw-uppercase tw-tracking-wide">Max |Deflection|</div>
                    <div className="tw-text-base tw-font-bold tw-text-gray-900">{formatNumber(maxDelta, 2)} mm</div>
                </div>
                <div className="tw-bg-white tw-rounded-md tw-border tw-border-gray-200 tw-p-3">
                    <div className="tw-text-[10px] tw-text-gray-500 tw-uppercase tw-tracking-wide">Max |Reaction|</div>
                    <div className="tw-text-base tw-font-bold tw-text-gray-900">
                        {maxReaction != null ? formatNumber(maxReaction, 2) : "—"} kN
                    </div>
                </div>
            </div>

            {/* Plots */}
            <div className="tw-grid tw-grid-cols-1 lg:tw-grid-cols-3 tw-gap-4 tw-mb-4">
                <SvgPlot title="Bending Moment" x={x} y={M} unit="kN·m" color="#16a34a" />
                <SvgPlot title="Shear Force" x={x} y={V} unit="kN" color="#2563eb" />
                <SvgPlot title="Deflection" x={x} y={delta} unit="mm" color="#dc2626" />
            </div>

            {/* Assumptions */}
            <div className="tw-bg-white tw-rounded-md tw-border tw-border-gray-200 tw-p-3">
                <h5 className="tw-text-xs tw-font-semibold tw-text-gray-600 tw-mb-2">Model assumptions</h5>
                <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-2 tw-text-xs tw-text-gray-600">
                    <div>
                        <span className="tw-text-gray-400">Section:</span> {member.section_designation || "—"}
                    </div>
                    <div>
                        <span className="tw-text-gray-400">I ({axis}):</span> {formatNumber(meta.I_mm4, 0)} mm⁴
                    </div>
                    <div>
                        <span className="tw-text-gray-400">E:</span> {formatNumber(meta.E_mpa, 0)} MPa
                    </div>
                    <div>
                        <span className="tw-text-gray-400">EI:</span> {formatNumber(meta.EI_single, 1)} kN·m²
                    </div>
                    <div>
                        <span className="tw-text-gray-400">Span:</span> {formatNumber(meta.span_m, 2)} m
                    </div>
                    <div>
                        <span className="tw-text-gray-400">Spans:</span> {meta.numSpans}
                    </div>
                    <div>
                        <span className="tw-text-gray-400">Lap:</span> {formatNumber(meta.lap_m * 1000, 0)} mm
                    </div>
                    <div>
                        <span className="tw-text-gray-400">Sag rods:</span> {meta.sagRodCount}
                    </div>
                    <div className="tw-col-span-2">
                        <span className="tw-text-gray-400">UDL ({axis}):</span> {formatNumber(meta.w, 3)} kN/m
                    </div>
                </div>
                <p className="tw-text-[10px] tw-text-gray-400 tw-mt-2">
                    This is an independent in-browser check. Sag rods are modelled as lateral supports only in the
                    minor-axis analysis. Section properties are estimates.
                </p>
            </div>
        </div>
    );
}
