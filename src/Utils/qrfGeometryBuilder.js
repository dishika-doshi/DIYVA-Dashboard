/**
 * QRF Geometry Builder
 *
 * Converts approved QRF JSON into nodes/members arrays compatible with the
 * canvas-based 3D frame viewer (QRF3DViewer).
 *
 * Output schema:
 *   node  = { id: string, x: number, y: number, z: number, inferred?: boolean }
 *   member = { start: string, end: string, type: string,
 *              sx, sy, sz, ex, ey, ez }
 */

const DEFAULT_BASE_HEIGHT = 0.15;

const COLUMN_LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function getColumnLabel(index) {
    // Supports up to 26*27 labels (A-Z, AA-AZ, BA-BZ, ...)
    if (index < 26) return COLUMN_LABELS[index];
    const first = COLUMN_LABELS[Math.floor(index / 26) - 1];
    const second = COLUMN_LABELS[index % 26];
    return `${first}${second}`;
}

function parseNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    const cleaned = String(value).replace(/[^0-9.-]/g, "");
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : null;
}

function normalizeText(value) {
    if (value === null || value === undefined) return "";
    return String(value).toLowerCase().trim();
}

function findField(obj, possibleKeys) {
    if (!obj || typeof obj !== "object") return null;
    for (const key of possibleKeys) {
        const normalizedKey = normalizeText(key);
        for (const [k, v] of Object.entries(obj)) {
            if (normalizeText(k) === normalizedKey) {
                const n = parseNumber(v);
                if (n !== null) return n;
            }
        }
    }
    return null;
}

function findFieldInRows(rows, descPatterns) {
    if (!Array.isArray(rows)) return null;
    for (const row of rows) {
        const desc = normalizeText(row?.desc ?? row?.description ?? row?.field ?? row?.parameter ?? "");
        if (descPatterns.some((p) => desc.includes(p))) {
            const n = parseNumber(row?.details ?? row?.value ?? row?.data);
            if (n !== null) return n;
        }
    }
    return null;
}

/**
 * Parse a roof slope value. Supports plain numbers (degrees) and ratio strings like "1:10".
 */
function parseRoofSlope(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    const str = String(value).trim();
    const ratioMatch = str.match(/^(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)$/);
    if (ratioMatch) {
        const rise = parseFloat(ratioMatch[1]);
        const run = parseFloat(ratioMatch[2]);
        if (run > 0) {
            const degrees = Math.atan(rise / run) * (180 / Math.PI);
            return Number.isFinite(degrees) ? degrees : null;
        }
        return null;
    }
    return parseNumber(str);
}

/**
 * Parse a grid-distance string like "A-B@6150mm + B-C@6150mm ..." or
 * "1-2@6350mm + 2-3@6350mm ..." into an array of cumulative positions.
 * Returns null if the string does not contain any parseable segment.
 */
function parseGridDistanceString(value) {
    if (value === null || value === undefined || value === "") return null;
    const str = String(value).trim();

    // Matches segments such as A-B@6150mm, B-C@6.15m, 1-2@6350mm.
    const regex = /(?:[A-Z]+\s*[-–—]\s*[A-Z]+|\d+\s*[-–—]\s*\d+)\s*@\s*(\d+(?:\.\d+)?)\s*(mm|m|cm)?/gi;
    const distances = [];
    let match;
    while ((match = regex.exec(str)) !== null) {
        let n = parseFloat(match[1]);
        if (!Number.isFinite(n)) continue;
        const unit = (match[2] || "").toLowerCase();
        if (unit === "mm") n /= 1000;
        else if (unit === "cm") n /= 100;
        distances.push(n);
    }

    if (distances.length === 0) return null;

    const positions = [0];
    for (const d of distances) {
        positions.push(positions[positions.length - 1] + d);
    }
    return positions;
}

function uniformGridPositions(totalLength, spacing) {
    if (!spacing) return [0, totalLength];
    const count = Math.floor(totalLength / spacing) + 1;
    const positions = [];
    for (let i = 0; i < count; i++) {
        positions.push(Math.min(i * spacing, totalLength));
    }
    if (positions[positions.length - 1] < totalLength - 0.001) {
        positions.push(totalLength);
    }
    return positions;
}

/**
 * Parse bay spacing from strings like "A-B@6150mm + B-C@6150mm ...".
 */
function parseBaySpacing(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    const str = String(value).trim();

    // Prefer dimensions after @ (e.g. "A-B@6150mm") to skip leading grid numbers.
    const atMatch = str.match(/@\s*(\d+(?:\.\d+)?)\s*(mm|m|cm)?/i);
    if (atMatch) {
        let n = parseFloat(atMatch[1]);
        const unit = (atMatch[2] || "").toLowerCase();
        if (unit === "mm") n /= 1000;
        else if (unit === "cm") n /= 100;
        return Number.isFinite(n) ? n : null;
    }

    // Fallback: any dimension that has an explicit unit.
    const dimMatch = str.match(/(\d+(?:\.\d+)?)\s*(mm|m|cm)\b/i);
    if (dimMatch) {
        let n = parseFloat(dimMatch[1]);
        const unit = (dimMatch[2] || "").toLowerCase();
        if (unit === "mm") n /= 1000;
        else if (unit === "cm") n /= 100;
        return Number.isFinite(n) ? n : null;
    }

    return parseNumber(str);
}

/**
 * Get the first area object from the nested building_details > areas structure.
 */
function getFirstArea(dimGeo) {
    if (!dimGeo || typeof dimGeo !== "object") return null;
    const buildings = dimGeo.building_details;
    if (Array.isArray(buildings) && buildings.length > 0) {
        const areas = buildings[0].areas;
        if (Array.isArray(areas) && areas.length > 0) {
            return areas[0];
        }
    }
    return null;
}

/**
 * Parse a grid label like "C1" from a joint description (e.g. "column label P3 at C1").
 */
function parseGridLabel(description) {
    const str = normalizeText(description ?? "");
    const match = str.match(/\bat\s+([a-z]+)(\d+)\b/);
    if (match) {
        return `${match[1].toUpperCase()}${match[2]}`;
    }
    return null;
}

/**
 * Get the set of grid letters that are continuous/full-frame columns reaching the roof.
 */
function getFullFrameGrids(qrfData) {
    const { root } = getDataRoot(qrfData);
    const details = root?.category_4_dimensions_geometry?.building_details?.[0]?.column_details;
    if (!Array.isArray(details)) return new Set();
    return new Set(
        details
            .filter((c) => {
                const type = normalizeText(c?.type ?? "");
                const height = normalizeText(c?.height_reached ?? "");
                return type.includes("continuous") || height.includes("roof");
            })
            .map((c) => normalizeText(c?.grid ?? c?.grid_line ?? "").toUpperCase())
            .filter(Boolean)
    );
}

