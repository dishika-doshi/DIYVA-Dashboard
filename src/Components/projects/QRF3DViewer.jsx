import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { RotateCcw, Tag, Move, ZoomIn, ZoomOut } from "lucide-react";

const MEMBER_COLORS = {
    column: "#222",
    transverse_roof: "#8a3ffc",
    longitudinal_roof: "#0072b2",
    ridge_line: "#d55e00",
    base_tie: "#666",
    mezzanine_slab: "#00a3a3",
    purlin: "#009e73",
    sag_rod: "#ff0000",
    girt: "#f0e442",
};

const MEMBER_LABELS = {
    column: "Wind Column",
    transverse_roof: "Rafter",
    longitudinal_roof: "Purlins",
    ridge_line: "Ridge Line",
    base_tie: "Base Tie",
    mezzanine_slab: "Mezzanine Slab",
    purlin: "Purlin",
    sag_rod: "Sag Rod",
    girt: "Girt",
};

const DEFAULT_SCALE = 11;
const DEFAULT_ROT_X = -0.55;
const DEFAULT_ROT_Y = 0.0;
const DEFAULT_ROT_Z = -0.55;
const MIN_SCALE = 2;
const MAX_SCALE = 80;

export default function QRF3DViewer({
    nodes = [],
    members = [],
    slabs = [],
    width: containerWidth,
    height: containerHeight,
    className = "",
}) {
    const canvasRef = useRef(null);
    const wrapperRef = useRef(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [scale, setScale] = useState(DEFAULT_SCALE);
    const [rotX, setRotX] = useState(DEFAULT_ROT_X);
    const [rotY, setRotY] = useState(DEFAULT_ROT_Y);
    const [rotZ, setRotZ] = useState(DEFAULT_ROT_Z);
    const [showLabels, setShowLabels] = useState(false);
    const draggingRef = useRef(false);
    const lastPosRef = useRef({ x: 0, y: 0 });
    const rafRef = useRef(null);
    const needsDrawRef = useRef(true);

    const bounds = useMemo(() => {
        return nodes.reduce(
            (b, p) => {
                b.minX = Math.min(b.minX, p.x);
                b.maxX = Math.max(b.maxX, p.x);
                b.minY = Math.min(b.minY, p.y);
                b.maxY = Math.max(b.maxY, p.y);
                b.minZ = Math.min(b.minZ, p.z);
                b.maxZ = Math.max(b.maxZ, p.z);
                return b;
            },
            {
                minX: Infinity,
                maxX: -Infinity,
                minY: Infinity,
                maxY: -Infinity,
                minZ: Infinity,
                maxZ: -Infinity,
            }
        );
    }, [nodes]);

    const center = useMemo(() => {
        return {
            x: (bounds.minX + bounds.maxX) / 2,
            y: (bounds.minY + bounds.maxY) / 2,
            z: (bounds.minZ + bounds.maxZ) / 2,
        };
    }, [bounds]);

    useEffect(() => {
        console.log("[QRF3DViewer] container size", size, "nodes:", nodes.length, "members:", members.length);
    }, [size, nodes, members]);

    const visibleLegendEntries = useMemo(() => {
        const memberTypes = new Set(members.map((m) => m.type));
        return Object.entries(MEMBER_COLORS).filter(([type]) => {
            if (type === "mezzanine_slab") return slabs.length > 0;
            return memberTypes.has(type);
        });
    }, [members, slabs]);

    // Auto-fit scale when geometry or container changes.
    useEffect(() => {
        if (size.width === 0 || size.height === 0 || nodes.length === 0) return;
        const dx = bounds.maxX - bounds.minX || 1;
        const dy = bounds.maxY - bounds.minY || 1;
        const dz = bounds.maxZ - bounds.minZ || 1;
        const fitScale = Math.min(size.width / (dx + dz * 0.4), size.height / (dy + dz * 0.2)) * 0.65;
        setScale((prev) => (prev === DEFAULT_SCALE ? Math.max(MIN_SCALE, Math.min(MAX_SCALE, fitScale)) : prev));
    }, [size, nodes, bounds]);

    const rotatePoint = useCallback(
        (p) => {
            let x = p.x - center.x;
            let y = p.y - center.y;
            let z = p.z - center.z;

            const cy = Math.cos(rotY);
            const sy = Math.sin(rotY);
            let x1 = x * cy + z * sy;
            let z1 = -x * sy + z * cy;
            x = x1;
            z = z1;

            const cx = Math.cos(rotX);
            const sx = Math.sin(rotX);
            let y1 = y * cx - z * sx;
            let z2 = y * sx + z * cx;
            y = y1;
            z = z2;

            const cz = Math.cos(rotZ);
            const sz = Math.sin(rotZ);
            let x2 = x * cz - y * sz;
            let y2 = x * sz + y * cz;
            x = x2;
            y = y2;

            return { x, y, z };
        },
        [center, rotX, rotY, rotZ]
    );

    const project = useCallback(
        (p) => {
            const r = rotatePoint(p);
            const perspective = 900 / (900 + r.z * scale);
            return {
                x: size.width / 2 + r.x * scale * perspective,
                y: size.height / 2 - r.y * scale * perspective,
                depth: r.z,
            };
        },
        [rotatePoint, scale, size]
    );

    const drawAxes = useCallback(
        (ctx) => {
            const origin = { x: bounds.minX, y: bounds.minY, z: bounds.minZ };
            const axes = [
                [origin, { x: origin.x + 8, y: origin.y, z: origin.z }, "X"],
                [origin, { x: origin.x, y: origin.y + 4, z: origin.z }, "Y"],
                [origin, { x: origin.x, y: origin.y, z: origin.z + 8 }, "Z"],
            ];
            ctx.lineWidth = 2;
            ctx.fillStyle = "#111";
            ctx.strokeStyle = "#111";
            ctx.font = "12px Arial";
            for (const [a, b, label] of axes) {
                const pa = project(a);
                const pb = project(b);
                ctx.beginPath();
                ctx.moveTo(pa.x, pa.y);
                ctx.lineTo(pb.x, pb.y);
                ctx.stroke();
                ctx.fillText(label, pb.x + 5, pb.y + 5);
            }
        },
        [bounds, project]
    );

    const draw = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas || size.width === 0 || size.height === 0) return;

        const ctx = canvas.getContext("2d");
        const dpr = window.devicePixelRatio || 1;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#f7f7f7";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Draw mezzanine slabs as semi-transparent filled polygons (back-to-front).
        if (slabs.length > 0) {
            const projectedSlabs = slabs
                .map((slab) => {
                    const corners = slab.corners.map((c) => project(c));
                    const depth = corners.reduce((sum, p) => sum + p.depth, 0) / corners.length;
                    return { slab, corners, depth };
                })
                .sort((a, b) => a.depth - b.depth);

            for (const { slab, corners } of projectedSlabs) {
                ctx.beginPath();
                ctx.moveTo(corners[0].x, corners[0].y);
                for (let i = 1; i < corners.length; i++) {
                    ctx.lineTo(corners[i].x, corners[i].y);
                }
                ctx.closePath();
                ctx.fillStyle = `${MEMBER_COLORS.mezzanine_slab}66`;
                ctx.fill();
                ctx.strokeStyle = MEMBER_COLORS.mezzanine_slab;
                ctx.lineWidth = 1;
                ctx.stroke();

                if (showLabels && slab.label) {
                    const cx = corners.reduce((sum, p) => sum + p.x, 0) / corners.length;
                    const cy = corners.reduce((sum, p) => sum + p.y, 0) / corners.length;
                    ctx.fillStyle = "#006666";
                    ctx.font = "10px Arial";
                    ctx.fillText(slab.label, cx + 4, cy - 4);
                }
            }
        }

        // Sort members by average depth so far lines are drawn first.
        const sortedMembers = members
            .map((m) => {
                const ps = project({ x: m.sx, y: m.sy, z: m.sz });
                const pe = project({ x: m.ex, y: m.ey, z: m.ez });
                return { m, ps, pe, depth: (ps.depth + pe.depth) / 2 };
            })
            .sort((a, b) => a.depth - b.depth);

        for (const { m, ps, pe } of sortedMembers) {
            ctx.strokeStyle = MEMBER_COLORS[m.type] || "#333";
            ctx.lineWidth = m.type === "column" ? 2.0 : 1.25;
            ctx.beginPath();
            ctx.moveTo(ps.x, ps.y);
            ctx.lineTo(pe.x, pe.y);
            ctx.stroke();
        }

        // Nodes sorted by depth.
        const projectedNodes = nodes
            .map((n) => ({ n, p: project(n) }))
            .sort((a, b) => a.p.depth - b.p.depth);

        for (const { n, p } of projectedNodes) {
            ctx.fillStyle = n.inferred ? "#d55e00" : "#111";
            ctx.beginPath();
            ctx.arc(p.x, p.y, n.inferred ? 2.6 : 2.0, 0, Math.PI * 2);
            ctx.fill();

            if (showLabels) {
                ctx.fillStyle = "#111";
                ctx.font = "10px Arial";
                ctx.fillText(n.label || n.id, p.x + 4, p.y - 4);
            }
        }

        drawAxes(ctx);

        // Draw Member Types legend directly on canvas so it is included in copied/saved images.
        const legendEntries = visibleLegendEntries;
        const lineW = 20;
        const lineH = 16;
        const pad = 10;
        ctx.font = "12px Arial";
        const maxTextW = Math.max(
            ...legendEntries.map(([type]) => ctx.measureText(MEMBER_LABELS[type] || type.replace(/_/g, " ")).width)
        );
        const boxW = lineW + 8 + maxTextW + pad * 2;
        const boxH = legendEntries.length * lineH + 24 + pad * 2;
        const lx = size.width - boxW - 12;
        const ly = 12;

        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.fillRect(lx, ly, boxW, boxH);
        ctx.strokeStyle = "#d1d5db";
        ctx.lineWidth = 1;
        ctx.strokeRect(lx, ly, boxW, boxH);

        ctx.fillStyle = "#111";
        ctx.font = "bold 12px Arial";
        ctx.fillText("Member Types", lx + pad, ly + pad + 12);

        ctx.font = "12px Arial";
        legendEntries.forEach(([type, color], i) => {
            const ey = ly + pad + 28 + i * lineH;
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(lx + pad, ey);
            ctx.lineTo(lx + pad + lineW, ey);
            ctx.stroke();
            ctx.fillStyle = "#374151";
            ctx.fillText(MEMBER_LABELS[type] || type.replace(/_/g, " "), lx + pad + lineW + 8, ey + 4);
        });

        // Legend footer.
        ctx.fillStyle = "#333";
        ctx.font = "12px Arial";
        ctx.fillText(
            `Nodes: ${nodes.length}   Members: ${members.length}   Orange points are inferred top elevations`,
            12,
            size.height - 14
        );
    }, [members, nodes, slabs, visibleLegendEntries, project, showLabels, size, drawAxes]);

    // Request animation frame loop for rendering.
    useEffect(() => {
        const loop = () => {
            if (needsDrawRef.current) {
                draw();
                needsDrawRef.current = false;
            }
            rafRef.current = requestAnimationFrame(loop);
        };
        rafRef.current = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(rafRef.current);
    }, [draw]);

    // Mark that a redraw is needed whenever state changes.
    useEffect(() => {
        needsDrawRef.current = true;
    }, [draw, nodes, members, slabs, visibleLegendEntries, scale, rotX, rotY, rotZ, showLabels, size]);

    // Resize handling.
    useEffect(() => {
        const wrapper = wrapperRef.current;
        if (!wrapper) return;

        const updateSize = () => {
            const rect = wrapper.getBoundingClientRect();
            const w = Math.floor(rect.width);
            const h = Math.floor(rect.height);
            setSize({ width: w, height: h });
            const canvas = canvasRef.current;
            if (canvas) {
                const dpr = window.devicePixelRatio || 1;
                canvas.width = Math.floor(w * dpr);
                canvas.height = Math.floor(h * dpr);
                canvas.style.width = `${w}px`;
                canvas.style.height = `${h}px`;
            }
            needsDrawRef.current = true;
        };

        updateSize();

        let ro = null;
        if (typeof ResizeObserver !== "undefined") {
            ro = new ResizeObserver(updateSize);
            ro.observe(wrapper);
        } else {
            window.addEventListener("resize", updateSize);
        }

        return () => {
            if (ro) {
                ro.disconnect();
            } else {
                window.removeEventListener("resize", updateSize);
            }
        };
    }, [containerWidth, containerHeight]);

    const handleMouseDown = useCallback((e) => {
        draggingRef.current = true;
        lastPosRef.current = { x: e.clientX, y: e.clientY };
    }, []);

    const handleMouseMove = useCallback(
        (e) => {
            if (!draggingRef.current) return;
            const dx = e.clientX - lastPosRef.current.x;
            const dy = e.clientY - lastPosRef.current.y;
            setRotZ((prev) => prev + dx * 0.006);
            setRotX((prev) => prev + dy * 0.006);
            lastPosRef.current = { x: e.clientX, y: e.clientY };
        },
        []
    );

    const handleMouseUp = useCallback(() => {
        draggingRef.current = false;
    }, []);

    const handleWheel = useCallback(
        (e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            setScale((prev) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev * delta)));
        },
        []
    );

    const applyView = useCallback((preset) => {
        setScale(DEFAULT_SCALE);
        setRotX(preset.rotX);
        setRotY(preset.rotY);
        setRotZ(preset.rotZ);
    }, []);

    const resetView = useCallback(() => {
        applyView({ rotX: DEFAULT_ROT_X, rotY: DEFAULT_ROT_Y, rotZ: DEFAULT_ROT_Z });
    }, [applyView]);

    const toggleLabels = useCallback(() => {
        setShowLabels((prev) => !prev);
    }, []);

    const zoomIn = useCallback(() => {
        setScale((prev) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev * 1.2)));
    }, []);

    const zoomOut = useCallback(() => {
        setScale((prev) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev * 0.8)));
    }, []);

    if (nodes.length === 0 || members.length === 0) {
        return (
            <div className={`tw-flex tw-items-center tw-justify-center tw-bg-gray-50 tw-text-gray-500 ${className}`}>
                No geometry data available to display.
            </div>
        );
    }

    return (
        <div ref={wrapperRef} className={`tw-relative tw-w-full tw-h-full tw-overflow-hidden ${className}`}>
            {/* Toolbar */}
            <div className="tw-absolute tw-top-3 tw-left-3 tw-z-10 tw-bg-white/90 tw-backdrop-blur-sm tw-border tw-border-gray-200 tw-rounded-lg tw-p-3 tw-shadow-md tw-text-xs tw-text-gray-700 tw-leading-relaxed tw-max-w-xs">
                <div className="tw-font-semibold tw-text-sm tw-mb-1">3D Frame Geometry</div>
                <div className="tw-text-gray-500 tw-mb-2">
                    Nodes: {nodes.length} · Members: {members.length}
                </div>
                <div className="tw-flex tw-flex-wrap tw-gap-2">
                    <button
                        type="button"
                        onClick={resetView}
                        className="tw-flex tw-items-center tw-gap-1 tw-px-2 tw-py-1 tw-bg-gray-100 hover:tw-bg-gray-200 tw-rounded tw-transition"
                        title="Reset view"
                    >
                        <RotateCcw size={12} />
                        Reset
                    </button>
                    <button
                        type="button"
                        onClick={toggleLabels}
                        className={`tw-flex tw-items-center tw-gap-1 tw-px-2 tw-py-1 tw-rounded tw-transition ${
                            showLabels ? "tw-bg-blue-100 tw-text-blue-700" : "tw-bg-gray-100 hover:tw-bg-gray-200"
                        }`}
                        title="Toggle labels"
                    >
                        <Tag size={12} />
                        Labels
                    </button>
                    <button
                        type="button"
                        onClick={zoomOut}
                        className="tw-flex tw-items-center tw-gap-1 tw-px-2 tw-py-1 tw-bg-gray-100 hover:tw-bg-gray-200 tw-rounded tw-transition"
                        title="Zoom out"
                    >
                        <ZoomOut size={12} />
                    </button>
                    <button
                        type="button"
                        onClick={zoomIn}
                        className="tw-flex tw-items-center tw-gap-1 tw-px-2 tw-py-1 tw-bg-gray-100 hover:tw-bg-gray-200 tw-rounded tw-transition"
                        title="Zoom in"
                    >
                        <ZoomIn size={12} />
                    </button>
                </div>
                <div className="tw-mt-2 tw-flex tw-flex-wrap tw-gap-1">
                    {[
                        { label: "Roof", rx: -Math.PI / 2, ry: 0, rz: 0 },
                        { label: "Front", rx: 0, ry: 0, rz: 0 },
                        { label: "Back", rx: 0, ry: Math.PI, rz: 0 },
                        { label: "Left", rx: 0, ry: Math.PI / 2, rz: 0 },
                        { label: "Right", rx: 0, ry: -Math.PI / 2, rz: 0 },
                    ].map((v) => (
                        <button
                            key={v.label}
                            type="button"
                            onClick={() => applyView({ rotX: v.rx, rotY: v.ry, rotZ: v.rz })}
                            className="tw-px-2 tw-py-1 tw-bg-gray-100 hover:tw-bg-gray-200 tw-rounded tw-transition tw-text-[10px]"
                        >
                            {v.label}
                        </button>
                    ))}
                </div>
                <div className="tw-mt-2 tw-flex tw-items-center tw-gap-1 tw-text-gray-400">
                    <Move size={12} />
                    <span>Drag to rotate · Wheel to zoom</span>
                </div>
            </div>

            {/* Legend */}
            <div className="tw-absolute tw-top-3 tw-right-3 tw-z-10 tw-bg-white/90 tw-backdrop-blur-sm tw-border tw-border-gray-200 tw-rounded-lg tw-p-3 tw-shadow-md tw-text-xs">
                <div className="tw-font-semibold tw-text-sm tw-mb-2">Member Types</div>
                <div className="tw-space-y-1">
                    {visibleLegendEntries.map(([type, color]) => (
                        <div key={type} className="tw-flex tw-items-center tw-gap-2">
                            <span
                                className="tw-inline-block tw-w-4 tw-h-0.5"
                                style={{ backgroundColor: color }}
                            />
                            <span className="tw-text-gray-600">{MEMBER_LABELS[type] || type.replace(/_/g, " ")}</span>
                        </div>
                    ))}
                </div>
            </div>

            <canvas
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onWheel={handleWheel}
                className="tw-block tw-w-full tw-h-full tw-cursor-move"
                style={{ width: size.width, height: size.height }}
            />
        </div>
    );
}
