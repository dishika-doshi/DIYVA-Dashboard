import { getSectionProperties } from "./sectionProperties.js";

/**
 * Lightweight in-browser continuous beam solver (PyCBA-style).
 *
 * Implements the matrix-stiffness method for Euler-Bernoulli beam elements.
 * Supports:
 *   - Multiple spans with constant or variable EI
 *   - Pinned / fixed supports
 *   - Vertical / rotational springs
 *   - UDL loads
 *
 * All units are kept consistent inside the solver:
 *   length = m, force = kN, moment = kN·m, EI = kN·m².
 */

// ---------------------------------------------------------------------------
// Linear algebra
// ---------------------------------------------------------------------------

function solveLinearSystem(A, b) {
    const n = b.length;
    // Deep copy
    const M = A.map((row, i) => [...row, b[i]]);

    for (let i = 0; i < n; i++) {
        // Partial pivoting
        let maxRow = i;
        let maxVal = Math.abs(M[i][i]);
        for (let r = i + 1; r < n; r++) {
            const v = Math.abs(M[r][i]);
            if (v > maxVal) {
                maxVal = v;
                maxRow = r;
            }
        }
        if (maxVal < 1e-12) {
            throw new Error("Singular stiffness matrix");
        }
        if (maxRow !== i) {
            [M[i], M[maxRow]] = [M[maxRow], M[i]];
        }

        // Eliminate below
        for (let r = i + 1; r < n; r++) {
            const factor = M[r][i] / M[i][i];
            for (let c = i; c <= n; c++) {
                M[r][c] -= factor * M[i][c];
            }
        }
    }

    // Back substitution
    const x = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
        let sum = M[i][n];
        for (let c = i + 1; c < n; c++) {
            sum -= M[i][c] * x[c];
        }
        x[i] = sum / M[i][i];
    }
    return x;
}

// ---------------------------------------------------------------------------
// Beam element
// ---------------------------------------------------------------------------

function beamElementStiffness(EI, L) {
    const k = [
        [12, 6 * L, -12, 6 * L],
        [6 * L, 4 * L * L, -6 * L, 2 * L * L],
        [-12, -6 * L, 12, -6 * L],
        [6 * L, 2 * L * L, -6 * L, 4 * L * L],
    ];
    const factor = EI / (L * L * L);
    return k.map((row) => row.map((v) => v * factor));
}

/**
 * Fixed-end forces for a uniformly distributed load.
 * Load w is positive DOWNWARD.
 * Returns [V_i, M_i, V_j, M_j] with V positive UPWARD and M positive CCW.
 */
function beamFixedEndForcesUDL(w, L) {
    return [(w * L) / 2, (w * L * L) / 12, (w * L) / 2, -(w * L * L) / 12];
}

function evaluateBeamElement(s, L, d_e, EI, w) {
    const xi = s / L;

    // Cubic shape functions (v positive upward)
    const N1 = 1 - 3 * xi * xi + 2 * xi * xi * xi;
    const N2 = L * (xi - 2 * xi * xi + xi * xi * xi);
    const N3 = 3 * xi * xi - 2 * xi * xi * xi;
    const N4 = L * (-xi * xi + xi * xi * xi);

    const v_shape = N1 * d_e[0] + N2 * d_e[1] + N3 * d_e[2] + N4 * d_e[3];

    // First derivative (rotation)
    const dN1 = (-6 * xi + 6 * xi * xi) / L;
    const dN2 = 1 - 4 * xi + 3 * xi * xi;
    const dN3 = (6 * xi - 6 * xi * xi) / L;
    const dN4 = -2 * xi + 3 * xi * xi;
    const theta = dN1 * d_e[0] + dN2 * d_e[1] + dN3 * d_e[2] + dN4 * d_e[3];

    // Second derivative (curvature)
    const B1 = (-6 + 12 * xi) / (L * L);
    const B2 = (-4 + 6 * xi) / L;
    const B3 = (6 - 12 * xi) / (L * L);
    const B4 = (-2 + 6 * xi) / L;
    const vpp_shape = B1 * d_e[0] + B2 * d_e[1] + B3 * d_e[2] + B4 * d_e[3];

    // Third derivative (shear contribution)
    const C1 = 12 / (L * L * L);
    const C2 = 6 / (L * L);
    const C3 = -12 / (L * L * L);
    const C4 = 6 / (L * L);
    const vppp_shape = C1 * d_e[0] + C2 * d_e[1] + C3 * d_e[2] + C4 * d_e[3];

    // Particular solution for UDL (w positive downward)
    const vp = EI !== 0 ? -(w * s * s * (L - s) * (L - s)) / (24 * EI) : 0;
    const vpp_p = EI !== 0 ? -(w * (L * L - 6 * L * s + 6 * s * s)) / (12 * EI) : 0;
    const vppp_p = EI !== 0 ? (w * (L - 2 * s)) / (2 * EI) : 0;

    const v = v_shape + vp;
    const M = EI * (vpp_shape + vpp_p); // sagging positive
    const V = EI * (vppp_shape + vppp_p); // positive upward shear

    return { v, theta, M, V };
}