function getDataRoot(qrfData) {
    if (!qrfData || typeof qrfData !== "object") return { root: null, prefix: "" };
    if (qrfData.output && typeof qrfData.output === "object" && Object.keys(qrfData.output).some((k) => k.startsWith("category_"))) {
        return { root: qrfData.output, prefix: "output" };
    }
    if (Object.keys(qrfData).some((k) => k.startsWith("category_"))) {
        return { root: qrfData, prefix: "" };
    }
    return { root: null, prefix: "" };
}

/**
 * Extract basic building dimensions from QRF data.
 */
export function extractDimensions(qrfData) {
    const { root } = getDataRoot(qrfData);

    if (root) {
        const dimGeo = root.category_4_dimensions_geometry ?? root["category_4_dimensions_geometry"];
        if (dimGeo && typeof dimGeo === "object") {
            // Prefer the nested building_details > areas structure used by the current QRF format.
            const area = getFirstArea(dimGeo);
            if (area) {
                const width =
                    findField(area, ["total_width_m_o_to_o", "total_width_m", "width_m", "width", "total_width"]) ??
                    findField(area, ["building_width_m", "building_width", "span_m", "span"]);
                const length =
                    findField(area, ["total_length_m_o_to_o", "total_length_m", "length_m", "length", "total_length"]) ??
                    findField(area, ["building_length_m", "building_length"]);
                const eaveHeight =
                    findField(area, ["eave_height_m", "eave_height", "height_m", "height", "building_height_m", "building_height"]);
                const roofSlope =
                    parseRoofSlope(area?.roof_slope) ??
                    parseRoofSlope(area?.roof_slope_deg) ??
                    parseRoofSlope(area?.slope);
                const baySpacing =
                    parseBaySpacing(area?.bay_spacing_side_wall) ??
                    parseBaySpacing(area?.bay_spacing_end_wall) ??
                    parseBaySpacing(area?.longitudinal_distance_between_grids) ??
                    parseBaySpacing(area?.transverse_distance_between_grids) ??
                    findField(area, ["bay_spacing_m", "bay_spacing", "frame_spacing_m", "frame_spacing"]);

                const transverseGridString =
                    area?.transverse_distance_between_grids ??
                    area?.width_module_details ??
                    dimGeo?.transverse_distance_between_grids ??
                    null;
                const longitudinalGridString =
                    area?.longitudinal_distance_between_grids ??
                    area?.length_module_details ??
                    dimGeo?.longitudinal_distance_between_grids ??
                    null;

                if (width !== null && length !== null) {
                    return {
                        width,
                        length,
                        eaveHeight,
                        roofSlope,
                        baySpacing,
                        transverseGridString,
                        longitudinalGridString,
                        baseHeight: DEFAULT_BASE_HEIGHT,
                        hasExplicitGeometry: false,
                    };
                }
            }

            // Fallback: direct fields on category_4_dimensions_geometry.
            const width =
                findField(dimGeo, ["total_width_m_o_to_o", "total_width_m", "width_m", "width", "total_width"]) ??
                findField(dimGeo, ["building_width_m", "building_width", "span_m", "span"]);
            const length =
                findField(dimGeo, ["total_length_m_o_to_o", "total_length_m", "length_m", "length", "total_length"]) ??
                findField(dimGeo, ["building_length_m", "building_length"]);
            const eaveHeight =
                findField(dimGeo, ["eave_height_m", "eave_height", "height_m", "height", "building_height_m", "building_height"]);
            const roofSlope =
                parseRoofSlope(dimGeo?.roof_slope) ??
                findField(dimGeo, ["roof_slope_deg", "roof_slope", "roof_slope_degree", "slope_deg", "slope"]);
            const baySpacing =
                parseBaySpacing(dimGeo?.bay_spacing_side_wall) ??
                parseBaySpacing(dimGeo?.bay_spacing_end_wall) ??
                findField(dimGeo, ["bay_spacing_m", "bay_spacing", "frame_spacing_m", "frame_spacing"]);

            const transverseGridString =
                dimGeo?.transverse_distance_between_grids ??
                dimGeo?.width_module_details ??
                null;
            const longitudinalGridString =
                dimGeo?.longitudinal_distance_between_grids ??
                dimGeo?.length_module_details ??
                null;

            if (width !== null && length !== null) {
                return {
                    width,
                    length,
                    eaveHeight,
                    roofSlope,
                    baySpacing,
                    transverseGridString,
                    longitudinalGridString,
                    baseHeight: DEFAULT_BASE_HEIGHT,
                    hasExplicitGeometry: false,
                };
            }
        }
    }

    // Legacy format fallback.
    if (qrfData?.meta?.sections && typeof qrfData.meta.sections === "object") {
        const section =
            qrfData.meta.sections["Building Parameters Details (Plant Building)"] ??
            Object.values(qrfData.meta.sections).find(
                (s) =>
                    Array.isArray(s) &&
                    s.some((r) => normalizeText(r?.desc ?? "").includes("width"))
            );
        if (Array.isArray(section)) {
            const width = findFieldInRows(section, ["width"]);
            const length = findFieldInRows(section, ["length"]);
            const eaveHeight = findFieldInRows(section, ["eave height", "eave"]);
            const roofSlope = findFieldInRows(section, ["roof slope", "slope"]);
            const baySpacing = findFieldInRows(section, ["bay spacing", "bay"]);
            if (width !== null && length !== null) {
                return {
                    width,
                    length,
                    eaveHeight,
                    roofSlope,
                    baySpacing,
                    transverseGridString: null,
                    longitudinalGridString: null,
                    baseHeight: DEFAULT_BASE_HEIGHT,
                    hasExplicitGeometry: false,
                };
            }
        }
    }

    return null;
}

function makeNode(id, x, y, z, inferred = false, label = null) {
    return { id, x: round3(x), y: round3(y), z: round3(z), inferred, label };
}

function makeMember(startNode, endNode, type) {
    return {
        start: startNode.id,
        end: endNode.id,
        type,
        sx: round3(startNode.x),
        sy: round3(startNode.y),
        sz: round3(startNode.z),
        ex: round3(endNode.x),
        ey: round3(endNode.y),
        ez: round3(endNode.z),
    };
}

function round3(value) {
    return Math.round(value * 1000) / 1000;
}

/**
 * Build geometry from explicit joint coordinates in category_23_derived_geometry.
 */
