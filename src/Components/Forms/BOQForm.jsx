import React from 'react';
import { FileDown, X } from 'lucide-react';

const Section = ({ title, data }) => {
    if (!data || !data.items || data.items.length === 0) {
        return null;
    }

    const headers = Object.keys(data.items[0]);

    return (
        <div className="tw-mb-6">
            <h3 className="tw-text-sm tw-font-semibold tw-text-slate-800 tw-mb-3">{title}</h3>
            <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-overflow-hidden">
                <div className="tw-overflow-x-auto">
                    <table className="tw-w-full tw-text-xs">
                        <thead>
                            <tr className="tw-border-b tw-border-slate-100 tw-bg-slate-50/30">
                                {headers.map(header => (
                                    <th key={header} className="tw-text-left tw-px-4 tw-py-2.5 tw-font-semibold tw-text-slate-500">{header}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="tw-divide-y tw-divide-slate-50">
                            {data.items.map((item, index) => (
                                <tr key={index} className="hover:tw-bg-slate-50/50 tw-transition">
                                    {headers.map(header => (
                                        <td key={header} className="tw-px-4 tw-py-3 tw-text-slate-700">{item[header]}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            {data.grand_total_weight !== undefined && (
                <p className="tw-mt-2 tw-text-xs tw-font-semibold tw-text-slate-700">Total Weight: {data.grand_total_weight.toFixed(2)} KG</p>
            )}
            {data.grand_total_area !== undefined && (
                <p className="tw-mt-1 tw-text-xs tw-font-semibold tw-text-slate-700">Total Area: {data.grand_total_area.toFixed(2)} m²</p>
            )}
        </div>
    );
};

const BOQForm = ({ initialData, onClose, onDownload }) => {
    if (!initialData) {
        return <p className="tw-p-4">Loading data...</p>;
    }

    const { meta, sections, MarketingContact } = initialData;

    return (
        <div className="tw-flex tw-flex-col tw-h-full tw-overflow-hidden">
            {/* Top Header */}
            <header className="tw-flex-shrink-0 tw-bg-white tw-border-b tw-border-slate-200 tw-px-6 tw-py-3 tw-flex tw-items-center tw-justify-between">
                <div className="tw-flex tw-items-center tw-gap-4">
                    <div className="tw-w-9 tw-h-9 tw-rounded-lg tw-bg-gradient-to-br tw-from-green-500 tw-to-green-700 tw-flex tw-items-center tw-justify-center tw-shadow-sm">
                        <svg className="tw-w-5 tw-h-5 tw-text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                    </div>
                    <div>
                        <h1 className="tw-text-sm tw-font-semibold tw-text-slate-900 tw-leading-tight">BOQ Review</h1>
                        <p className="tw-text-xs tw-text-slate-400 tw-mt-0.5">Bill of Quantities</p>
                    </div>
                </div>
                <div className="tw-flex tw-items-center tw-gap-2">
                    {onDownload && (
                        <button
                            type="button"
                            onClick={onDownload}
                            className="tw-inline-flex tw-items-center tw-gap-2 tw-px-3 tw-py-2 tw-text-xs tw-font-medium tw-text-white tw-bg-green-600 hover:tw-bg-green-700 tw-rounded-lg tw-transition tw-shadow-sm"
                        >
                            <FileDown size={14} /> Download Excel
                        </button>
                    )}
                    <button
                        onClick={onClose}
                        className="tw-ml-1 tw-p-2 tw-text-slate-400 hover:tw-text-slate-600 hover:tw-bg-slate-50 tw-rounded-lg tw-transition"
                    >
                        <X size={20} />
                    </button>
                </div>
            </header>

            {/* Content */}
            <main className="tw-flex-1 tw-overflow-y-auto tw-bg-slate-50">
                <div className="tw-max-w-5xl tw-mx-auto tw-p-6 tw-space-y-6">
                    {/* Meta Info */}
                    {meta && Object.keys(meta).length > 0 && (
                        <section>
                            <div className="tw-flex tw-items-center tw-justify-between tw-py-3 tw-mb-4 tw-border-b tw-border-slate-200">
                                <h2 className="tw-text-sm tw-font-semibold tw-text-slate-900">Project Information</h2>
                            </div>
                            <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-p-5">
                                <div className="tw-grid tw-grid-cols-3 tw-gap-x-6 tw-gap-y-4">
                                    {Object.entries(meta).map(([key, value]) => (
                                        <div key={key}>
                                            <label className="tw-block tw-text-xs tw-font-medium tw-text-slate-500 tw-mb-1.5">{key}</label>
                                            <div className="tw-px-3 tw-py-2 tw-text-xs tw-rounded-lg tw-border tw-border-slate-200 tw-bg-slate-50 tw-text-slate-700">
                                                {value || 'N/A'}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </section>
                    )}

                    {/* Sections */}
                    {sections && Object.entries(sections).map(([title, data]) => (
                        <section key={title}>
                            <div className="tw-flex tw-items-center tw-justify-between tw-py-3 tw-mb-4 tw-border-b tw-border-slate-200">
                                <h2 className="tw-text-sm tw-font-semibold tw-text-slate-900">{title}</h2>
                                {data.grand_total_weight !== undefined && (
                                    <span className="tw-px-2 tw-py-1 tw-rounded-md tw-bg-green-50 tw-text-green-700 tw-text-xs tw-font-mono tw-font-medium tw-border tw-border-green-100">
                                        {data.grand_total_weight.toFixed(2)} KG
                                    </span>
                                )}
                            </div>
                            <Section title="" data={data} />
                        </section>
                    ))}

                    {/* Marketing Contact */}
                    {MarketingContact && (
                        <section>
                            <div className="tw-flex tw-items-center tw-justify-between tw-py-3 tw-mb-4 tw-border-b tw-border-slate-200">
                                <h2 className="tw-text-sm tw-font-semibold tw-text-slate-900">Marketing Contact</h2>
                            </div>
                            <div className="tw-bg-white tw-rounded-xl tw-border tw-border-slate-200 tw-shadow-sm tw-p-5">
                                <p className="tw-text-sm tw-text-slate-700">{MarketingContact}</p>
                            </div>
                        </section>
                    )}
                </div>
            </main>
        </div>
    );
};

export default BOQForm;