// ---------------------------------------------------------------------------
// Public solver
// ---------------------------------------------------------------------------

/**
 * Solve a beam model.
 *
 * Model shape:
 * {
 *   nodes: [{ x }],
 *   elements: [{ nodeI, nodeJ, EI, L }],
 *   supports: [{ node, type: 'pin'|'fixed'|'springY'|'springRot', stiffness? }],
 *   loads: [{ element, type: 'udl', value }]
 * }
 *
 * Returns:
 * {
 *   x: number[],
 *   M: number[],
 *   V: number[],
 *   delta: number[], // mm
 *   reactions: [{ node, type, value, dof }],
 *   displacements: number[]
 * }
 */
export function solveBeamModel(model) {
    const { nodes, elements, supports, loads } = model;
    const nNodes = nodes.length;
    const nDof = nNodes * 2;

    const K = Array.from({ length: nDof }, () => Array(nDof).fill(0));
    const F = Array(nDof).fill(0);

    // Assemble global stiffness and equivalent nodal loads
    elements.forEach((el, elIdx) => {
        const i = el.nodeI;
        const j = el.nodeJ;
        const L = el.L ?? nodes[j].x - nodes[i].x;
        const k = beamElementStiffness(el.EI, L);
        const dofs = [2 * i, 2 * i + 1, 2 * j, 2 * j + 1];

        for (let a = 0; a < 4; a++) {
            for (let b = 0; b < 4; b++) {
                K[dofs[a]][dofs[b]] += k[a][b];
            }
        }

        const load = loads.find((l) => l.element === elIdx);
        if (load && load.type === "udl") {
            const f = beamFixedEndForcesUDL(load.value, L);
            for (let a = 0; a < 4; a++) {
                F[dofs[a]] -= f[a]; // equivalent nodal load = -fixed-end
            }
        }
    });

    // Apply spring supports directly to diagonal
    if (supports) {
        supports.forEach((s) => {
            if (s.type === "springY") {
                K[2 * s.node][2 * s.node] += s.stiffness ?? 0;
            } else if (s.type === "springRot") {
                K[2 * s.node + 1][2 * s.node + 1] += s.stiffness ?? 0;
            }
        });
    }

    // Build constraint map
    const constrained = Array(nDof).fill(false);
    if (supports) {
        supports.forEach((s) => {
            const vDof = 2 * s.node;
            const rDof = 2 * s.node + 1;
            if (s.type === "fixed") {
                constrained[vDof] = true;
                constrained[rDof] = true;
            } else if (s.type === "pin" || s.type === "roller") {
                constrained[vDof] = true;
            }
        });
    }

    const freeMap = Array(nDof).fill(-1);
    let nFree = 0;
    for (let d = 0; d < nDof; d++) {
        if (!constrained[d]) {
            freeMap[d] = nFree++;
        }
    }

    if (nFree === 0) {
        throw new Error("Beam has no free degrees of freedom");
    }

    // Extract free-free system
    const Kf = Array.from({ length: nFree }, () => Array(nFree).fill(0));
    const Ff = Array(nFree).fill(0);
    for (let i = 0; i < nDof; i++) {
        if (freeMap[i] < 0) continue;
        Ff[freeMap[i]] = F[i];
        for (let j = 0; j < nDof; j++) {
            if (freeMap[j] >= 0) {
                Kf[freeMap[i]][freeMap[j]] = K[i][j];
            }
        }
    }

    const df = solveLinearSystem(Kf, Ff);
    const d = Array(nDof).fill(0);
    for (let i = 0; i < nDof; i++) {
        if (freeMap[i] >= 0) {
            d[i] = df[freeMap[i]];
        }
    }

    // Reactions at constrained DOFs (positive downward in nodal convention)
    const reactions = [];
    for (let i = 0; i < nDof; i++) {
        if (!constrained[i]) continue;
        let sum = 0;
        for (let j = 0; j < nDof; j++) {
            sum += K[i][j] * d[j];
        }
        const value = sum - F[i];
        reactions.push({
            node: Math.floor(i / 2),
            dof: i,
            type: i % 2 === 0 ? "vertical" : "moment",
            value, // nodal sign: positive downward / CCW
        });
    }

    // Sample internal forces along each element
    const xArr = [];
    const MArr = [];
    const VArr = [];
    const deltaArr = [];

    elements.forEach((el, elIdx) => {
        const i = el.nodeI;
        const j = el.nodeJ;
        const L = el.L ?? nodes[j].x - nodes[i].x;
        const d_e = [d[2 * i], d[2 * i + 1], d[2 * j], d[2 * j + 1]];
        const load = loads.find((l) => l.element === elIdx);
        const w = load && load.type === "udl" ? load.value : 0;

        const samples = Math.max(4, Math.ceil(L * 20));
        for (let k = 0; k <= samples; k++) {
            const s = (k / samples) * L;
            const x = nodes[i].x + s;
            const res = evaluateBeamElement(s, L, d_e, el.EI, w);
            xArr.push(x);
            MArr.push(res.M);
            VArr.push(res.V);
            deltaArr.push(res.v * 1000); // m -> mm
        }
    });

    // Deduplicate by rounding x
    const seen = new Map();
    for (let i = 0; i < xArr.length; i++) {
        const key = Math.round(xArr[i] * 1e6) / 1e6;
        seen.set(key, i);
    }
    const keys = Array.from(seen.keys()).sort((a, b) => a - b);

    return {
        x: keys.map((k) => k),
        M: keys.map((k) => MArr[seen.get(k)]),
        V: keys.map((k) => VArr[seen.get(k)]),
        delta: keys.map((k) => deltaArr[seen.get(k)]),
        reactions,
        displacements: d,
    };
}