function buildFromDerivedCoordinates(qrfData) {
    const { root } = getDataRoot(qrfData);
    const derived = root?.category_23_derived_geometry;
    if (!derived || typeof derived !== "object") return null;

    const xz = Array.isArray(derived.xz_joint_coordinates) ? derived.xz_joint_coordinates : [];
    const xyz = Array.isArray(derived.xyz_joint_coordinates) ? derived.xyz_joint_coordinates : [];
    if (xz.length === 0 && xyz.length === 0) return null;

    const nodes = [];
    const nodeMap = new Map();

    const addNode = (id, x, y, z, inferred = false) => {
        const node = makeNode(id, x, y, z, inferred);
        nodes.push(node);
        nodeMap.set(id, node);
        return node;
    };

    // xz coordinates are typically base nodes with y = base height.
    for (const item of xz) {
        const id = item?.joint_id;
        if (!id) continue;
        const x = parseNumber(item.x_m ?? item.x);
        const z = parseNumber(item.z_m ?? item.z);
        if (x === null || z === null) continue;
        const y = parseNumber(item.y_m ?? item.y) ?? DEFAULT_BASE_HEIGHT;
        addNode(id, x, y, z, false);
    }

    // xyz coordinates are elevated nodes (eave / ridge / top).
    for (const item of xyz) {
        const rawId = item?.joint_id;
        if (!rawId) continue;
        const x = parseNumber(item.x_m ?? item.x);
        const y = parseNumber(item.y_m ?? item.y);
        const z = parseNumber(item.z_m ?? item.z);
        if (x === null || y === null || z === null) continue;

        // If the id already exists (e.g. base coordinate from xz_joint_coordinates),
        // update its elevation. Also handle the _B suffix convention used by some backends.
        const baseId = rawId.replace(/_B$/, "");
        if (nodeMap.has(baseId)) {
            const base = nodeMap.get(baseId);
            base.y = y;
            base.inferred = false;
        } else {
            addNode(rawId, x, y, z, false);
        }
    }

    if (nodes.length === 0) return null;

    // Infer members by connecting nodes whose ids share a base pattern.
    // This is a best-effort heuristic used only when explicit members are not provided.
    const members = inferMembersFromNodes(nodes);

    return { nodes, members };
}

/**
 * Heuristic member inference from a list of nodes.
 * Connects base nodes to matching top nodes (columns), and adjacent top nodes
 * along X and Z directions (roof / ties).
 */
function inferMembersFromNodes(nodes) {
    const members = [];
    const basePattern = /^(.*)_BASE$/;

    const byId = new Map(nodes.map((n) => [n.id, n]));

    // Columns: *_BASE → *_EAVE or *_TOP
    for (const node of nodes) {
        let match = node.id.match(basePattern);
        if (match) {
            const base = match[1];
            const top = byId.get(`${base}_EAVE`) || byId.get(`${base}_TOP`);
            if (top && top.id !== node.id) {
                members.push(makeMember(node, top, "column"));
            }
        }
    }

    // Transverse roof: connect top nodes along X per longitudinal index.
    const longitudinalIndices = new Set();
    for (const node of nodes) {
        const m = node.id.match(/^[A-Z]+(\d+)_(?:EAVE|TOP)$/);
        if (m) longitudinalIndices.add(m[1]);
    }

    for (const idx of longitudinalIndices) {
        const tops = nodes
            .filter((n) => /^[A-Z]+\d+_(?:EAVE|TOP)$/.test(n.id) && (n.id.endsWith(`${idx}_EAVE`) || n.id.endsWith(`${idx}_TOP`)))
            .sort((a, b) => a.x - b.x);

        // Also include ridge nodes for this longitudinal index.
        const ridge = byId.get(`RIDGE_${idx}`);
        if (ridge) {
            tops.push(ridge);
            tops.sort((a, b) => a.x - b.x);
        }

        for (let i = 0; i < tops.length - 1; i++) {
            const a = tops[i];
            const b = tops[i + 1];
            if (a.id.startsWith("RIDGE_") || b.id.startsWith("RIDGE_")) {
                members.push(makeMember(a, b, "transverse_roof"));
            } else if (Math.abs(a.y - b.y) < 0.01) {
                members.push(makeMember(a, b, "transverse_roof"));
            }
        }
    }

    // Longitudinal roof / base ties: connect corresponding nodes along Z.
    const connectAlongZ = (pattern, type) => {
        const groups = new Map();
        for (const node of nodes) {
            const m = node.id.match(pattern);
            if (!m) continue;
            const key = m[1];
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(node);
        }
        for (const group of groups.values()) {
            group.sort((a, b) => a.z - b.z);
            for (let i = 0; i < group.length - 1; i++) {
                members.push(makeMember(group[i], group[i + 1], type));
            }
        }
    };

    connectAlongZ(/^[A-Z]+(\d+)_EAVE$/, "longitudinal_roof");
    connectAlongZ(/^[A-Z]+(\d+)_TOP$/, "longitudinal_roof");
    connectAlongZ(/^[A-Z]+(\d+)_BASE$/, "base_tie");

    // Ridge lines: connect all RIDGE_* nodes in order of their longitudinal index.
    const ridgeNodes = nodes
        .filter((n) => /^RIDGE_\d+$/.test(n.id))
        .sort((a, b) => {
            const ia = parseInt(a.id.replace("RIDGE_", ""), 10);
            const ib = parseInt(b.id.replace("RIDGE_", ""), 10);
            return ia - ib;
        });
    for (let i = 0; i < ridgeNodes.length - 1; i++) {
        members.push(makeMember(ridgeNodes[i], ridgeNodes[i + 1], "ridge_line"));
    }

    return members;
}

/**
 * Collect candidate joint-coordinate arrays from every known QRF location.
 * This makes the builder resilient when the QRF payload moves coordinates
 * between versions (root, staad_pro_mapping, derived_geometry, etc.).
 */
function getCoordinateSources(qrfData) {
    const { root } = getDataRoot(qrfData);
    if (!root) return [];

    const sources = [];
    const push = (label, arr) => {
        if (Array.isArray(arr) && arr.length > 0) {
            sources.push({ label, arr });
        }
    };

    push("root.joint_coordinates", root.joint_coordinates);
    push("staad_pro_mapping.joint_coordinates", root.staad_pro_mapping?.joint_coordinates);
    push("staad_pro_mapping.xyz_joint_coordinates", root.staad_pro_mapping?.xyz_joint_coordinates);
    push("category_23_derived_geometry.xyz_joint_coordinates", root.category_23_derived_geometry?.xyz_joint_coordinates);
    push("category_23_derived_geometry.xz_joint_coordinates", root.category_23_derived_geometry?.xz_joint_coordinates);

    return sources;
}

/**
 * Normalize a raw coordinate entry to the schema the builder expects.
 * Preserves newer fields like `level`, `joint_name`, and `grid_name` so the
 * builder can tell a roof-eave node from a mezzanine-floor node even when the
 * payload no longer carries a human-readable `description`.
 */
