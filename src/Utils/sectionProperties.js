/**
 * Approximate section properties for common cold-formed Z and C purlins/girts.
 *
 * Values are taken from manufacturer tables (ArcelorMittal Z butted system,
 * generic Indian C-purlin tables) and interpolated for missing thicknesses.
 *
 * This is intentionally an estimation for the in-browser additional check.
 */

const DEFAULT_E_MPA = 200000;

// ArcelorMittal Z butted system values (Ixx ≈ I_y in source table, Iyy ≈ I_z)
const Z_SECTION_TABLE = {
    200: {
        1.5: { Ixx: 3194453, Iyy: 442038 },
        1.6: { Ixx: 3405220, Iyy: 469811 },
        1.8: { Ixx: 3823701, Iyy: 524426 },
        2.0: { Ixx: 4238123, Iyy: 577809 },
        2.5: { Ixx: 5256521, Iyy: 705961 },
        2.75: { Ixx: 5756320, Iyy: 767245 },
    },
    250: {
        1.5: { Ixx: 5909897, Iyy: 675791 },
        1.6: { Ixx: 6302265, Iyy: 718747 },
        1.8: { Ixx: 7082269, Iyy: 803413 },
        2.0: { Ixx: 7855978, Iyy: 886429 },
        2.5: { Ixx: 9762838, Iyy: 1086855 },
        3.0: { Ixx: 11630781, Iyy: 1277311 },
        3.5: { Ixx: 13460110, Iyy: 1458033 },
    },
    300: {
        1.5: { Ixx: 10542575, Iyy: 1346698 },
        1.6: { Ixx: 11246655, Iyy: 1433660 },
        1.8: { Ixx: 12647940, Iyy: 1605599 },
        2.0: { Ixx: 14040076, Iyy: 1774905 },
        2.5: { Ixx: 17480542, Iyy: 2186785 },
        3.0: { Ixx: 20864341, Iyy: 2582641 },
    },
};

// Generic C-purlin table (source: Indian high-tensile C-purlin catalogue).
// Original values were in cm⁴; converted to mm⁴ here.
const C_SECTION_TABLE = {
    140: {
        1.6: { Ixx: 534100, Iyy: 106800 },
    },
    180: {
        1.8: { Ixx: 1316500, Iyy: 132500 },
    },
    200: {
        2.0: { Ixx: 4007200, Iyy: 321300 },
    },
    240: {
        2.5: { Ixx: 8288800, Iyy: 593500 },
    },
    300: {
        3.0: { Ixx: 16702200, Iyy: 728200 },
    },
};

function parseSectionDesignation(designation) {
    if (!designation) return null;
    const match = String(designation).match(/^([A-Za-z]+)(\d+(?:\.\d+)?)X(\d+(?:\.\d+)?)$/);
    if (!match) return null;
    return {
        type: match[1].toUpperCase(),
        depth: Number(match[2]),
        thickness: Number(match[3]),
    };
}

function interpolateInTable(table, depth, thickness) {
    const byThick = table[depth];
    if (!byThick) return null;

    const thicknesses = Object.keys(byThick)
        .map(Number)
        .sort((a, b) => a - b);

    if (byThick[thickness]) return byThick[thickness];

    // Find neighbours
    let lower = null;
    let upper = null;
    for (const t of thicknesses) {
        if (t <= thickness) lower = t;
        if (t >= thickness && upper === null) upper = t;
    }

    if (lower === null) {
        // Extrapolate from first entry
        const t0 = thicknesses[0];
        const f = thickness / t0;
        return scaleProps(byThick[t0], f);
    }
    if (upper === null) {
        // Extrapolate from last
        const t0 = thicknesses[thicknesses.length - 1];
        const f = thickness / t0;
        return scaleProps(byThick[t0], f);
    }
    if (lower === upper) return byThick[lower];

    const alpha = (thickness - lower) / (upper - lower);
    const p0 = byThick[lower];
    const p1 = byThick[upper];
    return {
        Ixx: p0.Ixx + alpha * (p1.Ixx - p0.Ixx),
        Iyy: p0.Iyy + alpha * (p1.Iyy - p0.Iyy),
    };
}

function scaleProps(props, factor) {
    return {
        Ixx: props.Ixx * factor,
        Iyy: props.Iyy * factor,
    };
}

/**
 * Approximate Ixx/Iyy for a Z section by geometric scaling from the nearest
 * depth in the table, keeping the same thickness.
 */