// ---------------------------------------------------------------------------
// Purlin / girt model builder
// ---------------------------------------------------------------------------

/**
 * Build a continuous-beam model from a purlin/girt member object.
 *
 * axis: 'major' (vertical/gravity-wind plane) or 'minor' (lateral plane).
 */
export function buildPurlinBeamModel(member, axis = "major") {
    const snap = member.inputs_snapshot || {};
    const span_m = member.span_m ?? snap.span_m ?? 0;
    if (!span_m) {
        throw new Error("Member span is required");
    }

    const lap_mm = member.lap_length_mm ?? snap.lap_length_mm ?? 0;
    const lap_m = Math.min((lap_mm || 0) / 1000, span_m * 0.6);

    const structuralModel = snap.structural_model || "continuous";
    const numSpans = structuralModel === "simple" ? 1 : (snap.number_of_spans ?? 5);

    const sagRodCount = member.number_of_sag_rods ?? snap.number_of_sag_rods ?? 0;
    const spacing_mm = member.spacing_mm ?? snap.spacing_mm ?? 0;

    const sec = getSectionProperties(member.section_designation, snap.e_mpa);
    const I_mm4 = axis === "major" ? sec.Ixx_mm4 : sec.Iyy_mm4;
    const E_mpa = sec.E_mpa;
    const EI_single = E_mpa * I_mm4 * 1e-9; // kN·m²
    const EI_lap = EI_single * 2; // rough lap stiffening

    // Line load (kN/m), positive downward
    let w = null;
    if (axis === "major") {
        w = member.px_governing_kn_m ?? snap.px_governing_kn_m ?? null;
        if (w == null) {
            const p =
                (snap.dead_load_kn_m2 || 0) +
                (snap.live_load_kn_m2 || 0) +
                Math.abs(snap.wind_pressure_kn_m2 || 0);
            w = p * (spacing_mm / 1000);
        }
    } else {
        w = member.py_governing_kn_m ?? snap.py_governing_kn_m ?? null;
        if (w == null) {
            const p = Math.abs(snap.wind_pressure_kn_m2 || 0);
            w = p * (spacing_mm / 1000);
        }
    }
    w = w ?? 0;

    const nodes = [];
    const elements = [];
    const supports = [];

    const addNode = (x) => {
        const idx = nodes.findIndex((n) => Math.abs(n.x - x) < 1e-6);
        if (idx >= 0) return idx;
        nodes.push({ x });
        return nodes.length - 1;
    };

    for (let sp = 0; sp < numSpans; sp++) {
        const startX = sp * span_m;
        const endX = startX + span_m;

        const startNode = addNode(startX);
        const endNode = addNode(endX);

        supports.push({ node: startNode, type: "pin" });
        if (sp === numSpans - 1) {
            supports.push({ node: endNode, type: "pin" });
        }

        const splitXs = [];

        if (axis === "major" && lap_m > 0) {
            splitXs.push(startX + lap_m / 2, endX - lap_m / 2);
        }

        if (axis === "minor" && sagRodCount > 0) {
            for (let k = 1; k <= sagRodCount; k++) {
                const x = startX + (k * span_m) / (sagRodCount + 1);
                splitXs.push(x);
            }
        }

        const uniqueSplits = splitXs
            .filter((x) => x > startX + 1e-6 && x < endX - 1e-6)
            .sort((a, b) => a - b)
            .filter((x, idx, arr) => idx === 0 || Math.abs(x - arr[idx - 1]) > 1e-6);

        let prevX = startX;
        let prevNode = startNode;

        for (const x of uniqueSplits) {
            const idx = addNode(x);
            if (axis === "minor") {
                supports.push({ node: idx, type: "pin" });
            }
            const mid = (prevX + x) / 2;
            const inLap = axis === "major" && lap_m > 0 && (mid <= startX + lap_m / 2 || mid >= endX - lap_m / 2);
            elements.push({
                nodeI: prevNode,
                nodeJ: idx,
                EI: inLap ? EI_lap : EI_single,
                L: x - prevX,
            });
            prevX = x;
            prevNode = idx;
        }

        const mid = (prevX + endX) / 2;
        const inLap = axis === "major" && lap_m > 0 && (mid <= startX + lap_m / 2 || mid >= endX - lap_m / 2);
        elements.push({
            nodeI: prevNode,
            nodeJ: endNode,
            EI: inLap ? EI_lap : EI_single,
            L: endX - prevX,
        });
    }

    const loads = elements.map((_, idx) => ({ element: idx, type: "udl", value: w }));

    return {
        nodes,
        elements,
        supports,
        loads,
        meta: {
            axis,
            span_m,
            numSpans,
            lap_m,
            sagRodCount,
            spacing_mm,
            E_mpa,
            I_mm4,
            EI_single,
            w,
        },
    };
}

export function analyzePurlinMember(member, axis = "major") {
    const model = buildPurlinBeamModel(member, axis);
    const result = solveBeamModel(model);
    return { ...result, meta: model.meta };
}