function normalizeJointCoordinate(raw) {
    if (!raw || typeof raw !== "object") return null;

    const id = String(raw.joint_id ?? raw.joint ?? raw.id ?? raw.joint_name ?? raw.name ?? "").trim();
    const x = parseNumber(raw.x_m ?? raw.x);
    const y = parseNumber(raw.y_m ?? raw.y);
    const z = parseNumber(raw.z_m ?? raw.z);
    const jointName = String(raw.joint_name ?? raw.name ?? "").trim();
    const gridName = String(raw.grid_name ?? "").trim();
    const level = String(raw.level ?? raw.storey ?? raw.floor ?? "").trim().toLowerCase();

    let description = String(raw.description ?? raw.desc ?? raw.label ?? raw.note ?? "").trim();
    if (!description && (level === "ridge" || /ridge/i.test(jointName) || /ridge/i.test(gridName))) {
        description = `ridge ${jointName || gridName || id}`;
    }
    if (!description && level) {
        description = `${level} ${jointName || gridName || id}`;
    }

    if (!id || x === null || y === null || z === null) return null;

    return {
        joint_id: id,
        x,
        y,
        z,
        joint_name: jointName,
        grid_name: gridName,
        level,
        description,
    };
}

/**
 * Choose the richest explicit coordinate source.
 * Prefer the array with the most nodes; if tied, prefer one with descriptions
 * (needed for ridge detection and full-frame column labels).
 */
function pickBestCoordinateSource(sources) {
    const normalized = sources
        .map((src) => ({ ...src, joints: src.arr.map(normalizeJointCoordinate).filter(Boolean) }))
        .filter((src) => src.joints.length > 0);

    normalized.sort((a, b) => {
        if (b.joints.length !== a.joints.length) return b.joints.length - a.joints.length;
        const aDesc = a.joints.filter((j) => j.description).length;
        const bDesc = b.joints.filter((j) => j.description).length;
        return bDesc - aDesc;
    });

    return normalized[0] || null;
}

/**
 * Build geometry from explicit joint_coordinates anywhere in the QRF payload.
 */
function buildFromJointCoordinates(qrfData) {
    const source = pickBestCoordinateSource(getCoordinateSources(qrfData));
    if (!source) return null;

    const joints = source.joints;
    if (joints.length === 0) return null;

    const nodes = [];
    const nodeMap = new Map();
    const ridgeNodeIds = new Set();
    const fullFrameGrids = getFullFrameGrids(qrfData);

    for (const item of joints) {
        const id = String(item?.joint_id ?? "");
        if (!id) continue;
        const x = parseNumber(item.x);
        const y = parseNumber(item.y);
        const z = parseNumber(item.z);
        if (x === null || y === null || z === null) continue;

        const desc = normalizeText(item?.description ?? "");
        const level = normalizeText(item?.level ?? "");
        if (desc.includes("ridge") || level === "ridge") {
            ridgeNodeIds.add(id);
        }

        // Prefer the explicit grid_name for labels; fall back to parsing the description
        // or using the raw id. A good label lets the slope-correction step identify
        // full-frame grid letters like A, C, F, H.
        const label = item?.grid_name || parseGridLabel(item?.description) || id;

        const node = makeNode(id, x, y, z, false, label);
        // Keep level metadata so we can separate roof-eave nodes from mezzanine floors.
        node.level = level || null;
        node.isRidge = desc.includes("ridge") || level === "ridge";
        node.isEave = level === "eave";
        nodes.push(node);
        nodeMap.set(id, node);
    }

    if (nodes.length === 0) return null;

    // Group nodes by (x, z) once; used for columns, roof-line selection, and slope correction.
    const columnGroups = new Map();
    for (const node of nodes) {
        const key = `${round3(node.x)},${round3(node.z)}`;
        if (!columnGroups.has(key)) columnGroups.set(key, []);
        columnGroups.get(key).push(node);
    }

    const hasExplicitEave = nodes.some((n) => n.level === "eave");

    // Correct ridge elevations when the explicit ridge is clearly wrong.
    const frameEaveY = new Map();
    const dims = extractDimensions(qrfData);
    if (dims?.roofSlope != null) {
        const slopeRad = dims.roofSlope * (Math.PI / 180);
        const tanSlope = Math.tan(slopeRad);

        // Roof-line nodes per frame: prefer explicit eave/ridge levels; otherwise use the
        // legacy "highest node per column" rule for older QRFs that don't have level tags.
        const roofTopNodesByZ = new Map();
        for (const group of columnGroups.values()) {
            const roofNode = hasExplicitEave
                ? group.find((n) => n.level === "eave" || n.level === "ridge")
                : group[group.length - 1];
            if (!roofNode) continue;
            if (!roofTopNodesByZ.has(roofNode.z)) roofTopNodesByZ.set(roofNode.z, []);
            roofTopNodesByZ.get(roofNode.z).push(roofNode);
        }

        for (const [z, group] of roofTopNodesByZ.entries()) {
            const ridge = group.find((n) => ridgeNodeIds.has(n.id));
            if (!ridge) continue;

            // When level tags are present, trust them: only `level === "eave"` nodes form
            // the eave line. Without level tags, fall back to the y-height heuristic that
            // filters out partial/intermediate column tops.
            let eaveNodes;
            if (hasExplicitEave) {
                eaveNodes = group.filter((n) => n.level === "eave");
            } else {
                const candidates = group.filter((n) => !ridgeNodeIds.has(n.id));
                const maxEaveY = Math.max(...candidates.map((n) => n.y));
                eaveNodes = candidates.filter((n) => maxEaveY - n.y < 1.0);
            }
            if (eaveNodes.length === 0) continue;

            const eaveXs = eaveNodes.map((n) => n.x);
            const minX = Math.min(...eaveXs);
            const maxX = Math.max(...eaveXs);
            const run = Math.max(Math.abs(ridge.x - minX), Math.abs(maxX - ridge.x));
            const eaveY = eaveNodes.reduce((sum, n) => sum + n.y, 0) / eaveNodes.length;
            frameEaveY.set(round3(z), eaveY);

            const expectedRidgeY = eaveY + run * tanSlope;
            // Only override an explicit ridge if it is far below the computed slope line.
            // This preserves already-correct ridges (like the latest QRF's 12.752 m)
            // while still fixing older payloads that stored the ridge at eave height.
            if (ridge.y < expectedRidgeY - 0.5) {
                ridge.y = round3(expectedRidgeY);

                // Raise full-frame continuous column tops so they sit on the sloped roof line.
                for (const node of group) {
                    if (hasExplicitEave && node.level !== "eave") continue;
                    const gridLetter = node.label?.replace(/\d+$/, "");
                    if (!gridLetter || !fullFrameGrids.has(gridLetter)) continue;
                    if (ridgeNodeIds.has(node.id)) continue;
                    if (node.x <= ridge.x) {
                        node.y = round3(eaveY + (node.x - minX) * tanSlope);
                    } else {
                        node.y = round3(eaveY + (maxX - node.x) * tanSlope);
                    }
                }
            }
        }
    }

    const members = [];

    // Vertical columns. When level tags are present, avoid drawing a column segment from a
    // mezzanine floor node down to a lower eave node.
    for (const group of columnGroups.values()) {
        group.sort((a, b) => a.y - b.y);
        if (hasExplicitEave) {
            const eave = group.find((n) => n.level === "eave");
            const chain = group.filter((n) => n.level !== "eave").sort((a, b) => a.y - b.y);
            for (let i = 0; i < chain.length - 1; i++) {
                members.push(makeMember(chain[i], chain[i + 1], "column"));
            }
            if (eave && chain.length > 0) {
                // Only connect the eave node vertically if it is the top of this column.
                const above = chain.find((n) => n.y > eave.y);
                if (!above) {
                    const below = chain.slice().reverse().find((n) => n.y < eave.y);
                    if (below) members.push(makeMember(below, eave, "column"));
                }
            }
        } else {
            for (let i = 0; i < group.length - 1; i++) {
                members.push(makeMember(group[i], group[i + 1], "column"));
            }
        }
    }

    // Identify top/roof nodes. Prefer explicit eave/ridge levels; fallback to highest node.
    const topNodes = [];
    for (const group of columnGroups.values()) {
        if (hasExplicitEave) {
            const roofNode = group.find((n) => n.level === "eave" || n.level === "ridge");
            if (roofNode) topNodes.push(roofNode);
        } else {
            topNodes.push(group[group.length - 1]);
        }
    }

    // Transverse roof members: connect roof top nodes at the same z, sorted by x.
    // Exclude partial-column tops by keeping nodes at or above the main eave height.
    const byZ = new Map();
    for (const node of topNodes) {
        if (!byZ.has(node.z)) byZ.set(node.z, []);
        byZ.get(node.z).push(node);
    }
    for (const group of byZ.values()) {
        const eaveY = frameEaveY.get(round3(group[0].z));
        const minRoofY = eaveY != null ? eaveY - 0.5 : Math.max(...group.map((n) => n.y)) - 1.5;
        const roofNodes = group.filter((n) => n.y >= minRoofY || ridgeNodeIds.has(n.id)).sort((a, b) => a.x - b.x);
        for (let i = 0; i < roofNodes.length - 1; i++) {
            members.push(makeMember(roofNodes[i], roofNodes[i + 1], "transverse_roof"));
        }
    }

    // Longitudinal roof / ridge lines: connect top nodes with the same x, sorted by z.
    const byX = new Map();
    for (const node of topNodes) {
        const key = `${round3(node.x)}`;
        if (!byX.has(key)) byX.set(key, []);
        byX.get(key).push(node);
    }
    for (const group of byX.values()) {
        const maxY = Math.max(...group.map((n) => n.y));
        const roofNodes = group.filter((n) => maxY - n.y < 1.5).sort((a, b) => a.z - b.z);
        for (let i = 0; i < roofNodes.length - 1; i++) {
            const isRidge = ridgeNodeIds.has(roofNodes[i].id) && ridgeNodeIds.has(roofNodes[i + 1].id);
            members.push(makeMember(roofNodes[i], roofNodes[i + 1], isRidge ? "ridge_line" : "longitudinal_roof"));
        }
    }

    // Mezzanine slabs from QRF category_11_mezzanine_floor.
    const slabs = extractMezzanineSlabs(qrfData);

    return { nodes, members, slabs };
}

