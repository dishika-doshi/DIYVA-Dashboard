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

    // Some approved QRFs are stored as a flat object whose keys are paths
    // (for example `client.client_name`) rather than category objects.
    // Move those values into the same category structure rendered by QRFForm.
    const categoryForPath = (path) => {
        const [root, section] = path.split(".");
        const categories = {
            header: "category_1_header_metadata",
            client: "category_2_client_project_info",
            building: "category_3_building_identification",
            geometry: "category_4_dimensions_geometry",
            areas: "category_4_dimensions_geometry",
            modifiers: "category_5_structural_components",
            structure: "category_5_structural_components",
            sheeting: "category_6_sheeting",
            pipe_rack: "category_7_pipe_rack_cable_tray",
            accessories: "category_8_accessories",
            crane: "category_9_crane_details",
            canopy: "category_10_canopy_details",
            mezzanine: "category_11_mezzanine_floor",
            additional: "category_14_additional_structure",
            design: "category_15_design_data",
            notes: "category_16_special_notes",
            quality: "category_17_quality_specifications",
            material_spec: "category_18_material_specification",
            makes: "category_19_material_description",
            client_scope: "category_20_client_responsibilities",
            marketing: "category_21_marketing_contact",
            existing: "category_22_existing_structure",
            staad: "staad_pro_mapping",
        };
        if (root === "finish") {
            return section?.startsWith("surface_preparation")
                ? "category_12_surface_preparation"
                : "category_13_painting_details";
        }
        return categories[root];
    };
    const flatSources = [normalized];
    if (normalized.output && typeof normalized.output === "object" && !Array.isArray(normalized.output)) {
        flatSources.push(normalized.output);
    }
    const mergeMissing = (target, source) => {
        Object.entries(source).forEach(([key, value]) => {
            if (target[key] === undefined) target[key] = value;
            else if (target[key] && value && typeof target[key] === "object" && typeof value === "object" && !Array.isArray(target[key]) && !Array.isArray(value)) {
                mergeMissing(target[key], value);
            }
        });
        return target;
    };
    flatSources.forEach((source) => {
        Object.entries(source).forEach(([path, value]) => {
            if (!path.includes(".") || typeof value === "undefined") return;
            const category = categoryForPath(path);
            if (!category) return;
            const segments = path.split(".");
            let nested = {};
            let cursor = nested;
            segments.slice(1).forEach((segment, index, suffix) => {
                if (index === suffix.length - 1) cursor[segment] = value;
                else cursor = cursor[segment] = {};
            });
            const existingCategory = source[category] && typeof source[category] === "object" && !Array.isArray(source[category])
                ? source[category]
                : {};
            source[category] = mergeMissing(existingCategory, nested);
            delete source[path];
        });
    });
    if (normalized.output && typeof normalized.output === "object") {
        Object.entries(normalized.output).forEach(([key, value]) => {
            if (key.startsWith("category_") || key === "staad_pro_mapping") {
                const existingCategory = normalized[key] && typeof normalized[key] === "object" && !Array.isArray(normalized[key])
                    ? normalized[key]
                    : {};
                normalized[key] = mergeMissing(existingCategory, value && typeof value === "object" ? value : {});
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

