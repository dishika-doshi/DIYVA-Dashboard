import React, { useState, useEffect, useCallback, useRef } from 'react';
import _ from 'lodash';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import ViewChanges from '../Shared/ViewChanges';
import { regenerateQRF, deleteProcess } from '../../Services/projectApi';

// ==================== FORMAT DETECTION ====================

const detectFormat = (data) => {
    if (!data) return 'unknown';
    if (data.meta && data.sections) return 'legacy';
    const hasCategories = (obj) => obj && typeof obj === 'object' && Object.keys(obj).some(k => k.startsWith('category_'));
    if (hasCategories(data.output)) return 'categorized';
    if (hasCategories(data)) return 'categorized';
    return 'unknown';
};

// ==================== CATEGORY LABELS ====================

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
    'category_23_derived_geometry': 'Derived Geometry',
    'joint_coordinates': 'Joint Coordinates',
    'staad_pro_mapping': 'STAAD Pro Mapping',
    '_metadata': 'System Metadata',
};

const getCategoryLabel = (key) => {
    if (key === '__top_notes') return 'Notes';
    if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
    return _.startCase(key);
};

// ==================== VALIDATION HELPERS ====================

const isEmptyOrNA = (val) => {
    if (val === null || val === undefined) return true;
    if (typeof val === 'string' && (val.trim() === '' || val.trim().toUpperCase() === 'NA' || val.trim().toUpperCase() === 'N/A')) return true;
    return false;
};

const findAllEmptyInDimGeometry = (data) => {
    // Mandatory fields:
    // 1. ALL fields under Client & Project Info (category_2_client_project_info or legacy section)
    // 2. ONLY fields inside `areas[*]` under Dimensions & Geometry
    const isMandatoryPath = (path) => {
        const lower = path.toLowerCase();
        if (lower.includes('category_2_client_project_info') || lower.includes('client & project info')) return true;
        const isDimGeo = lower.includes('category_4_dimensions_geometry') || lower.includes('dimension') || lower.includes('geometry');
        return isDimGeo && lower.includes('areas[');
    };
    const paths = [];

    const walk = (obj, path) => {
        if (Array.isArray(obj)) {
            for (let i = 0; i < obj.length; i++) {
                walk(obj[i], `${path}[${i}]`);
            }
        } else if (obj && typeof obj === 'object') {
            for (const [key, val] of Object.entries(obj)) {
                walk(val, path ? `${path}.${key}` : key);
            }
        } else {
            if (isMandatoryPath(path) && isEmptyOrNA(obj)) paths.push(path);
        }
    };

    walk(data, '');
    return paths;
};

const flashEmptyCells = (paths) => {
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
    }, 100);
};

const QRFWarningModal = ({ open, onOk }) => {
    if (!open) return null;
    return (
        <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-[9999] tw-p-4">
            <div className="tw-bg-white tw-rounded-lg tw-shadow-xl tw-max-w-md tw-w-full tw-p-6">
                <div className="tw-flex tw-items-center tw-gap-3 tw-mb-4">
                    <div className="tw-w-10 tw-h-10 tw-rounded-full tw-bg-red-100 tw-flex tw-items-center tw-justify-center">
                        <svg className="tw-w-6 tw-h-6 tw-text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h3 className="tw-text-lg tw-font-semibold tw-text-gray-900">Warning!!!</h3>
                </div>
                <p className="tw-text-sm tw-text-gray-600 tw-mb-6">
                    Saving QRF without Building Dimension &amp; Geometry core components will fail further computations. Kindly fill-in the pending values
                </p>
                <div className="tw-flex tw-justify-end">
                    <button
                        onClick={onOk}
                        className="tw-px-4 tw-py-2 tw-bg-blue-600 hover:tw-bg-blue-700 tw-text-white tw-text-sm tw-font-medium tw-rounded-lg tw-transition"
                    >
                        OK
                    </button>
                </div>
            </div>
        </div>
    );
};

// ==================== LEGACY FORM ====================

const LegacyRenderField = ({ fieldKey, fieldValue, path, handleInputChange, readOnly, isChanged, originalValue }) => {
    const changedClass = isChanged ? 'tw-bg-yellow-50 tw-border-yellow-300' : '';
    const readOnlyClasses = readOnly
        ? 'tw-bg-slate-50 tw-border-slate-200 tw-text-slate-700'
        : 'tw-bg-white tw-border-slate-300 tw-text-slate-900 focus:tw-border-blue-500 focus:tw-ring-2 focus:tw-ring-blue-500/10';
    return (
        <div className="tw-mb-3">
            <label className="tw-block tw-text-xs tw-font-medium tw-text-slate-500 tw-mb-1.5">{_.startCase(fieldKey)}</label>
            <input
                type="text"
                value={fieldValue}
                onChange={e => handleInputChange(path, e.target.value)}
                readOnly={readOnly}
                data-qrf-path={path}
                className={`tw-w-full tw-px-3 tw-py-2 tw-text-xs tw-rounded-lg tw-border tw-transition focus:tw-outline-none ${readOnlyClasses} ${changedClass}`}
                title={isChanged ? `Previous value: ${originalValue}` : ''}
            />
        </div>
    );
};