/**
 * Extract mezzanine floor slabs from QRF data.
 */
function extractMezzanineSlabs(qrfData) {
    const { root } = getDataRoot(qrfData);
    const mezz = root?.category_11_mezzanine_floor;
    if (!mezz || typeof mezz !== "object") return [];
    const floors = mezz.mezzanine_floor_details;
    if (!Array.isArray(floors) || floors.length === 0) return [];

    const dims = extractDimensions(qrfData);
    const defaultWidth = dims?.width ?? 0;
    const defaultLength = dims?.length ?? 0;

    const slabs = [];
    for (const floor of floors) {
        const height = parseNumber(floor?.height_m);
        if (height == null) continue;

        const location = normalizeText(floor?.location ?? "");
        const size = normalizeText(floor?.size ?? "");
        const floorName = normalizeText(floor?.floor_name ?? "");
        const isBridge = floorName.includes("bridge") || location.includes("bridge") || location.includes("platform");

        let minX = 0;
        let maxX = defaultWidth;
        let minZ = 0;
        let maxZ = defaultLength;

        // Parse explicit size like "43.05m x 63.5m".
        const sizeMatch = size.match(/(\d+(?:\.\d+)?)\s*m?\s*x\s*(\d+(?:\.\d+)?)\s*m?/);
        if (sizeMatch) {
            const dim1 = parseFloat(sizeMatch[1]);
            const dim2 = parseFloat(sizeMatch[2]);
            maxX = dim1;
            maxZ = dim2;
        }

        // Parse bridge width if given as "2.5m Wide".
        const widthMatch = size.match(/(\d+(?:\.\d+)?)\s*m?\s*wide/i);
        if (widthMatch && isBridge) {
            maxX = parseFloat(widthMatch[1]);
        }

        if (maxX <= 0 || maxZ <= 0) continue;

        slabs.push({
            type: "mezzanine_slab",
            label: floor?.floor_name || "Mezzanine",
            corners: [
                { x: minX, y: height, z: minZ },
                { x: maxX, y: height, z: minZ },
                { x: maxX, y: height, z: maxZ },
                { x: minX, y: height, z: maxZ },
            ],
        });
    }

    return slabs;
}

/**
 * Build geometry for a simple rectangular building from extracted dimensions.
 */
