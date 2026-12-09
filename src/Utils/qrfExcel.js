import XLSX from "xlsx-js-style";
import { saveAs } from "file-saver";
import _ from "lodash";

// ==================== EXCEL STYLES ====================
// Color palette matching template.xlsx
const XL_STYLES = {
    // Red section header (like "General Data", "Building Description")
    sectionHeader: {
        font: { bold: true, sz: 12, color: { rgb: 'FFFFFFFF' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FFC00000' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: {
            top: { style: 'thin', color: { rgb: 'FFA0A0A0' } },
            bottom: { style: 'thin', color: { rgb: 'FFA0A0A0' } },
            left: { style: 'thin', color: { rgb: 'FFA0A0A0' } },
            right: { style: 'thin', color: { rgb: 'FFA0A0A0' } },
        },
    },
    // Pink sub-section header (like "Building Parameters", "Canopy")
    subHeader: {
        font: { bold: true, sz: 11, color: { rgb: 'FF000000' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FFFEDEE0' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: {
            top: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            bottom: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            left: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
        },
    },
    // Table header for object arrays
    tableHeader: {
        font: { bold: true, sz: 10, color: { rgb: 'FF374151' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FFF3F4F6' } },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: {
            top: { style: 'medium', color: { rgb: 'FF9CA3AF' } },
            bottom: { style: 'medium', color: { rgb: 'FF9CA3AF' } },
            left: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
        },
    },
    // Regular data cell
    cell: {
        font: { sz: 10, color: { rgb: 'FF1F2937' } },
        alignment: { vertical: 'center', wrapText: true },
        border: {
            top: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            bottom: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            left: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
        },
    },
    // Bold label cell (parameter names)
    labelCell: {
        font: { bold: true, sz: 10, color: { rgb: 'FF1F2937' } },
        alignment: { vertical: 'center', wrapText: true },
        border: {
            top: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            bottom: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            left: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { rgb: 'FFD1D5DB' } },
        },
    },
};

const CATEGORY_LABELS = {
    'category_1_header_metadata': 'Header Metadata',
    'category_2_client_project_info': 'Client & Project Info',
    'category_3_building_identification': 'Building Identification',
    'category_4_dimensions_geometry': 'Dimensions & Geometry',
    'category_5_structural_components': 'Structural Components',
    'category_6_sheeting': 'Sheeting',
    'category_7_pipe_rack_cable_tray': 'Pipe Rack / Cable Tray',
    'category_8_accessories': 'Accessories',
    'category_9_crane_details': 'Crane Details',
    'category_10_canopy_details': 'Canopy Details',
    'category_11_mezzanine_floor': 'Mezzanine Floor',
    'category_12_surface_preparation': 'Surface Preparation',
    'category_13_painting_details': 'Painting Details',
    'category_14_additional_structure': 'Additional Structure',
    'category_15_design_data': 'Design Data',
    'category_16_special_notes': 'Special Notes',
    'category_17_quality_specifications': 'Quality Specifications',
    'category_18_material_specification': 'Material Specification',
    'category_19_material_description': 'Material Description',
    'category_20_client_responsibilities': 'Client Responsibilities',
    'category_21_marketing_contact': 'Marketing Contact',
    'category_22_existing_structure': 'Existing Structure',
    'joint_coordinates': 'Joint Coordinates',
    'staad_pro_mapping': 'STAAD Pro Mapping',
    '_metadata': 'System Metadata',
};

const detectQRFFormat = (data) => {
    if (!data) return 'unknown';
    if (data.meta && data.sections) return 'legacy';
    const hasCategories = (obj) => obj && typeof obj === 'object' && Object.keys(obj).some(k => k.startsWith('category_'));
    if (hasCategories(data.output)) return 'categorized';
    if (hasCategories(data)) return 'categorized';
    return 'unknown';
};

const getCategorizedRoot = (data) => {
    const hasCategories = (obj) => obj && typeof obj === 'object' && Object.keys(obj).some(k => k.startsWith('category_'));
    if (hasCategories(data.output)) return data.output;
    if (hasCategories(data)) return data;
    return null;
};

const applyStylesToWorksheet = (ws, rowStyles, merges) => {
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    rowStyles.forEach((styleDef, rowIndex) => {
        if (!styleDef) return;
        if (typeof styleDef === 'string') {
            const style = XL_STYLES[styleDef];
            if (!style) return;
            for (let c = range.s.c; c <= range.e.c; c++) {
                const cellRef = XLSX.utils.encode_cell({ r: rowIndex, c });
                if (ws[cellRef]) ws[cellRef].s = style;
            }
        } else if (typeof styleDef === 'object') {
            Object.entries(styleDef).forEach(([colStr, styleKey]) => {
                const col = parseInt(colStr);
                const style = XL_STYLES[styleKey];
                if (!style) return;
                const cellRef = XLSX.utils.encode_cell({ r: rowIndex, c: col });
                if (ws[cellRef]) ws[cellRef].s = style;
            });
        }
    });
    // Apply merges
    if (merges && merges.length > 0) {
        ws['!merges'] = merges;
    }
};

// Helper to add a merge for A-H on a given row
const addMerge = (merges, rowIndex) => {
    merges.push({ s: { r: rowIndex, c: 0 }, e: { r: rowIndex, c: 7 } });
};

const exportCategorizedValue = (value, ws_data, rowStyles, merges, depth = 0) => {
    if (value === null || value === undefined) {
        ws_data.push(['N/A']);
        rowStyles.push('cell');
        return;
    }
    if (Array.isArray(value)) {
        if (value.length === 0) {
            ws_data.push(['Empty']);
            rowStyles.push('cell');
            return;
        }
        const isPrimitiveArray = value.every(v => typeof v !== 'object' || v === null);
        if (isPrimitiveArray) {
            value.forEach((v, i) => {
                ws_data.push([`Item ${i + 1}`, v]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            });
        } else {
            // Check if all items are flat objects (no nested objects/arrays)
            const allFlatObjects = value.every(item =>
                typeof item === 'object' && item !== null &&
                Object.values(item).every(v =>
                    v === null || typeof v !== 'object'
                )
            );

            if (allFlatObjects) {
                // Render as a proper table with headers — nested depth, don't hide
                const allKeys = [...new Set(value.flatMap(item => Object.keys(item)))];
                ws_data.push(allKeys.map(k => _.startCase(k)));
                rowStyles.push('tableHeader');
                value.forEach(item => {
                    ws_data.push(allKeys.map(k => item[k] ?? ''));
                    rowStyles.push('cell');
                });
            } else {
                // Mixed or nested objects — render as labeled groups
                value.forEach((item, index) => {
                    const rowIdx = ws_data.length;
                    ws_data.push([`Item ${index + 1}`]);
                    rowStyles.push('subHeader');
                    addMerge(merges, rowIdx);
                    if (typeof item === 'object' && item !== null) {
                        // Nested items: depth+1, don't hide
                        Object.entries(item).forEach(([k, v]) => {
                            if (Array.isArray(v) || (typeof v === 'object' && v !== null)) {
                                const subRowIdx = ws_data.length;
                                ws_data.push([_.startCase(k)]);
                                rowStyles.push('subHeader');
                                addMerge(merges, subRowIdx);
                                exportCategorizedValue(v, ws_data, rowStyles, merges, depth + 1);
                            } else {
                                ws_data.push([_.startCase(k), v]);
                                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                            }
                        });
                    } else {
                        ws_data.push(['', item]);
                        rowStyles.push('cell');
                    }
                    ws_data.push([]);
                    rowStyles.push(null);
                });
            }
        }
    } else if (typeof value === 'object') {
        const entries = Object.entries(value);
        entries.forEach(([key, val]) => {
            if (Array.isArray(val) || (typeof val === 'object' && val !== null)) {
                const rowIdx = ws_data.length;
                ws_data.push([_.startCase(key)]);
                rowStyles.push('subHeader');
                addMerge(merges, rowIdx);
                exportCategorizedValue(val, ws_data, rowStyles, merges, depth + 1);
                ws_data.push([]);
                rowStyles.push(null);
            } else {
                ws_data.push([_.startCase(key), val]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            }
        });
    } else {
        ws_data.push(['', value]);
        rowStyles.push('cell');
    }
};

export const generateExcel = (processData) => {
    if (!processData || !processData.process_json) {
        alert("No data available to generate Excel.");
        return;
    }

    if (processData.process_type === "qrf") {
        generateQRFExcel(processData);
    } else if (processData.process_type === "boq") {
        generateBOQExcel(processData);
    } else {
        alert("Unknown process type: " + processData.process_type);
    }
};


const generateQRFExcel = (qrfData) => {
    if (!qrfData || !qrfData.process_json) {
        alert("No QRF data available to generate Excel.");
        return;
    }

    const qrf = qrfData.process_json;
    const wb = XLSX.utils.book_new();
    const ws_data = [];
    const rowStyles = [];
    const merges = [];

    // No title row — start directly with content

    const format = detectQRFFormat(qrf);

    if (format === 'legacy') {
        const { meta, sections, Notes, MarketingContact } = qrf;

        if (meta) {
            const rowIdx = ws_data.length;
            ws_data.push(["Meta Information"]);
            rowStyles.push('sectionHeader');
            addMerge(merges, rowIdx);
            Object.entries(meta).forEach(([key, value]) => {
                ws_data.push([_.startCase(key), value]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            });
            ws_data.push([]);
            rowStyles.push(null);
        }

        if (sections) {
            Object.entries(sections).forEach(([sectionTitle, sectionItems]) => {
                const rowIdx = ws_data.length;
                ws_data.push([sectionTitle]);
                rowStyles.push('sectionHeader');
                addMerge(merges, rowIdx);
                if (Array.isArray(sectionItems)) {
                    if (sectionItems.length > 0) {
                        const keys = Object.keys(sectionItems[0]);
                        if (keys.length > 0) {
                            ws_data.push(keys.map(_.startCase));
                            rowStyles.push('tableHeader');
                            sectionItems.forEach(item => {
                                ws_data.push(keys.map(k => item[k] ?? ''));
                                rowStyles.push('cell');
                            });
                        }
                    }
                }
                ws_data.push([]);
                rowStyles.push(null);
            });
        }

        if (Notes && Array.isArray(Notes)) {
            const rowIdx = ws_data.length;
            ws_data.push(["Notes"]);
            rowStyles.push('sectionHeader');
            addMerge(merges, rowIdx);
            Notes.forEach((note, index) => {
                ws_data.push([`Note ${index + 1}`, note]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            });
            ws_data.push([]);
            rowStyles.push(null);
        }

        if (MarketingContact) {
            const rowIdx = ws_data.length;
            ws_data.push(["Marketing Contact"]);
            rowStyles.push('sectionHeader');
            addMerge(merges, rowIdx);
            ws_data.push([MarketingContact]);
            rowStyles.push('cell');
            ws_data.push([]);
            rowStyles.push(null);
        }
    } else if (format === 'categorized') {
        const root = getCategorizedRoot(qrf);
        const notes = qrf.Notes;

        if (root) {
            Object.entries(root).forEach(([categoryKey, categoryValue]) => {
                const label = CATEGORY_LABELS[categoryKey] || _.startCase(categoryKey);
                const rowIdx = ws_data.length;
                ws_data.push([label]);
                rowStyles.push('sectionHeader');
                addMerge(merges, rowIdx);
                exportCategorizedValue(categoryValue, ws_data, rowStyles, merges);
                ws_data.push([]);
                rowStyles.push(null);
            });
        }

        if (notes !== undefined) {
            const rowIdx = ws_data.length;
            ws_data.push(["Notes"]);
            rowStyles.push('sectionHeader');
            addMerge(merges, rowIdx);
            if (Array.isArray(notes)) {
                notes.forEach((note, index) => {
                    ws_data.push([`Note ${index + 1}`, note]);
                    rowStyles.push({ 0: 'labelCell', 1: 'cell' });
                });
            } else {
                ws_data.push([notes]);
                rowStyles.push('cell');
            }
            ws_data.push([]);
            rowStyles.push(null);
        }
    } else {
        const rowIdx = ws_data.length;
        ws_data.push(["Unknown QRF format - raw data export"]);
        rowStyles.push('sectionHeader');
        addMerge(merges, rowIdx);
        ws_data.push([JSON.stringify(qrf, null, 2)]);
        rowStyles.push('cell');
    }

    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    applyStylesToWorksheet(ws, rowStyles, merges);

    // Auto column widths — narrow for short values, wider for text
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    const colWidths = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
        let maxLen = 8;
        let allShort = true;
        for (let r = range.s.r; r <= range.e.r; r++) {
            const cellRef = XLSX.utils.encode_cell({ r, c });
            const cell = ws[cellRef];
            if (cell && cell.v !== undefined && cell.v !== null) {
                const str = String(cell.v);
                const len = str.length;
                if (len > maxLen) maxLen = len;
                if (len > 5) allShort = false;
            }
        }
        let width;
        if (allShort && maxLen <= 5) {
            width = Math.max(maxLen + 2, 10); // numbers / single letters
        } else if (maxLen <= 20) {
            width = maxLen + 4;
        } else {
            width = Math.min(maxLen + 2, 70);
        }
        colWidths.push({ wch: width });
    }
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, "QRF");

    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(
        new Blob([wbout], { type: "application/octet-stream" }),
        `QRF_${qrfData.process_id}.xlsx`
    );
};


const generateBOQExcel = (boqData) => {
    const boq = boqData.process_json;
    const { meta, sections, MarketingContact } = boq;

    const wb = XLSX.utils.book_new();
    const ws_data = [];
    const rowStyles = [];
    const merges = [];

    // No title row — start directly with content

    // Meta
    if (meta) {
        const rowIdx = ws_data.length;
        ws_data.push(["Project Information"]);
        rowStyles.push('sectionHeader');
        addMerge(merges, rowIdx);
        Object.entries(meta).forEach(([key, value]) => {
            ws_data.push([_.startCase(key), value]);
            rowStyles.push({ 0: 'labelCell', 1: 'cell' });
        });
        ws_data.push([]);
        rowStyles.push(null);
    }

    // Sections
    if (sections) {
        Object.entries(sections).forEach(([sectionName, sectionObj]) => {
            const rowIdx = ws_data.length;
            ws_data.push([sectionName]);
            rowStyles.push('sectionHeader');
            addMerge(merges, rowIdx);

            if (sectionObj.items && sectionObj.items.length > 0) {
                const headers = Object.keys(sectionObj.items[0]);
                ws_data.push(headers.map(_.startCase));
                rowStyles.push('tableHeader');

                sectionObj.items.forEach(item => {
                    ws_data.push(headers.map(h => item[h] ?? ''));
                    rowStyles.push('cell');
                });
            } else {
                ws_data.push(["No items"]);
                rowStyles.push('cell');
            }

            // Totals
            ws_data.push([]);
            rowStyles.push(null);
            if (sectionObj.grand_total_weight !== undefined) {
                ws_data.push(["Grand Total Weight", sectionObj.grand_total_weight]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            }
            if (sectionObj.grand_total_area !== undefined) {
                ws_data.push(["Grand Total Area", sectionObj.grand_total_area]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            }
            if (sectionObj.grand_unit_rate !== undefined) {
                ws_data.push(["Grand Unit Rate", sectionObj.grand_unit_rate]);
                rowStyles.push({ 0: 'labelCell', 1: 'cell' });
            }

            ws_data.push([]);
            rowStyles.push(null);
        });
    }

    // Marketing Contact
    if (MarketingContact) {
        const rowIdx = ws_data.length;
        ws_data.push(["Marketing Contact"]);
        rowStyles.push('sectionHeader');
        addMerge(merges, rowIdx);
        ws_data.push([MarketingContact]);
        rowStyles.push('cell');
        ws_data.push([]);
        rowStyles.push(null);
    }

    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    applyStylesToWorksheet(ws, rowStyles, merges);

    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    const colWidths = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
        let maxLen = 8;
        let allShort = true;
        for (let r = range.s.r; r <= range.e.r; r++) {
            const cellRef = XLSX.utils.encode_cell({ r, c });
            const cell = ws[cellRef];
            if (cell && cell.v !== undefined && cell.v !== null) {
                const str = String(cell.v);
                const len = str.length;
                if (len > maxLen) maxLen = len;
                if (len > 5) allShort = false;
            }
        }
        let width;
        if (allShort && maxLen <= 5) {
            width = Math.max(maxLen + 2, 10);
        } else if (maxLen <= 20) {
            width = maxLen + 4;
        } else {
            width = Math.min(maxLen + 2, 70);
        }
        colWidths.push({ wch: width });
    }
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, "BOQ");

    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(
        new Blob([wbout], { type: "application/octet-stream" }),
        `BOQ_${boqData.process_id}.xlsx`
    );
};