const RegenerateModal = ({ open, onClose, onDelete, onDeleteAndRegenerate, onRegenerate, isRegenerating }) => {
    if (!open) return null;
    return (
        <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-[9999] tw-p-4">
            <div className="tw-bg-white tw-rounded-lg tw-shadow-xl tw-max-w-sm tw-w-full tw-p-6">
                <h3 className="tw-text-lg tw-font-semibold tw-text-gray-900 tw-mb-2">Options</h3>
                <p className="tw-text-sm tw-text-gray-600 tw-mb-6">Choose an action for this QRF.</p>
                <div className="tw-flex tw-flex-col tw-gap-3">
                    <button
                        onClick={onDelete}
                        disabled={isRegenerating}
                        className="tw-w-full tw-bg-gradient-to-r tw-from-red-600 tw-to-red-700 hover:tw-from-red-700 hover:tw-to-red-800 tw-text-white tw-font-medium tw-py-2 tw-px-4 tw-rounded tw-shadow hover:tw-shadow-md tw-transition tw-duration-200 tw-text-sm disabled:tw-opacity-50"
                    >
                        {isRegenerating ? 'Processing...' : 'Delete'}
                    </button>
                    <button
                        onClick={onDeleteAndRegenerate}
                        disabled={isRegenerating}
                        className="tw-w-full tw-bg-gradient-to-r tw-from-orange-500 tw-to-orange-600 hover:tw-from-orange-600 hover:tw-to-orange-700 tw-text-white tw-font-medium tw-py-2 tw-px-4 tw-rounded tw-shadow hover:tw-shadow-md tw-transition tw-duration-200 tw-text-sm disabled:tw-opacity-50"
                    >
                        {isRegenerating ? 'Processing...' : 'Delete & Regenerate'}
                    </button>
                    <button
                        onClick={onRegenerate}
                        disabled={isRegenerating}
                        className="tw-w-full tw-bg-gradient-to-r tw-from-gray-600 tw-to-gray-700 hover:tw-from-gray-700 hover:tw-to-gray-800 tw-text-white tw-font-medium tw-py-2 tw-px-4 tw-rounded tw-shadow hover:tw-shadow-md tw-transition tw-duration-200 tw-text-sm disabled:tw-opacity-50"
                    >
                        {isRegenerating ? 'Regenerating...' : 'Regenerate'}
                    </button>
                    <button
                        onClick={onClose}
                        disabled={isRegenerating}
                        className="tw-w-full tw-bg-white tw-text-gray-700 tw-border tw-border-gray-300 tw-font-medium tw-py-2 tw-px-4 tw-rounded tw-shadow hover:tw-bg-gray-50 tw-transition tw-duration-200 tw-text-sm disabled:tw-opacity-50"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

const LegacyQRFForm = ({ initialData, onSubmit, readOnly = false, selectedProcess, loadProcesses, onClose }) => {
    const token = localStorage.getItem("token");
    const [formData, setFormData] = useState(initialData || {});
    const [isRegenerating, setIsRegenerating] = useState(false);
    const [showRegenerateOptions, setShowRegenerateOptions] = useState(false);
    const [showWarning, setShowWarning] = useState(false);
    const [warningPaths, setWarningPaths] = useState([]);

    useEffect(() => {
        const merged = initialData ? _.cloneDeep(initialData) : {};
        // Merge field_mapping_rules into root level (backend puts categories 1-3 extracted data there)
        if (merged.field_mapping_rules && typeof merged.field_mapping_rules === 'object') {
            Object.entries(merged.field_mapping_rules).forEach(([key, value]) => {
                if (key.startsWith('category_') && value !== null && value !== undefined) {
                    merged[key] = value;
                }
            });
        }
        setFormData(merged);
    }, [initialData]);

    const handleInputChange = useCallback((path, value) => {
        setFormData(prev => {
            const newFormData = _.cloneDeep(prev);
            _.set(newFormData, path, value);
            return newFormData;
        });
    }, []);

    const isFieldChanged = (path) => {
        if (readOnly) {
            const originalValue = _.get(initialData, path);
            const currentValue = _.get(formData, path);
            return !_.isEqual(originalValue, currentValue);
        }
        return false;
    };

    const getOriginalValue = (path) => {
        return _.get(initialData, path, '');
    };

    const handleFormSubmit = (e, options = { approve: false }) => {
        e.preventDefault();
        if (options.approve) {
            const emptyPaths = findAllEmptyInDimGeometry(formData);
            if (emptyPaths.length > 0) {
                setWarningPaths(emptyPaths);
                setShowWarning(true);
                return;
            }
        }
        onSubmit(formData, options);
    };

    const handleRegenerateOnly = async () => {
        setIsRegenerating(true);
        try {
            await regenerateQRF(token, selectedProcess.process_id, selectedProcess.project_id, formData);
            await loadProcesses();
            onClose();
        } catch (error) {
            console.error("Failed to regenerate QRF:", error);
        } finally {
            setIsRegenerating(false);
        }
    };

    const handleDeleteAndRegenerate = async () => {
        setIsRegenerating(true);
        try {
            await deleteProcess(token, selectedProcess.project_id, selectedProcess.process_id);
            await regenerateQRF(token, selectedProcess.process_id, selectedProcess.project_id, formData);
            await loadProcesses();
            onClose();
        } catch (error) {
            console.error("Failed to delete and regenerate QRF:", error);
        } finally {
            setIsRegenerating(false);
        }
    };

    const handleDeleteOnly = async () => {
        setIsRegenerating(true);
        try {
            await deleteProcess(token, selectedProcess.project_id, selectedProcess.process_id);
            await loadProcesses();
            onClose();
        } catch (error) {
            console.error("Failed to delete QRF:", error);
        } finally {
            setIsRegenerating(false);
        }
    };

    if (_.isEmpty(formData)) {
        return <div className="tw-p-2">Loading form data...</div>;
    }

    const { meta, sections, Notes, MarketingContact } = formData;

    return (
        <div className="tw-flex tw-flex-col tw-h-full tw-overflow-hidden">
            {/* Top Header */}
            <header className="tw-flex-shrink-0 tw-bg-white tw-border-b tw-border-slate-200 tw-px-6 tw-py-3 tw-flex tw-items-center tw-justify-between">
                <div className="tw-flex tw-items-center tw-gap-4">
                    <div className="tw-w-9 tw-h-9 tw-rounded-lg tw-bg-gradient-to-br tw-from-blue-500 tw-to-blue-700 tw-flex tw-items-center tw-justify-center tw-shadow-sm">
                        <svg className="tw-w-5 tw-h-5 tw-text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                    </div>
                    <div>
                        <h1 className="tw-text-sm tw-font-semibold tw-text-slate-900 tw-leading-tight">QRF Review Form</h1>
                        <p className="tw-text-xs tw-text-slate-400 tw-mt-0.5">{selectedProcess?.project_id || ''} · {selectedProcess?.process_type?.toUpperCase() || 'QRF'}</p>
                    </div>
                </div>
                <div className="tw-flex tw-items-center tw-gap-2">
                    {!readOnly && (
                        <>
                            <button
                                type="button"
                                onClick={(e) => handleFormSubmit(e, { approve: true })}
                                className="tw-inline-flex tw-items-center tw-gap-2 tw-px-3 tw-py-2 tw-text-xs tw-font-medium tw-text-white tw-bg-blue-600 hover:tw-bg-blue-700 tw-rounded-lg tw-transition tw-shadow-sm"
                            >
                                <svg className="tw-w-4 tw-h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Save & Approve
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowRegenerateOptions(true)}
                                disabled={isRegenerating}
                                className="tw-inline-flex tw-items-center tw-gap-2 tw-px-3 tw-py-2 tw-text-xs tw-font-medium tw-text-white tw-bg-slate-600 hover:tw-bg-slate-700 tw-rounded-lg tw-transition tw-shadow-sm disabled:tw-opacity-50"
                            >
                                {isRegenerating ? 'Processing...' : 'Options'}
                            </button>
                        </>
                    )}
                    <button
                        onClick={onClose}
                        className="tw-ml-1 tw-p-2 tw-text-slate-400 hover:tw-text-slate-600 hover:tw-bg-slate-50 tw-rounded-lg tw-transition"
                    >
                        <svg className="tw-w-5 tw-h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            </header>

            <main className="tw-flex-1 tw-overflow-y-auto tw-bg-slate-50">
                <div className="tw-max-w-5xl tw-mx-auto tw-p-6 tw-space-y-6">
                    <form onSubmit={(e) => handleFormSubmit(e)} className="tw-space-y-6">
                        {/* Meta Section */}
                        {meta && (
                            <section>
                                <div className="tw-flex tw-items-center tw-justify-between tw-py-3 tw-mb-4 tw-border-b tw-border-slate-200">
                                    <div className="tw-flex tw-items-center tw-gap-3">
                                        <div className="tw-w-8 tw-h-8 tw-rounded-md tw-bg-blue-50 tw-border tw-border-blue-200 tw-flex tw-items-center tw-justify-center">
                                            <svg className="tw-w-4 tw-h-4 tw-text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div>
                                        <h2 className="tw-text-sm tw-font-semibold tw-text-slate-900">Meta Information</h2>
                                    </div>
                                    <span className="tw-px-2 tw-py-1 tw-rounded-md tw-bg-blue-50 tw-text-blue-700 tw-text-xs tw-font-mono tw-font-medium tw-border tw-border-blue-100">{Object.keys(meta).length} fields</span>
                                </div>
                                <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-p-5">
                                    <div className="tw-grid tw-grid-cols-3 tw-gap-x-6 tw-gap-y-4">
                                        {Object.entries(meta).map(([key, value]) => (
                                            <LegacyRenderField
                                                key={key}
                                                fieldKey={key}
                                                fieldValue={value}
                                                path={`meta.${key}`}
                                                handleInputChange={handleInputChange}
                                                readOnly={readOnly}
                                                isChanged={isFieldChanged(`meta.${key}`)}
                                                originalValue={getOriginalValue(`meta.${key}`)}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Sections */}
                        {sections && Object.entries(sections).map(([sectionTitle, sectionItems]) => (
                            <section key={sectionTitle}>
                                <div className="tw-flex tw-items-center tw-justify-between tw-py-3 tw-mb-4 tw-border-b tw-border-slate-200">
                                    <div className="tw-flex tw-items-center tw-gap-3">
                                        <div className="tw-w-8 tw-h-8 tw-rounded-md tw-bg-blue-50 tw-border tw-border-blue-200 tw-flex tw-items-center tw-justify-center">
                                            <svg className="tw-w-4 tw-h-4 tw-text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                                            </svg>
                                        </div>
                                        <h2 className="tw-text-sm tw-font-semibold tw-text-slate-900">{sectionTitle}</h2>
                                    </div>
                                </div>
                                <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-overflow-hidden">
                                    <div className="tw-overflow-x-auto">
                                        <table className="tw-w-full tw-text-xs">
                                            <thead>
                                                <tr className="tw-border-b tw-border-slate-100 tw-bg-slate-50/30">
                                                    <th className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500 tw-w-16">SL No</th>
                                                    <th className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500">Description</th>
                                                    <th className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500">Details</th>
                                                </tr>
                                            </thead>
                                            <tbody className="tw-divide-y tw-divide-slate-50">
                                                {Array.isArray(sectionItems) && sectionItems.map((item, index) => (
                                                    <tr key={item.slNo || index} className="hover:tw-bg-slate-50/50 tw-transition">
                                                        <td className="tw-px-4 tw-py-3 tw-text-slate-700 tw-font-medium tw-text-center">{item.slNo}</td>
                                                        <td className="tw-px-4 tw-py-3 tw-text-slate-700 tw-font-medium tw-break-words">{item.desc}</td>
                                                        <td className="tw-px-4 tw-py-3">
                                                            <input
                                                                type="text"
                                                                value={item.details}
                                                                onChange={e => handleInputChange(`sections['${sectionTitle}'][${index}].details`, e.target.value)}
                                                                readOnly={readOnly}
                                                                data-qrf-path={`sections['${sectionTitle}'][${index}].details`}
                                                                className={`tw-w-full tw-px-3 tw-py-2 tw-text-xs tw-rounded-lg tw-border tw-transition focus:tw-outline-none ${readOnly ? 'tw-bg-slate-50 tw-border-slate-200 tw-text-slate-700' : 'tw-bg-white tw-border-slate-300 tw-text-slate-900 focus:tw-border-blue-500 focus:tw-ring-2 focus:tw-ring-blue-500/10'} ${isFieldChanged(`sections['${sectionTitle}'][${index}].details`) ? 'tw-bg-yellow-50 tw-border-yellow-300' : ''}`}
                                                                title={isFieldChanged(`sections['${sectionTitle}'][${index}].details`) ? `Previous: ${getOriginalValue(`sections['${sectionTitle}'][${index}].details`)}` : ''}
                                                            />
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </section>
                        ))}

                        {/* Notes Section */}
                        {Notes && Array.isArray(Notes) && (
                            <section>
                                <div className="tw-flex tw-items-center tw-justify-between tw-py-3 tw-mb-4 tw-border-b tw-border-slate-200">
                                    <div className="tw-flex tw-items-center tw-gap-3">
                                        <div className="tw-w-8 tw-h-8 tw-rounded-md tw-bg-blue-50 tw-border tw-border-blue-200 tw-flex tw-items-center tw-justify-center">
                                            <svg className="tw-w-4 tw-h-4 tw-text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                            </svg>
                                        </div>
                                        <h2 className="tw-text-sm tw-font-semibold tw-text-slate-900">Notes</h2>
                                    </div>
                                </div>
                                <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-divide-y tw-divide-slate-50">
                                    {Notes.map((note, index) => (
                                        <div key={index} className="tw-px-5 tw-py-3 tw-flex tw-items-start tw-gap-3 group hover:tw-bg-slate-50/30 tw-transition">
                                            <span className="tw-flex-shrink-0 tw-w-5 tw-h-5 tw-rounded-full tw-bg-blue-100 tw-text-blue-700 tw-flex tw-items-center tw-justify-center tw-text-[10px] tw-font-bold">{index + 1}</span>
                                            <textarea
                                                value={note}
                                                onChange={(e) => handleInputChange(`Notes[${index}]`, e.target.value)}
                                                readOnly={readOnly}
                                                rows={3}
                                                className={`tw-flex-1 tw-border tw-border-slate-300 tw-rounded-lg tw-px-3 tw-py-2 tw-text-xs focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-500/10 focus:tw-border-blue-500 tw-transition ${readOnly ? 'tw-bg-slate-50 tw-text-slate-700' : 'tw-bg-white tw-text-slate-900'}`}
                                            />
                                        </div>
                                    ))}
                                    {!readOnly && (
                                        <div className="tw-px-5 tw-py-3">
                                            <button type="button" onClick={() => handleInputChange('Notes', [...Notes, ''])} className="tw-text-xs tw-text-blue-600 hover:tw-text-blue-800 tw-font-medium tw-flex tw-items-center tw-gap-1.5 tw-transition">
                                                <Plus size={14} /> Add Note
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}

                        {/* Marketing Contact */}
                        {MarketingContact !== undefined && (
                            <section>
                                <div className="tw-flex tw-items-center tw-justify-between tw-py-3 tw-mb-4 tw-border-b tw-border-slate-200">
                                    <div className="tw-flex tw-items-center tw-gap-3">
                                        <div className="tw-w-8 tw-h-8 tw-rounded-md tw-bg-blue-50 tw-border tw-border-blue-200 tw-flex tw-items-center tw-justify-center">
                                            <svg className="tw-w-4 tw-h-4 tw-text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                            </svg>
                                        </div>
                                        <h2 className="tw-text-sm tw-font-semibold tw-text-slate-900">Marketing Contact</h2>
                                    </div>
                                </div>
                                <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-p-5">
                                    <LegacyRenderField
                                        fieldKey="Marketing Contact"
                                        fieldValue={MarketingContact}
                                        path="MarketingContact"
                                        handleInputChange={handleInputChange}
                                        readOnly={readOnly}
                                        isChanged={isFieldChanged('MarketingContact')}
                                        originalValue={getOriginalValue('MarketingContact')}
                                    />
                                </div>
                            </section>
                        )}

                        <RegenerateModal
                            open={showRegenerateOptions}
                            onClose={() => setShowRegenerateOptions(false)}
                            onDelete={handleDeleteOnly}
                            onDeleteAndRegenerate={handleDeleteAndRegenerate}
                            onRegenerate={handleRegenerateOnly}
                            isRegenerating={isRegenerating}
                        />
                        <QRFWarningModal
                            open={showWarning}
                            onOk={() => {
                                setShowWarning(false);
                                if (warningPaths.length > 0) flashEmptyCells(warningPaths);
                            }}
                            onClose={() => setShowWarning(false)}
                        />
                    </form>
                </div>
            </main>
        </div>
    );
};

// ==================== CATEGORIZED FORM ====================

const PrimitiveField = ({ value, path, onChange, readOnly, isFieldChanged, getOriginalValue }) => {
    const changed = value !== null && value !== undefined ? isFieldChanged(path) : false;
    const baseClasses = "tw-w-full tw-px-3 tw-py-2 tw-text-xs tw-rounded-lg tw-border tw-transition focus:tw-outline-none";
    const readOnlyClasses = readOnly
        ? 'tw-bg-slate-50 tw-border-slate-200 tw-text-slate-700'
        : 'tw-bg-white tw-border-slate-300 tw-text-slate-900 focus:tw-border-blue-500 focus:tw-ring-2 focus:tw-ring-blue-500/10';
    const changedClass = changed ? 'tw-bg-yellow-50 tw-border-yellow-300' : '';

    if (value === null || value === undefined) {
        if (readOnly) {
            return <span className="tw-text-slate-400 tw-text-xs">N/A</span>;
        }
        return (
            <input
                type="text"
                value=""
                onChange={e => onChange(path, e.target.value)}
                readOnly={readOnly}
                data-qrf-path={path}
                className={`${baseClasses} ${readOnlyClasses} ${changedClass}`}
                placeholder="Enter value..."
            />
        );
    }

    if (typeof value === 'boolean') {
        return (
            <select
                value={String(value)}
                onChange={e => onChange(path, e.target.value === 'true')}
                disabled={readOnly}
                data-qrf-path={path}
                className={`${baseClasses} ${readOnlyClasses} ${changedClass}`}
                title={changed ? `Previous: ${String(getOriginalValue(path))}` : ''}
            >
                <option value="true">Yes</option>
                <option value="false">No</option>
            </select>
        );
    }

    if (typeof value === 'number') {
        return (
            <input
                type="number"
                value={value}
                onChange={e => onChange(path, e.target.value === '' ? '' : Number(e.target.value))}
                readOnly={readOnly}
                data-qrf-path={path}
                className={`${baseClasses} ${readOnlyClasses} ${changedClass}`}
                title={changed ? `Previous: ${getOriginalValue(path)}` : ''}
            />
        );
    }

    return (
        <input
            type="text"
            value={value}
            onChange={e => onChange(path, e.target.value)}
            readOnly={readOnly}
            data-qrf-path={path}
            className={`${baseClasses} ${readOnlyClasses} ${changedClass}`}
            title={changed ? `Previous: ${getOriginalValue(path)}` : ''}
        />
    );
};

const StringArrayField = ({ value, path, onChange, readOnly }) => {
    const items = Array.isArray(value) ? value : [];

    const handleChange = (index, newVal) => {
        const newItems = [...items];
        newItems[index] = newVal;
        onChange(path, newItems);
    };

    const handleAdd = () => {
        onChange(path, [...items, '']);
    };

    const handleRemove = (index) => {
        onChange(path, items.filter((_, i) => i !== index));
    };

    return (
        <div className="tw-divide-y tw-divide-slate-50">
            {items.map((item, index) => (
                <div key={index} className="tw-px-5 tw-py-3 tw-flex tw-items-start tw-gap-3 group hover:tw-bg-slate-50/30 tw-transition">
                    <span className="tw-flex-shrink-0 tw-w-5 tw-h-5 tw-rounded-full tw-bg-blue-100 tw-text-blue-700 tw-flex tw-items-center tw-justify-center tw-text-[10px] tw-font-bold">{index + 1}</span>
                    <textarea
                        value={item}
                        onChange={e => handleChange(index, e.target.value)}
                        readOnly={readOnly}
                        rows={2}
                        className={`tw-flex-1 tw-border tw-border-slate-300 tw-rounded-lg tw-px-3 tw-py-2 tw-text-xs focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-500/10 focus:tw-border-blue-500 tw-transition ${readOnly ? 'tw-bg-slate-50 tw-text-slate-700' : 'tw-bg-white tw-text-slate-900'}`}
                    />
                    {!readOnly && (
                        <button
                            type="button"
                            onClick={() => handleRemove(index)}
                            className="tw-flex-shrink-0 tw-p-1 tw-text-red-400 hover:tw-text-red-600 hover:tw-bg-red-50 tw-rounded tw-opacity-0 group-hover:tw-opacity-100 tw-transition"
                            title="Remove"
                        >
                            <Trash2 size={14} />
                        </button>
                    )}
                </div>
            ))}
            {!readOnly && (
                <div className="tw-px-5 tw-py-3">
                    <button
                        type="button"
                        onClick={handleAdd}
                        className="tw-text-xs tw-text-blue-600 hover:tw-text-blue-800 tw-font-medium tw-flex tw-items-center tw-gap-1.5 tw-transition"
                    >
                        <Plus size={14} /> Add Note
                    </button>
                </div>
            )}
            {items.length === 0 && <span className="tw-text-slate-400 tw-text-xs tw-px-5 tw-py-3">No items</span>}
        </div>
    );
};

const ObjectArrayField = ({ value, path, onChange, readOnly, isFieldChanged, getOriginalValue }) => {
    const items = Array.isArray(value) ? value : [];

    if (items.length === 0) {
        return (
            <div className="tw-flex tw-items-center tw-gap-2">
                <span className="tw-text-slate-400 tw-text-sm">Empty</span>
                {!readOnly && (
                    <button
                        type="button"
                        onClick={() => onChange(path, [{}])}
                        className="tw-text-sm tw-text-blue-600 hover:tw-underline"
                    >
                        + Add Item
                    </button>
                )}
            </div>
        );
    }

    const allKeys = [...new Set(items.flatMap(item => Object.keys(item)))];
    const isComplex = items.some(item =>
        Object.values(item).some(v => v !== null && typeof v === 'object')
    );

    // Create template matching types from first item
    const createTemplate = () => {
        const firstItem = items[0] || {};
        return Object.fromEntries(allKeys.map(k => {
            const sample = firstItem[k];
            if (Array.isArray(sample)) return [k, []];
            if (sample !== null && typeof sample === 'object') return [k, {}];
            return [k, ''];
        }));
    };

    // Heuristic: table for few columns (≤5), cards for many columns or complex objects
    const useTable = !isComplex && allKeys.length <= 5;

    // Determine grid density for cards based on field count
    const getGridCols = () => {
        if (allKeys.length <= 4) return 'tw-grid-cols-2';
        if (allKeys.length <= 9) return 'tw-grid-cols-3';
        return 'tw-grid-cols-4';
    };

    if (useTable) {
        return (
            <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-overflow-hidden">
                <div className="tw-overflow-x-auto">
                    <table className="tw-w-full tw-text-xs">
                        <thead>
                            <tr className="tw-border-b tw-border-slate-100 tw-bg-slate-50/30">
                                {allKeys.map(key => (
                                    <th key={key} className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500">{_.startCase(key)}</th>
                                ))}
                                {!readOnly && <th className="tw-w-16"></th>}
                            </tr>
                        </thead>
                        <tbody className="tw-divide-y tw-divide-slate-50">
                            {items.map((item, rowIndex) => (
                                <tr key={rowIndex} className="hover:tw-bg-slate-50/50 tw-transition">
                                    {allKeys.map(key => (
                                        <td key={key} className="tw-px-4 tw-py-3">
                                            <PrimitiveField
                                                value={item[key]}
                                                path={`${path}[${rowIndex}].${key}`}
                                                onChange={onChange}
                                                readOnly={readOnly}
                                                isFieldChanged={isFieldChanged}
                                                getOriginalValue={getOriginalValue}
                                            />
                                        </td>
                                    ))}
                                    {!readOnly && (
                                        <td className="tw-px-4 tw-py-3">
                                            <button
                                                type="button"
                                                onClick={() => onChange(path, items.filter((_, i) => i !== rowIndex))}
                                                className="tw-p-1 tw-text-red-400 hover:tw-text-red-600 hover:tw-bg-red-50 tw-rounded tw-transition"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {!readOnly && (
                    <div className="tw-px-5 tw-py-3 tw-border-t tw-border-slate-100">
                        <button
                            type="button"
                            onClick={() => onChange(path, [...items, createTemplate()])}
                            className="tw-text-xs tw-text-blue-600 hover:tw-text-blue-800 tw-font-medium tw-flex tw-items-center tw-gap-1.5 tw-transition"
                        >
                            <Plus size={14} /> Add Row
                        </button>
                    </div>
                )}
            </div>
        );
    }

    // Card layout for many-column flat objects or complex objects
    const gridCols = getGridCols();
    return (
        <div className="tw-space-y-3">
            {items.map((item, index) => (
                <div key={index} className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-p-4">
                    <div className="tw-flex tw-justify-between tw-items-center tw-mb-3">
                        <span className="tw-text-xs tw-font-mono tw-font-semibold tw-text-blue-600 tw-bg-blue-50 tw-px-2 tw-py-0.5 tw-rounded">#{index + 1}</span>
                        {!readOnly && (
                            <button
                                type="button"
                                onClick={() => onChange(path, items.filter((_, i) => i !== index))}
                                className="tw-p-1.5 tw-text-red-400 hover:tw-text-red-600 hover:tw-bg-red-50 tw-rounded-md tw-transition"
                            >
                                <Trash2 size={14} />
                            </button>
                        )}
                    </div>
                    {isComplex ? (
                        <RecursiveFieldRenderer
                            value={item}
                            path={`${path}[${index}]`}
                            onChange={onChange}
                            readOnly={readOnly}
                            isFieldChanged={isFieldChanged}
                            getOriginalValue={getOriginalValue}
                            depth={1}
                        />
                    ) : (
                        <div className={`tw-grid ${gridCols} tw-gap-x-3 tw-gap-y-3`}>
                            {allKeys.map(key => (
                                <div key={key}>
                                    <label className="tw-block tw-text-[10px] tw-font-medium tw-text-slate-400 tw-uppercase tw-mb-1 tw-truncate" title={_.startCase(key)}>
                                        {_.startCase(key)}
                                    </label>
                                    <PrimitiveField
                                        value={item[key]}
                                        path={`${path}[${index}].${key}`}
                                        onChange={onChange}
                                        readOnly={readOnly}
                                        isFieldChanged={isFieldChanged}
                                        getOriginalValue={getOriginalValue}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ))}
            {!readOnly && (
                <button
                    type="button"
                    onClick={() => onChange(path, [...items, createTemplate()])}
                    className="tw-text-xs tw-text-blue-600 hover:tw-text-blue-800 tw-font-medium tw-flex tw-items-center tw-gap-1.5 tw-transition"
                >
                    <Plus size={14} /> Add Item
                </button>
            )}
        </div>
    );
};

const RecursiveFieldRenderer = ({ value, path, onChange, readOnly, isFieldChanged, getOriginalValue, depth = 0 }) => {
    if (value === null || value === undefined) {
        if (readOnly) {
            return <span className="tw-text-gray-400 tw-text-sm">N/A</span>;
        }
        return (
            <PrimitiveField
                value=""
                path={path}
                onChange={onChange}
                readOnly={readOnly}
                isFieldChanged={isFieldChanged}
                getOriginalValue={getOriginalValue}
            />
        );
    }

    if (typeof value !== 'object') {
        return (
            <PrimitiveField
                value={value}
                path={path}
                onChange={onChange}
                readOnly={readOnly}
                isFieldChanged={isFieldChanged}
                getOriginalValue={getOriginalValue}
            />
        );
    }

    if (Array.isArray(value)) {
        if (value.length === 0) {
            return (
                <div className="tw-flex tw-items-center tw-gap-2">
                    <span className="tw-text-gray-400 tw-text-sm">Empty</span>
                    {!readOnly && (
                        <button
                            type="button"
                            onClick={() => onChange(path, [''])}
                            className="tw-text-sm tw-text-blue-600 hover:tw-underline"
                        >
                            + Add
                        </button>
                    )}
                </div>
            );
        }

        if (typeof value[0] === 'string') {
            return (
                <StringArrayField
                    value={value}
                    path={path}
                    onChange={onChange}
                    readOnly={readOnly}
                />
            );
        }

        if (typeof value[0] === 'object') {
            return (
                <ObjectArrayField
                    value={value}
                    path={path}
                    onChange={onChange}
                    readOnly={readOnly}
                    isFieldChanged={isFieldChanged}
                    getOriginalValue={getOriginalValue}
                />
            );
        }

        // Array of primitives (numbers, booleans)
        return (
            <div className="tw-flex tw-flex-wrap tw-gap-2">
                {value.map((item, index) => (
                    <div key={index} className="tw-flex tw-items-center tw-gap-1">
                        <PrimitiveField
                            value={item}
                            path={`${path}[${index}]`}
                            onChange={onChange}
                            readOnly={readOnly}
                            isFieldChanged={isFieldChanged}
                            getOriginalValue={getOriginalValue}
                        />
                        {!readOnly && (
                            <button
                                type="button"
                                onClick={() => onChange(path, value.filter((_, i) => i !== index))}
                                className="tw-text-red-500 hover:tw-text-red-700"
                            >
                                <Trash2 size={14} />
                            </button>
                        )}
                    </div>
                ))}
                {!readOnly && (
                    <button
                        type="button"
                        onClick={() => onChange(path, [...value, ''])}
                        className="tw-text-sm tw-text-blue-600 hover:tw-underline"
                    >
                        <Plus size={14} />
                    </button>
                )}
            </div>
        );
    }

    // Object
    const entries = Object.entries(value);
    if (entries.length === 0) {
        return <span className="tw-text-slate-400 tw-text-xs">Empty</span>;
    }

    const isFlat = entries.every(([, v]) => v === null || v === undefined || typeof v !== 'object');

    if (isFlat && depth === 0) {
        return (
            <div className="tw-grid tw-grid-cols-3 tw-gap-x-6 tw-gap-y-4">
                {entries.map(([key, val]) => (
                    <div key={key} className={val !== null && typeof val === 'string' && val.length > 50 ? 'tw-col-span-2' : ''}>
                        <label className="tw-block tw-text-xs tw-font-medium tw-text-slate-500 tw-mb-1.5">
                            {_.startCase(key)}
                        </label>
                        <PrimitiveField
                            value={val}
                            path={`${path}.${key}`}
                            onChange={onChange}
                            readOnly={readOnly}
                            isFieldChanged={isFieldChanged}
                            getOriginalValue={getOriginalValue}
                        />
                    </div>
                ))}
            </div>
        );
    }

    if (isFlat && depth > 0) {
        return (
            <div className="tw-grid tw-grid-cols-2 tw-gap-x-4 tw-gap-y-3">
                {entries.map(([key, val]) => (
                    <div key={key}>
                        <label className="tw-block tw-text-[10px] tw-font-medium tw-text-slate-400 tw-uppercase tw-mb-1">
                            {_.startCase(key)}
                        </label>
                        <PrimitiveField
                            value={val}
                            path={`${path}.${key}`}
                            onChange={onChange}
                            readOnly={readOnly}
                            isFieldChanged={isFieldChanged}
                            getOriginalValue={getOriginalValue}
                        />
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className={`tw-space-y-4 ${depth > 0 ? 'tw-pl-4 tw-border-l-2 tw-border-blue-200' : ''}`}>
            {entries.map(([key, val]) => (
                <div key={key}>
                    {depth > 0 ? (
                        <div className="tw-flex tw-items-center tw-gap-2 tw-mb-2">
                            <h4 className="tw-text-xs tw-font-semibold tw-text-slate-700">{_.startCase(key)}</h4>
                        </div>
                    ) : (
                        <label className="tw-block tw-text-xs tw-font-medium tw-text-slate-500 tw-mb-1.5">
                            {_.startCase(key)}
                        </label>
                    )}
                    <RecursiveFieldRenderer
                        value={val}
                        path={`${path}.${key}`}
                        onChange={onChange}
                        readOnly={readOnly}
                        isFieldChanged={isFieldChanged}
                        getOriginalValue={getOriginalValue}
                        depth={depth + 1}
                    />
                </div>
            ))}
        </div>
    );
};

const parseCoordinateValue = (v) => {
    if (v === null || v === undefined || v === '') return 0;
    const n = parseFloat(v);
    return Number.isNaN(n) ? 0 : n;
};

const formatCoordinate = (jointId, x, y, z) => `${jointId} (${x}, ${y}, ${z})`;

const jointIdNaturalCompare = (a, b) => {
    const numA = parseInt((a && a.match && a.match(/\d+/)) ? a.match(/\d+/)[0] : '0', 10);
    const numB = parseInt((b && b.match && b.match(/\d+/)) ? b.match(/\d+/)[0] : '0', 10);
    if (numA !== numB) return numA - numB;
    return String(a).localeCompare(String(b));
};

const buildCoordinateRows = (xz = [], xyz = []) => {
    const rowMap = new Map();
    xz.forEach((item) => {
        const id = item && item.joint_id ? item.joint_id : '';
        if (!id) return;
        rowMap.set(id, {
            location: item.description || '',
            jointId: id,
            x: parseCoordinateValue(item.x_m),
            y: 0,
            z: parseCoordinateValue(item.z_m),
        });
    });
    xyz.forEach((item) => {
        const rawId = item && item.joint_id ? item.joint_id : '';
        if (!rawId) return;
        const baseId = rawId.replace(/_B$/, '');
        const y = parseCoordinateValue(item.y_m);
        if (baseId !== rawId && rowMap.has(baseId)) {
            const row = rowMap.get(baseId);
            row.y = y;
            if (item.level) row.location = item.level;
        } else if (rowMap.has(rawId)) {
            const row = rowMap.get(rawId);
            row.y = y;
            if (item.level) row.location = item.level;
        } else {
            rowMap.set(rawId, {
                location: item.level || rawId,
                jointId: rawId,
                x: parseCoordinateValue(item.x_m),
                y,
                z: parseCoordinateValue(item.z_m),
            });
        }
    });
    return Array.from(rowMap.values()).sort((a, b) => jointIdNaturalCompare(a.jointId, b.jointId));
};

const JointCoordinatesRenderer = ({ data }) => {
    const rows = React.useMemo(
        () =>
            Array.isArray(data)
                ? data
                    .map((item) => ({
                        jointId: item.joint_id || '',
                        x: parseCoordinateValue(item.x),
                        y: parseCoordinateValue(item.y),
                        z: parseCoordinateValue(item.z),
                        location: item.description || '',
                    }))
                    .sort((a, b) => jointIdNaturalCompare(a.jointId, b.jointId))
                : [],
        [data]
    );
    if (rows.length === 0) return null;
    return (
        <div>
            <h4 className="tw-text-xs tw-font-semibold tw-text-slate-700 tw-mb-2">Joint Coordinates</h4>
            <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-overflow-hidden">
                <div className="tw-overflow-x-auto">
                    <table className="tw-w-full tw-text-xs">
                        <thead>
                            <tr className="tw-border-b tw-border-slate-100 tw-bg-slate-50/30">
                                <th className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500">Location</th>
                                <th className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500">Coordinate</th>
                            </tr>
                        </thead>
                        <tbody className="tw-divide-y tw-divide-slate-50">
                            {rows.map((row, idx) => (
                                <tr key={`${row.jointId}-${idx}`} className="hover:tw-bg-slate-50/50 tw-transition">
                                    <td className="tw-px-4 tw-py-3 tw-text-slate-700">{row.location}</td>
                                    <td className="tw-px-4 tw-py-3 tw-font-mono tw-text-slate-700">
                                        {formatCoordinate(row.jointId, row.x, row.y, row.z)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const DerivedGeometryRenderer = ({ data, pathPrefix, onChange, readOnly, isFieldChanged, getOriginalValue }) => {
    const { xz_joint_coordinates, xyz_joint_coordinates, ...rest } = data || {};
    const rows = React.useMemo(
        () => buildCoordinateRows(xz_joint_coordinates, xyz_joint_coordinates),
        [xz_joint_coordinates, xyz_joint_coordinates]
    );
    const hasCoords = Array.isArray(xz_joint_coordinates) || Array.isArray(xyz_joint_coordinates);
    return (
        <div className="tw-space-y-5">
            {hasCoords && (
                <div>
                    <h4 className="tw-text-xs tw-font-semibold tw-text-slate-700 tw-mb-2">Joint Coordinates</h4>
                    <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-overflow-hidden">
                        <div className="tw-overflow-x-auto">
                            <table className="tw-w-full tw-text-xs">
                                <thead>
                                    <tr className="tw-border-b tw-border-slate-100 tw-bg-slate-50/30">
                                        <th className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500">Location</th>
                                        <th className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500">Coordinate</th>
                                    </tr>
                                </thead>
                                <tbody className="tw-divide-y tw-divide-slate-50">
                                    {rows.map((row, idx) => (
                                        <tr key={`${row.jointId}-${idx}`} className="hover:tw-bg-slate-50/50 tw-transition">
                                            <td className="tw-px-4 tw-py-3 tw-text-slate-700">{row.location}</td>
                                            <td className="tw-px-4 tw-py-3 tw-font-mono tw-text-slate-700">
                                                {formatCoordinate(row.jointId, row.x, row.y, row.z)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {rows.length === 0 && (
                                <div className="tw-px-4 tw-py-3 tw-text-slate-400">No coordinate data</div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {Object.keys(rest).length > 0 && (
                <RecursiveFieldRenderer
                    value={rest}
                    path={pathPrefix}
                    onChange={onChange}
                    readOnly={readOnly}
                    isFieldChanged={isFieldChanged}
                    getOriginalValue={getOriginalValue}
                    depth={0}
                />
            )}
        </div>
    );
};

const CATEGORY_GROUPS = [
    { label: 'Project Overview', keys: ['category_1_header_metadata', 'category_2_client_project_info', 'category_3_building_identification', 'category_21_marketing_contact'] },
    { label: 'Dimensions & Structure', keys: ['category_4_dimensions_geometry', 'joint_coordinates', 'category_5_structural_components', 'category_9_crane_details', 'category_11_mezzanine_floor', 'category_23_derived_geometry'] },
    { label: 'Building Envelope', keys: ['category_6_sheeting', 'category_8_accessories', 'category_10_canopy_details'] },
    { label: 'Systems & MEP', keys: ['category_7_pipe_rack_cable_tray'] },
    { label: 'Finishes & Quality', keys: ['category_12_surface_preparation', 'category_13_painting_details', 'category_17_quality_specifications', 'category_18_material_specification'] },
    { label: 'Additional Info', keys: ['category_14_additional_structure', 'category_16_special_notes', 'category_20_client_responsibilities', 'category_22_existing_structure'] },
    { label: 'System & Technical', keys: ['category_15_design_data', '_metadata', 'staad_pro_mapping', 'hard_rule'] },
];

const getStatusBadge = (status) => {
    switch (status) {
        case 'pending_verification': return { text: 'Pending Review', className: 'tw-bg-amber-50 tw-text-amber-600 tw-border-amber-100' };
        case 'approved': return { text: 'Approved', className: 'tw-bg-green-50 tw-text-green-600 tw-border-green-100' };
        case 'submitted': return { text: 'Submitted', className: 'tw-bg-blue-50 tw-text-blue-600 tw-border-blue-100' };
        case 'processing': return { text: 'Processing', className: 'tw-bg-slate-100 tw-text-slate-600 tw-border-slate-200' };
        default: return { text: status || 'Unknown', className: 'tw-bg-slate-100 tw-text-slate-600 tw-border-slate-200' };
    }
};

const countFields = (obj) => {
    if (!obj || typeof obj !== 'object') return 0;
    if (Array.isArray(obj)) return obj.length;
    return Object.keys(obj).length;
};

const CategoryCard = ({ categoryKey, data, pathPrefix, onChange, readOnly, isFieldChanged, getOriginalValue }) => {
    const title = getCategoryLabel(categoryKey);
    const fieldCount = countFields(data);

    return (
        <section id={`cat-${categoryKey}`} className="tw-animate-fade-in">
            <div className="tw-flex tw-items-center tw-justify-between tw-py-3 tw-mb-4 tw-border-b tw-border-slate-200">
                <div className="tw-flex tw-items-center tw-gap-3">
                    <div className="tw-w-8 tw-h-8 tw-rounded-md tw-bg-blue-50 tw-border tw-border-blue-200 tw-flex tw-items-center tw-justify-center">
                        <svg className="tw-w-4 tw-h-4 tw-text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                        </svg>
                    </div>
                    <div>
                        <h2 className="tw-text-sm tw-font-semibold tw-text-slate-900">{title}</h2>
                    </div>
                </div>
                <span className="tw-px-2 tw-py-1 tw-rounded-md tw-bg-blue-50 tw-text-blue-700 tw-text-xs tw-font-mono tw-font-medium tw-border tw-border-blue-100">{fieldCount} fields</span>
            </div>

            <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm">
                <div className="tw-p-5">
                    {categoryKey === 'category_23_derived_geometry' ? (
                        <DerivedGeometryRenderer
                            data={data}
                            pathPrefix={pathPrefix}
                            onChange={onChange}
                            readOnly={readOnly}
                            isFieldChanged={isFieldChanged}
                            getOriginalValue={getOriginalValue}
                        />
                    ) : categoryKey === 'joint_coordinates' ? (
                        <JointCoordinatesRenderer data={data} />
                    ) : (
                        <RecursiveFieldRenderer
                            value={data}
                            path={pathPrefix}
                            onChange={onChange}
                            readOnly={readOnly}
                            isFieldChanged={isFieldChanged}
                            getOriginalValue={getOriginalValue}
                            depth={0}
                        />
                    )}
                </div>
            </div>
        </section>
    );
};

const CategorizedQRFForm = ({ initialData, onSubmit, readOnly = false, selectedProcess, loadProcesses, onClose, onDownload }) => {
    const token = localStorage.getItem("token");
    const [formData, setFormData] = useState(initialData || {});
    const [activeCategory, setActiveCategory] = useState(null);
    const [expandedGroups, setExpandedGroups] = useState(new Set());
    const [isRegenerating, setIsRegenerating] = useState(false);
    const [showRegenerateOptions, setShowRegenerateOptions] = useState(false);
    const [showWarning, setShowWarning] = useState(false);
    const [warningPaths, setWarningPaths] = useState([]);
    const contentRef = useRef(null);
    const activeCategoryRef = useRef(activeCategory);
    activeCategoryRef.current = activeCategory;

    useEffect(() => {
        const merged = initialData ? _.cloneDeep(initialData) : {};
        // Merge field_mapping_rules into root level (backend puts categories 1-3 extracted data there)
        if (merged.field_mapping_rules && typeof merged.field_mapping_rules === 'object') {
            Object.entries(merged.field_mapping_rules).forEach(([key, value]) => {
                if (key.startsWith('category_') && value !== null && value !== undefined) {
                    merged[key] = value;
                }
            });
        }
        setFormData(merged);
    }, [initialData]);

    useEffect(() => {
        const keys = getVisibleKeys();
        if (keys.length > 0 && !activeCategory) {
            setActiveCategory(keys[0]);
            const firstGroup = CATEGORY_GROUPS.find(g => g.keys.includes(keys[0]));
            if (firstGroup) {
                setExpandedGroups(new Set([firstGroup.label]));
            }
        }
    }, [initialData]); // eslint-disable-line react-hooks/exhaustive-deps

    // Scroll spy: update active category on scroll
    useEffect(() => {
        const container = contentRef.current;
        if (!container) return;

        const handleScroll = () => {
            const keys = getVisibleKeys();
            const containerTop = container.getBoundingClientRect().top;
            let bestKey = null;
            let bestDist = Infinity;

            keys.forEach(key => {
                const elId = key === '__top_notes' ? 'cat-Notes' : `cat-${key}`;
                const el = document.getElementById(elId);
                if (el) {
                    const dist = Math.abs(el.getBoundingClientRect().top - containerTop - 20);
                    if (dist < bestDist) {
                        bestDist = dist;
                        bestKey = key;
                    }
                }
            });

            if (bestKey && bestKey !== activeCategoryRef.current) {
                setActiveCategory(bestKey);
                const group = CATEGORY_GROUPS.find(g => g.keys.includes(bestKey));
                if (group) {
                    setExpandedGroups(prev => new Set([...prev, group.label]));
                }
            }
        };

        container.addEventListener('scroll', handleScroll, { passive: true });
        return () => container.removeEventListener('scroll', handleScroll);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleInputChange = useCallback((path, value) => {
        setFormData(prev => {
            const newFormData = _.cloneDeep(prev);
            _.set(newFormData, path, value);
            return newFormData;
        });
    }, []);

    const isFieldChanged = (path) => {
        if (readOnly) {
            const originalValue = _.get(initialData, path);
            const currentValue = _.get(formData, path);
            return !_.isEqual(originalValue, currentValue);
        }
        return false;
    };

    const getOriginalValue = (path) => {
        return _.get(initialData, path, '');
    };

    const handleFormSubmit = (e, options = { approve: false }) => {
        e.preventDefault();
        if (options.approve) {
            const emptyPaths = findAllEmptyInDimGeometry(formData);
            if (emptyPaths.length > 0) {
                setWarningPaths(emptyPaths);
                setShowWarning(true);
                return;
            }
        }
        onSubmit(formData, options);
    };

    const handleRegenerateOnly = async () => {
        setIsRegenerating(true);
        try {
            await regenerateQRF(token, selectedProcess.process_id, selectedProcess.project_id, formData);
            await loadProcesses();
            onClose();
        } catch (error) {
            console.error("Failed to regenerate QRF:", error);
        } finally {
            setIsRegenerating(false);
        }
    };

    const handleDeleteAndRegenerate = async () => {
        setIsRegenerating(true);
        try {
            await deleteProcess(token, selectedProcess.project_id, selectedProcess.process_id);
            await regenerateQRF(token, selectedProcess.process_id, selectedProcess.project_id, formData);
            await loadProcesses();
            onClose();
        } catch (error) {
            console.error("Failed to delete and regenerate QRF:", error);
        } finally {
            setIsRegenerating(false);
        }
    };

    const handleDeleteOnly = async () => {
        setIsRegenerating(true);
        try {
            await deleteProcess(token, selectedProcess.project_id, selectedProcess.process_id);
            await loadProcesses();
            onClose();
        } catch (error) {
            console.error("Failed to delete QRF:", error);
        } finally {
            setIsRegenerating(false);
        }
    };

    const getDataRoot = () => {
        const hasCategories = (obj) => obj && typeof obj === 'object' && Object.keys(obj).some(k => k.startsWith('category_'));
        if (hasCategories(formData.output)) {
            return { root: formData.output, prefix: 'output' };
        }
        return { root: formData, prefix: '' };
    };

    const getVisibleKeys = () => {
        const { root } = getDataRoot();
        const allKeys = new Set(Object.keys(root));
        const ordered = [];
        CATEGORY_GROUPS.forEach(group => {
            group.keys.forEach(k => {
                if (allKeys.has(k)) ordered.push(k);
            });
        });
        allKeys.forEach(k => {
            if (k !== 'Notes' && !ordered.includes(k)) ordered.push(k);
        });
        if (formData.Notes !== undefined) ordered.push('__top_notes');
        return ordered;
    };

    const scrollToCategory = (key) => {
        setActiveCategory(key);
        const el = document.getElementById(key === '__top_notes' ? 'cat-Notes' : `cat-${key}`);
        if (el && contentRef.current) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const toggleGroup = (groupLabel) => {
        setExpandedGroups(prev => {
            const next = new Set(prev);
            if (next.has(groupLabel)) {
                next.delete(groupLabel);
            } else {
                next.add(groupLabel);
            }
            return next;
        });
    };

    if (_.isEmpty(formData)) {
        return <div className="tw-p-4">Loading form data...</div>;
    }

    const { root, prefix } = getDataRoot();
    const keys = getVisibleKeys();
    const statusBadge = getStatusBadge(selectedProcess?.status);

    // Filter groups to only show those with visible keys
    const visibleGroups = CATEGORY_GROUPS.map(group => ({
        ...group,
        visibleKeys: group.keys.filter(k => keys.includes(k)),
    })).filter(g => g.visibleKeys.length > 0);

    return (
        <div className="tw-flex tw-flex-col tw-h-full tw-overflow-hidden">
            {/* Top Header */}
            <header className="tw-flex-shrink-0 tw-bg-white tw-border-b tw-border-slate-200 tw-px-6 tw-py-3 tw-flex tw-items-center tw-justify-between">
                <div className="tw-flex tw-items-center tw-gap-4">
                    <div className="tw-w-9 tw-h-9 tw-rounded-lg tw-bg-gradient-to-br tw-from-blue-500 tw-to-blue-700 tw-flex tw-items-center tw-justify-center tw-shadow-sm">
                        <svg className="tw-w-5 tw-h-5 tw-text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                    </div>
                    <div>
                        <h1 className="tw-text-sm tw-font-semibold tw-text-slate-900 tw-leading-tight">QRF Review Form</h1>
                        <p className="tw-text-xs tw-text-slate-400 tw-mt-0.5">{selectedProcess?.project_id || ''} · {selectedProcess?.process_type?.toUpperCase() || 'QRF'}</p>
                    </div>
                    <span className={`tw-ml-2 tw-px-2 tw-py-0.5 tw-rounded-full tw-text-[10px] tw-font-semibold tw-uppercase tw-tracking-wider tw-border ${statusBadge.className}`}>
                        {statusBadge.text}
                    </span>
                </div>
                <div className="tw-flex tw-items-center tw-gap-2">
                    {onDownload && (
                        <button
                            onClick={() => onDownload(selectedProcess)}
                            className="tw-inline-flex tw-items-center tw-gap-2 tw-px-3 tw-py-2 tw-text-xs tw-font-medium tw-text-slate-600 tw-bg-slate-50 hover:tw-bg-slate-100 tw-rounded-lg tw-transition tw-border tw-border-slate-200"
                        >
                            <svg className="tw-w-4 tw-h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            Download
                        </button>
                    )}
                    {!readOnly && (
                        <>
                            <button
                                type="button"
                                onClick={(e) => handleFormSubmit(e, { approve: true })}
                                className="tw-inline-flex tw-items-center tw-gap-2 tw-px-3 tw-py-2 tw-text-xs tw-font-medium tw-text-white tw-bg-blue-600 hover:tw-bg-blue-700 tw-rounded-lg tw-transition tw-shadow-sm"
                            >
                                <svg className="tw-w-4 tw-h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Save & Approve
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowRegenerateOptions(true)}
                                disabled={isRegenerating}
                                className="tw-inline-flex tw-items-center tw-gap-2 tw-px-3 tw-py-2 tw-text-xs tw-font-medium tw-text-white tw-bg-slate-600 hover:tw-bg-slate-700 tw-rounded-lg tw-transition tw-shadow-sm disabled:tw-opacity-50"
                            >
                                {isRegenerating ? 'Processing...' : 'Options'}
                            </button>
                        </>
                    )}
                    <button
                        onClick={onClose}
                        className="tw-ml-1 tw-p-2 tw-text-slate-400 hover:tw-text-slate-600 hover:tw-bg-slate-50 tw-rounded-lg tw-transition"
                    >
                        <svg className="tw-w-5 tw-h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            </header>

            {/* Main Layout */}
            <div className="tw-flex-1 tw-flex tw-overflow-hidden">
                {/* Sidebar */}
                <aside className="tw-w-64 tw-bg-white tw-border-r tw-border-slate-200 tw-flex tw-flex-col tw-flex-shrink-0">
                    <div className="tw-p-3 tw-border-b tw-border-slate-100">
                        <div className="tw-relative">
                            <svg className="tw-w-4 tw-h-4 tw-absolute tw-left-3 tw-top-1/2 -tw-translate-y-1/2 tw-text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                placeholder="Find field or section..."
                                className="tw-w-full tw-pl-9 tw-pr-3 tw-py-2 tw-text-xs tw-bg-slate-50 tw-border tw-border-slate-200 tw-rounded-lg focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-500/20 focus:tw-border-blue-400 tw-transition"
                            />
                        </div>
                    </div>

                    <nav className="tw-flex-1 tw-overflow-y-auto tw-py-2">
                        {visibleGroups.map(group => {
                            const isExpanded = expandedGroups.has(group.label);
                            return (
                                <div key={group.label} className="tw-mb-1">
                                    <button
                                        type="button"
                                        onClick={() => toggleGroup(group.label)}
                                        className="tw-w-full tw-flex tw-items-center tw-justify-between tw-px-4 tw-py-2 tw-text-xs tw-font-semibold tw-text-slate-500 tw-uppercase tw-tracking-wider hover:tw-text-slate-700 tw-transition"
                                    >
                                        <span>{group.label}</span>
                                        <svg className={`tw-w-3 tw-h-3 tw-transition-transform ${isExpanded ? 'tw-rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                    {isExpanded && (
                                        <div className="tw-space-y-0.5">
                                            {group.visibleKeys.map(key => {
                                                const label = getCategoryLabel(key);
                                                const isActive = activeCategory === key;
                                                const keyFieldCount = countFields(root[key] || formData[key]);
                                                return (
                                                    <button
                                                        key={key}
                                                        type="button"
                                                        onClick={() => scrollToCategory(key)}
                                                        className={`tw-w-full tw-text-left tw-px-4 tw-py-2 tw-text-xs tw-flex tw-items-center tw-justify-between tw-transition ${isActive ? 'tw-bg-blue-50 tw-border-l-[3px] tw-border-l-blue-600 tw-text-blue-800 tw-font-semibold' : 'tw-border-l-[3px] tw-border-l-transparent tw-text-slate-600 hover:tw-bg-slate-50 hover:tw-text-slate-900'}`}
                                                    >
                                                        <span>{label}</span>
                                                        <span className={`tw-text-[10px] tw-px-1.5 tw-py-0.5 tw-rounded-full tw-font-semibold ${isActive ? 'tw-bg-blue-100 tw-text-blue-700' : 'tw-bg-slate-100 tw-text-slate-500'}`}>
                                                            {keyFieldCount}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </nav>

                    <div className="tw-p-3 tw-border-t tw-border-slate-100">
                        <div className="tw-flex tw-items-center tw-gap-2 tw-px-3 tw-py-2 tw-rounded-lg tw-bg-green-50 tw-border tw-border-green-100">
                            <div className="tw-w-2 tw-h-2 tw-rounded-full tw-bg-green-500"></div>
                            <span className="tw-text-xs tw-font-medium tw-text-green-600">Auto-saving enabled</span>
                        </div>
                    </div>
                </aside>

                {/* Content */}
                <main ref={contentRef} className="tw-flex-1 tw-overflow-y-auto tw-bg-slate-50">
                    <div className="tw-max-w-5xl tw-mx-auto tw-p-6 tw-space-y-6">
                        {keys.map(key => {
                            if (key === '__top_notes') {
                                return (
                                    <CategoryCard
                                        key={key}
                                        categoryKey="Notes"
                                        data={formData.Notes}
                                        pathPrefix="Notes"
                                        onChange={handleInputChange}
                                        readOnly={readOnly}
                                        isFieldChanged={isFieldChanged}
                                        getOriginalValue={getOriginalValue}
                                    />
                                );
                            }
                            return (
                                <CategoryCard
                                    key={key}
                                    categoryKey={key}
                                    data={root[key]}
                                    pathPrefix={prefix ? `${prefix}.${key}` : key}
                                    onChange={handleInputChange}
                                    readOnly={readOnly}
                                    isFieldChanged={isFieldChanged}
                                    getOriginalValue={getOriginalValue}
                                />
                            );
                        })}
                        <div className="tw-h-8"></div>
                    </div>
                </main>
            </div>
            <RegenerateModal
                open={showRegenerateOptions}
                onClose={() => setShowRegenerateOptions(false)}
                onDelete={handleDeleteOnly}
                onDeleteAndRegenerate={handleDeleteAndRegenerate}
                onRegenerate={handleRegenerateOnly}
                isRegenerating={isRegenerating}
            />
            <QRFWarningModal
                open={showWarning}
                onOk={() => {
                    setShowWarning(false);
                    if (warningPaths.length > 0) flashEmptyCells(warningPaths);
                }}
                onClose={() => setShowWarning(false)}
            />
        </div>
    );
};

// ==================== MAIN EXPORT ====================

const QRFForm = (props) => {
    const { initialData } = props;
    const format = detectFormat(initialData);

    if (format === 'legacy') {
        return <LegacyQRFForm {...props} />;
    }

    if (format === 'categorized') {
        return <CategorizedQRFForm {...props} />;
    }

    return (
        <div className="tw-h-full tw-flex tw-items-center tw-justify-center tw-p-4">
            <div className="tw-text-center">
                <p className="tw-text-red-600 tw-font-medium">Unknown QRF format</p>
                <p className="tw-text-gray-500 tw-text-sm tw-mt-1">Could not detect legacy or categorized structure.</p>
            </div>
        </div>
    );
};

export default QRFForm;