function buildSimpleRectangular(dim) {
    const { width, length, eaveHeight, roofSlope, baySpacing, transverseGridString, longitudinalGridString, baseHeight } = dim;

    if (!width || !length || !eaveHeight) {
        return null;
    }

    const slopeRad = (roofSlope ?? 0) * (Math.PI / 180);
    const halfWidth = width / 2;
    const ridgeHeight = eaveHeight + halfWidth * Math.tan(slopeRad);
    const ridgeX = halfWidth;

    // Prefer explicit grid-distance strings; they survive format changes better
    // than a single uniform bay spacing.
    const transversePositions = parseGridDistanceString(transverseGridString) || uniformGridPositions(width, baySpacing);
    const longitudinalPositions = parseGridDistanceString(longitudinalGridString) || uniformGridPositions(length, baySpacing);

    if (!transversePositions?.length || !longitudinalPositions?.length) {
        return null;
    }

    const nodes = [];
    const nodeMap = new Map();

    const addNode = (id, x, y, z, inferred = false) => {
        const node = makeNode(id, x, y, z, inferred);
        nodes.push(node);
        nodeMap.set(id, node);
        return node;
    };

    // Generate base, eave, and top nodes for each grid intersection.
    for (let li = 0; li < longitudinalPositions.length; li++) {
        const z = longitudinalPositions[li];
        const longIdx = li + 1;

        for (let ti = 0; ti < transversePositions.length; ti++) {
            const x = transversePositions[ti];
            const transLabel = getColumnLabel(ti);
            const baseId = `${transLabel}${longIdx}_BASE`;
            addNode(baseId, x, baseHeight, z, false);

            // Determine whether this transverse position is on the ridge line.
            const isRidge = Math.abs(x - ridgeX) < 0.001;
            if (isRidge) {
                const ridgeId = `RIDGE_${longIdx}`;
                if (!nodeMap.has(ridgeId)) {
                    addNode(ridgeId, ridgeX, ridgeHeight, z, false);
                }
            } else {
                const topId = `${transLabel}${longIdx}_EAVE`;
                addNode(topId, x, eaveHeight, z, false);
            }
        }
    }

    // Generate members.
    const members = [];

    // Columns.
    for (let li = 0; li < longitudinalPositions.length; li++) {
        const longIdx = li + 1;
        for (let ti = 0; ti < transversePositions.length; ti++) {
            const x = transversePositions[ti];
            const transLabel = getColumnLabel(ti);
            const baseId = `${transLabel}${longIdx}_BASE`;
            const base = nodeMap.get(baseId);
            let top;
            if (Math.abs(x - ridgeX) < 0.001) {
                top = nodeMap.get(`RIDGE_${longIdx}`);
            } else {
                top = nodeMap.get(`${transLabel}${longIdx}_EAVE`);
            }
            if (base && top) {
                members.push(makeMember(base, top, "column"));
            }
        }
    }

    // Transverse roof members for each longitudinal frame line.
    for (let li = 0; li < longitudinalPositions.length; li++) {
        const longIdx = li + 1;
        const topIds = [];
        for (let ti = 0; ti < transversePositions.length; ti++) {
            const x = transversePositions[ti];
            const transLabel = getColumnLabel(ti);
            if (Math.abs(x - ridgeX) < 0.001) {
                topIds.push({ id: `RIDGE_${longIdx}`, x: ridgeX, y: ridgeHeight });
            } else {
                topIds.push({ id: `${transLabel}${longIdx}_EAVE`, x, y: eaveHeight });
            }
        }
        topIds.sort((a, b) => a.x - b.x);
        for (let i = 0; i < topIds.length - 1; i++) {
            const a = nodeMap.get(topIds[i].id);
            const b = nodeMap.get(topIds[i + 1].id);
            members.push(makeMember(a, b, "transverse_roof"));
        }
    }

    // Longitudinal roof members and base ties.
    for (let ti = 0; ti < transversePositions.length; ti++) {
        const x = transversePositions[ti];
        const transLabel = getColumnLabel(ti);
        const isRidge = Math.abs(x - ridgeX) < 0.001;

        const topNodes = [];
        const baseNodes = [];
        for (let li = 0; li < longitudinalPositions.length; li++) {
            const longIdx = li + 1;
            baseNodes.push(nodeMap.get(`${transLabel}${longIdx}_BASE`));
            if (isRidge) {
                topNodes.push(nodeMap.get(`RIDGE_${longIdx}`));
            } else {
                topNodes.push(nodeMap.get(`${transLabel}${longIdx}_EAVE`));
            }
        }

        for (let i = 0; i < topNodes.length - 1; i++) {
            members.push(makeMember(topNodes[i], topNodes[i + 1], isRidge ? "ridge_line" : "longitudinal_roof"));
        }
        for (let i = 0; i < baseNodes.length - 1; i++) {
            members.push(makeMember(baseNodes[i], baseNodes[i + 1], "base_tie"));
        }
    }

    return { nodes, members };
}

/**
 * Build nodes and members from approved QRF data.
 *
 * Strategy:
 *   1. Use explicit joint coordinates if available (most accurate).
 *   2. Fall back to simple rectangular geometry from dimensions.
 *   3. Return null if geometry cannot be determined.
 */
export function buildGeometry(qrfData) {
    // 1. Try explicit joint coordinates first (most accurate for current QRF format).
    const jointGeometry = buildFromJointCoordinates(qrfData);
    if (jointGeometry && (jointGeometry.nodes.length > 0 || jointGeometry.slabs?.length > 0)) {
        return jointGeometry;
    }

    // 2. Try explicit derived coordinates.
    const derived = buildFromDerivedCoordinates(qrfData);
    if (derived && derived.nodes.length > 0) {
        return { ...derived, slabs: extractMezzanineSlabs(qrfData) };
    }

    // 3. Fall back to dimension-based simple rectangular building.
    const dims = extractDimensions(qrfData);
    if (dims) {
        const simple = buildSimpleRectangular(dims);
        if (simple && simple.nodes.length > 0) {
            return { ...simple, slabs: extractMezzanineSlabs(qrfData) };
        }
    }

    return null;
}

/**
 * Quick check to see if the QRF data contains parseable geometry.
 */
export function hasGeometry(qrfData) {
    const geometry = buildGeometry(qrfData);
    return geometry != null && (geometry.nodes?.length > 0 || geometry.slabs?.length > 0);
}

/**
 * Extract the purlin spacing (in mm) from a purlin-girt design run.
 */
export function getPurlinSpacing(designData) {
    if (!designData) return null;
    const topLevel =
        designData.spacing_mm ??
        designData.inputs?.spacing_mm ??
        designData.inputs_snapshot?.spacing_mm ??
        null;
    if (topLevel != null) return Number(topLevel);

    if (!Array.isArray(designData.members)) return null;
    const purlinMembers = designData.members.filter((m) =>
        m.member_type?.toLowerCase().includes("purlin")
    );
    for (const m of purlinMembers) {
        const snap = m.inputs_snapshot || {};
        const spacing =
            m.spacing_mm ?? snap.spacing_mm ?? snap.optimized_spacing_mm ?? null;
        if (spacing != null) return Number(spacing);
    }
    return null;
}

function findSagRodCount(obj) {
    if (!obj || typeof obj !== "object") return null;
    for (const [k, v] of Object.entries(obj)) {
        const lower = k.toLowerCase();
        if (
            (lower.includes("sag") && (lower.includes("rod") || lower.includes("rods"))) ||
            lower === "number_of_sag_rods"
        ) {
            const n = Number(v);
            if (Number.isFinite(n) && n >= 0) return n;
        }
    }
    return null;
}

