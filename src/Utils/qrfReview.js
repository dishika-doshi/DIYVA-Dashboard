import _ from "lodash";

export const normalizeQrfData = (data) => {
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


export const diffFields = (orig, edit, path = "") => {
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


export const getAllEmptyDimGeoPaths = (data) => {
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

export const flashEmptyCells = (paths) => {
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