function approximateZ(depth, thickness, table) {
    const depths = Object.keys(table).map(Number).sort((a, b) => a - b);
    const nearest = depths.reduce((best, d) =>
        Math.abs(d - depth) < Math.abs(best - depth) ? d : best
    );
    const base = interpolateInTable(table, nearest, thickness);
    if (!base) return null;

    const scale = depth / nearest;
    // For geometrically similar Z sections Ixx ∝ D³·t and Iyy ∝ D·t³.
    // Here thickness is held constant, so scale Ixx by D³ and Iyy by D.
    return {
        Ixx: base.Ixx * Math.pow(scale, 3),
        Iyy: base.Iyy * scale,
    };
}

function approximateC(depth, thickness) {
    // Use a simple lipped-channel approximation.
    // Dimensions assumed from common manufacturer proportions.
    const D = depth;
    const B = Math.max(45, Math.round(D * 0.3));
    const C = Math.max(15, Math.round(B * 0.35));
    const t = thickness;

    // Centerline dimensions
    const d = D - t;
    const b = B - t / 2;
    const c = C - t / 2;

    const areaWeb = d * t;
    const areaFlange = b * t;
    const areaLip = c * t;
    const totalArea = areaWeb + 2 * areaFlange + 2 * areaLip;

    // Centroid from web centreline (x = 0 is web mid-thickness)
    const sumAx =
        2 * areaFlange * (b / 2) +
        2 * areaLip * (b - c / 2);
    const xCentroid = sumAx / totalArea;

    // Ixx about horizontal NA
    const IxxWeb = (t * Math.pow(d, 3)) / 12;
    const IxxFlange = 2 * ((b * Math.pow(t, 3)) / 12 + areaFlange * Math.pow(d / 2 + t / 2, 2));
    const IxxLip = 2 * ((t * Math.pow(c, 3)) / 12 + areaLip * Math.pow(d / 2 + t / 2, 2));
    const Ixx = IxxWeb + IxxFlange + IxxLip;

    // Iyy about vertical NA through centroid
    const IyyWeb = (d * Math.pow(t, 3)) / 12 + areaWeb * Math.pow(xCentroid, 2);
    const IyyFlange =
        2 * ((t * Math.pow(b, 3)) / 12 + areaFlange * Math.pow(b / 2 - xCentroid, 2));
    const IyyLip =
        2 * ((c * Math.pow(t, 3)) / 12 + areaLip * Math.pow(b - c / 2 - xCentroid, 2));
    const Iyy = IyyWeb + IyyFlange + IyyLip;

    return { Ixx, Iyy };
}

export function getSectionProperties(designation, E_mpa) {
    const E = E_mpa && Number(E_mpa) > 0 ? Number(E_mpa) : DEFAULT_E_MPA;
    const parsed = parseSectionDesignation(designation);

    let Ixx = null;
    let Iyy = null;
    let source = "approximate";

    if (parsed) {
        const { type, depth, thickness } = parsed;
        if (type === "Z") {
            let props = interpolateInTable(Z_SECTION_TABLE, depth, thickness);
            if (props) {
                source = "table";
            } else {
                props = approximateZ(depth, thickness, Z_SECTION_TABLE);
                source = "scaled";
            }
            if (props) {
                Ixx = props.Ixx;
                Iyy = props.Iyy;
            }
        } else if (type === "C") {
            let props = interpolateInTable(C_SECTION_TABLE, depth, thickness);
            if (props) {
                source = "table";
            } else {
                props = approximateC(depth, thickness);
                source = "approximate";
            }
            if (props) {
                Ixx = props.Ixx;
                Iyy = props.Iyy;
            }
        }
    }

    // Fallback: rectangular approximation from designation if nothing else worked
    if (Ixx == null && parsed) {
        const { depth, thickness } = parsed;
        const d = depth - thickness;
        const b = Math.max(50, depth * 0.3);
        Ixx = (b * Math.pow(d, 3)) / 12;
        Iyy = (d * Math.pow(b, 3)) / 12;
        source = "fallback";
    }

    if (Ixx == null) {
        Ixx = 1e6;
        Iyy = 1e5;
        source = "default";
    }

    return {
        designation,
        E_mpa: E,
        Ixx_mm4: Ixx,
        Iyy_mm4: Iyy,
        source,
    };
}