function getSagRodCount(designData) {
    if (!designData) return 0;

    const topLevel =
        findSagRodCount(designData) ??
        findSagRodCount(designData.inputs) ??
        findSagRodCount(designData.inputs_snapshot);
    if (topLevel != null) return topLevel;

    if (!Array.isArray(designData.members)) return 0;
    const purlinMembers = designData.members.filter((m) =>
        m.member_type?.toLowerCase().includes("purlin")
    );
    for (const m of purlinMembers) {
        const count = findSagRodCount(m) ?? findSagRodCount(m.inputs_snapshot);
        if (count != null) return count;
    }
    return 0;
}

function profileCumulative(profile) {
    const cum = [0];
    for (let i = 1; i < profile.length; i++) {
        const d = Math.hypot(
            profile[i].x - profile[i - 1].x,
            profile[i].y - profile[i - 1].y
        );
        cum.push(cum[i - 1] + d);
    }
    return cum;
}

function pointOnProfile(profile, cumul, t) {
    if (t <= 0) return profile[0];
    if (t >= 1) return profile[profile.length - 1];
    const total = cumul[cumul.length - 1];
    if (total <= 0) return profile[0];
    const target = t * total;
    for (let i = 1; i < cumul.length; i++) {
        if (target <= cumul[i]) {
            const segLen = cumul[i] - cumul[i - 1];
            const localT = segLen > 0 ? (target - cumul[i - 1]) / segLen : 0;
            const a = profile[i - 1];
            const b = profile[i];
            return {
                x: a.x + localT * (b.x - a.x),
                y: a.y + localT * (b.y - a.y),
            };
        }
    }
    return profile[profile.length - 1];
}

/**
 * Generate purlin members from a completed purlin-girt design run.
 *
 * Purlins run perpendicular to the rafters (along the building length / z-axis)
 * and are spaced according to the design run's `spacing_mm`. One member is
 * created per purlin line between adjacent frames.
 */
export function generatePurlinMembers(geometry, designData) {
    const spacingMm = getPurlinSpacing(designData);
    const sagRodCount = getSagRodCount(designData);
    console.log("[PurlinGen] spacingMm", spacingMm, "sagRodCount", sagRodCount);
    if (!spacingMm || spacingMm <= 0) return [];
    const spacingM = spacingMm / 1000;

    const { nodes, members } = geometry;
    if (!nodes?.length || !members?.length) return [];

    // Identify roof top nodes from transverse rafters and ridge lines.
    const topNodeIds = new Set();
    for (const m of members) {
        if (m.type === "transverse_roof" || m.type === "ridge_line") {
            topNodeIds.add(m.start);
            topNodeIds.add(m.end);
        }
    }
    const topNodes = nodes.filter((n) => topNodeIds.has(n.id));
    console.log("[PurlinGen] topNodes", topNodes.length);
    if (topNodes.length < 2) return [];

    // Group top nodes by frame (z position).
    const byZ = new Map();
    for (const n of topNodes) {
        const z = round3(n.z);
        if (!byZ.has(z)) byZ.set(z, []);
        byZ.get(z).push(n);
    }
    const frameZs = Array.from(byZ.keys()).sort((a, b) => a - b);
    console.log("[PurlinGen] frameZs", frameZs);
    if (frameZs.length < 2) return [];

    // Build left (eave -> ridge) and right (ridge -> eave) profiles per frame.
    const frames = frameZs.map((z) => {
        const sorted = byZ.get(z).slice().sort((a, b) => a.x - b.x);
        const ridge = sorted.reduce((max, n) => (n.y > max.y ? n : max), sorted[0]);
        const left = sorted.filter((n) => n.x <= ridge.x + 0.001).sort((a, b) => a.x - b.x);
        const right = sorted.filter((n) => n.x >= ridge.x - 0.001).sort((a, b) => a.x - b.x);
        return { z, left, right };
    });

    // Use the middle frame as the reference for spacing count.
    const refFrame = frames[Math.floor(frames.length / 2)];
    const leftCum = profileCumulative(refFrame.left);
    const rightCum = profileCumulative(refFrame.right);
    const leftLen = leftCum[leftCum.length - 1];
    const rightLen = rightCum[rightCum.length - 1];

    if (!leftLen && !rightLen) return [];

    const leftN = Math.max(1, Math.round(leftLen / spacingM));
    const rightN = Math.max(1, Math.round(rightLen / spacingM));
    console.log("[PurlinGen] leftLen", leftLen, "rightLen", rightLen, "leftN", leftN, "rightN", rightN);

    // Generate points for each frame.
    // Exclude the ridge point itself — the ridge is a structural line, not a purlin.
    const framePoints = frames.map((f) => {
        const lc = profileCumulative(f.left);
        const rc = profileCumulative(f.right);
        const leftPts = [];
        for (let i = 0; i < leftN; i++) {
            leftPts.push(pointOnProfile(f.left, lc, i / leftN));
        }
        const rightPts = [];
        for (let i = 1; i <= rightN; i++) {
            rightPts.push(pointOnProfile(f.right, rc, i / rightN));
        }
        return { z: f.z, left: leftPts, right: rightPts };
    });

    const purlinMembers = [];
    const safeZ = (z) => String(round3(z)).replace(".", "_");

    for (let i = 0; i < framePoints.length - 1; i++) {
        const a = framePoints[i];
        const b = framePoints[i + 1];

        for (let j = 0; j < a.left.length; j++) {
            const start = makeNode(`PURLIN_L_${j}_Z${safeZ(a.z)}`, a.left[j].x, a.left[j].y, a.z);
            const end = makeNode(`PURLIN_L_${j}_Z${safeZ(b.z)}`, b.left[j].x, b.left[j].y, b.z);
            purlinMembers.push(makeMember(start, end, "purlin"));
        }

        for (let j = 0; j < a.right.length; j++) {
            const start = makeNode(`PURLIN_R_${j}_Z${safeZ(a.z)}`, a.right[j].x, a.right[j].y, a.z);
            const end = makeNode(`PURLIN_R_${j}_Z${safeZ(b.z)}`, b.right[j].x, b.right[j].y, b.z);
            purlinMembers.push(makeMember(start, end, "purlin"));
        }
    }

    console.log("[PurlinGen] generated purlinMembers", purlinMembers.length);

    // Sag rods connect adjacent purlin lines within each bay.
    const sagRodMembers = [];
    if (sagRodCount > 0) {
        for (let i = 0; i < framePoints.length - 1; i++) {
            const a = framePoints[i];
            const b = framePoints[i + 1];
            for (const side of ["left", "right"]) {
                const ptsA = a[side];
                const ptsB = b[side];
                if (!ptsA || ptsA.length < 2) continue;
                for (let j = 0; j < ptsA.length - 1; j++) {
                    for (let k = 1; k <= sagRodCount; k++) {
                        const t = k / (sagRodCount + 1);
                        const p1 = {
                            x: ptsA[j].x + t * (ptsB[j].x - ptsA[j].x),
                            y: ptsA[j].y + t * (ptsB[j].y - ptsA[j].y),
                            z: a.z + t * (b.z - a.z),
                        };
                        const p2 = {
                            x: ptsA[j + 1].x + t * (ptsB[j + 1].x - ptsA[j + 1].x),
                            y: ptsA[j + 1].y + t * (ptsB[j + 1].y - ptsA[j + 1].y),
                            z: a.z + t * (b.z - a.z),
                        };
                        const start = makeNode(`SAG_${side}_${j}_${k}_B${i}`, p1.x, p1.y, p1.z);
                        const end = makeNode(`SAG_${side}_${j + 1}_${k}_B${i}`, p2.x, p2.y, p2.z);
                        sagRodMembers.push(makeMember(start, end, "sag_rod"));
                    }
                }
            }
        }
    }

    console.log("[PurlinGen] generated sagRodMembers", sagRodMembers.length);
    return [...purlinMembers, ...sagRodMembers];
}


function getMemberSpacing(designData, predicate) {
    if (!designData?.members) return null;
    const fn = typeof predicate === "function" ? predicate : (t) => t.toLowerCase() === String(predicate).toLowerCase();
    const m = designData.members.find((m) => fn(m.member_type || ""));
    if (!m) return null;
    const snap = m.inputs_snapshot || {};
    const spacing = m.spacing_mm ?? snap.spacing_mm ?? snap.optimized_spacing_mm ?? null;
    return spacing != null ? Number(spacing) : null;
}

/**
 * Generate girt members from a completed purlin-girt design run.
 *
 * Girts are horizontal wall members that run along the side and end walls,
 * connecting columns at the vertical spacing defined in the design run.
 */
export function generateGirtMembers(geometry, designData) {
    if (!geometry?.nodes?.length || !geometry?.members?.length || !designData?.members) {
        console.log("[GirtGen] missing data", { nodes: geometry?.nodes?.length, members: geometry?.members?.length, designMembers: designData?.members?.length });
        return [];
    }

    const columnMembers = geometry.members.filter((m) => m.type === "column");
    console.log("[GirtGen] columnMembers", columnMembers.length);
    if (columnMembers.length === 0) return [];

    const nodeById = new Map(geometry.nodes.map((n) => [n.id, n]));

    // Merge column segments at the same (x,z) into a single column line.
    const colMap = new Map();
    for (const m of columnMembers) {
        const start = nodeById.get(m.start);
        const end = nodeById.get(m.end);
        if (!start || !end) continue;
        const base = start.y <= end.y ? start : end;
        const top = start.y > end.y ? start : end;
        const key = `${round3(base.x)},${round3(base.z)}`;
        const existing = colMap.get(key) || { x: base.x, z: base.z, baseY: Infinity, topY: -Infinity };
        existing.baseY = Math.min(existing.baseY, base.y);
        existing.topY = Math.max(existing.topY, top.y);
        colMap.set(key, existing);
    }
    const colLines = Array.from(colMap.values());
    if (colLines.length === 0) return [];

    console.log("[GirtGen] colLines", colLines.length, "sample", colLines[0]);
    console.log("[GirtGen] design member types:", designData.members.map((m) => m.member_type));

    const xs = colLines.map((c) => c.x);
    const zs = colLines.map((c) => c.z);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const tol = 0.01;

    const girtMembers = [];
    const safeCoord = (v) => String(round3(v)).replace(".", "_");

    const addGirt = (x1, z1, x2, z2, y, prefix) => {
        const start = makeNode(`${prefix}_Y${safeCoord(y)}_Z${safeCoord(z1)}`, x1, y, z1);
        const end = makeNode(`${prefix}_Y${safeCoord(y)}_Z${safeCoord(z2)}`, x2, y, z2);
        girtMembers.push(makeMember(start, end, "girt"));
    };

    const walls = [
        { axis: "x", value: minX, name: "SWL" },
        { axis: "x", value: maxX, name: "SWR" },
        { axis: "z", value: minZ, name: "EWF" },
        { axis: "z", value: maxZ, name: "EWB" },
    ];

    for (const wall of walls) {
        let wallCols = colLines.filter((c) => Math.abs(c[wall.axis] - wall.value) < tol);
        console.log(`[GirtGen] wall ${wall.name} (${wall.axis}=${wall.value}) raw cols`, wallCols.length);

        // Side walls have a single main column height (eave height). Filter out
        // shorter partial/intermediate columns so girts run the full wall height.
        if (wall.axis === "x") {
            const maxTopY = Math.max(...wallCols.map((c) => c.topY));
            wallCols = wallCols.filter((c) => c.topY >= maxTopY - 1.5);
            console.log(`[GirtGen] wall ${wall.name} main cols after height filter`, wallCols.length, "maxTopY", maxTopY);
        }

        if (wallCols.length < 2) continue;
        wallCols.sort((a, b) => (wall.axis === "x" ? a.z - b.z : a.x - b.x));

        const isEndWall = wall.name.startsWith("EW");
        for (let i = 0; i < wallCols.length - 1; i++) {
            const a = wallCols[i];
            const b = wallCols[i + 1];
            const isEndBay = i === 0 || i === wallCols.length - 2;
            const memberType = isEndWall
                ? isEndBay
                    ? "ew_end_bay_girt"
                    : "ew_int_bay_girt"
                : isEndBay
                    ? "sw_end_bay_girt"
                    : "sw_int_bay_girt";

            const spacingMm = getMemberSpacing(designData, memberType) || getMemberSpacing(designData, (t) => t.toLowerCase().includes("girt"));
            console.log(`[GirtGen] bay ${wall.name}_${i} type ${memberType} spacingMm`, spacingMm);
            if (!spacingMm || spacingMm <= 0) continue;
            const spacingM = spacingMm / 1000;

            const baseY = Math.max(a.baseY, b.baseY);
            const topY = Math.min(a.topY, b.topY);
            console.log(`[GirtGen] bay ${wall.name}_${i} baseY`, baseY, "topY", topY, "spacingM", spacingM);
            for (let y = baseY + spacingM; y <= topY + 0.001; y += spacingM) {
                console.log(`[GirtGen] bay ${wall.name}_${i} adding girt at y`, y);
                addGirt(a.x, a.z, b.x, b.z, y, `${wall.name}_GIRT_${i}`);
            }
        }
    }

    console.log("[GirtGen] generated girtMembers", girtMembers.length);
    return girtMembers;
}
