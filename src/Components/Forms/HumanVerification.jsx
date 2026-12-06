// Old structure

// // src/Components/Forms/HumanVerification.jsx
// import React from 'react';
// import { X } from 'lucide-react';

// const HumanVerification = ({ changes, notes, onNoteChange, onConfirm, onCancel, creating, onBack }) => {
//     return (
//         <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-50">
//             <div className="tw-bg-white tw-rounded-lg tw-p-4 tw-w-full sm:tw-w-3/4 tw-max-w-3xl tw-shadow-lg tw-flex tw-flex-col tw-max-h-[90vh]">
//                 <div className="tw-flex tw-justify-between tw-items-center tw-mb-4">
//                     <h2 className="tw-text-lg tw-font-bold">Review Changes</h2>
//                     <button onClick={onCancel} className="tw-text-gray-500 hover:tw-text-gray-800">
//                         <X size={24} />
//                     </button>
//                 </div>
//                 <div className="tw-overflow-y-auto tw-pr-2 tw-flex-grow">
//                     {changes.length > 0 ? (
//                         changes.map((change, index) => (
//                             <div key={index} className="tw-mb-4 tw-p-2 tw-border tw-rounded">
//                                 <p className="tw-font-semibold tw-text-sm tw-break-all">{change.path}</p>
//                                 <div className="tw-grid tw-grid-cols-2 tw-gap-2 tw-text-xs">
//                                     <div className="tw-bg-red-50 tw-p-1 tw-rounded">
//                                         <p className="tw-font-bold">From:</p>
//                                         <pre className="tw-whitespace-pre-wrap tw-break-all">{JSON.stringify(change.from, null, 2)}</pre>
//                                     </div>
//                                     <div className="tw-bg-green-50 tw-p-1 tw-rounded">
//                                         <p className="tw-font-bold">To:</p>
//                                         <pre className="tw-whitespace-pre-wrap tw-break-all">{JSON.stringify(change.to, null, 2)}</pre>
//                                     </div>
//                                 </div>
//                                 <textarea
//                                     className="tw-w-full tw-mt-2 tw-p-1 tw-border tw-rounded tw-text-sm"
//                                     placeholder="Add a note for this change (min. 10 characters)"
//                                     value={notes[change.path] || ''}
//                                     onChange={(e) => onNoteChange(change.path, e.target.value)}
//                                 />
//                                 {notes[change.path]?.length > 0 && notes[change.path]?.length < 10 && (
//                                     <p className="tw-text-red-500 tw-text-xs">Note must be at least 10 characters long.</p>
//                                 )}
//                             </div>
//                         ))
//                     ) : (
//                         <p className="tw-text-center tw-text-gray-500">No changes detected.</p>
//                     )}
//                 </div>
//                 <div className="tw-flex tw-justify-end tw-gap-2 tw-mt-4 tw-flex-shrink-0">
//                     <button
//                         onClick={onBack}
//                         className="tw-px-3 tw-py-1 tw-bg-gray-200 tw-rounded tw-text-sm"
//                     >
//                         Back to Edit
//                     </button>
//                     <button
//                         onClick={onConfirm}
//                         disabled={changes.some(c => !notes[c.path] || notes[c.path].length < 10)}
//                         className="tw-px-3 tw-py-1 tw-bg-blue-600 tw-text-white tw-rounded tw-text-sm disabled:tw-bg-gray-400"
//                     >
//                         {creating ? 'Submitting...' : 'Confirm Changes'}
//                     </button>
//                 </div>
//             </div>
//         </div>
//     );
// };

// export default HumanVerification;






/******************************/
// new structure



import React from 'react';
import { X } from 'lucide-react';
import _ from 'lodash';

const HumanVerification = ({ changes, notes, onNoteChange, onConfirm, onCancel, creating, onBack, editedData, approveAfterSave }) => {

    const getChangeContext = (path) => {
        if (!path) return { readablePath: "Unknown change" };

        // Try to match a section item path, e.g., sections.Section Title[0].details
        const sectionMatch = path.match(/^sections\.(.+)\[(\d+)\]\.(.+)$/);
        if (sectionMatch) {
            const [, sectionTitle, index, field] = sectionMatch;
            // We need to access the data directly since lodash _.get doesn't handle keys with dots well in string paths
            const item = editedData?.sections?.[sectionTitle]?.[parseInt(index)];
            const description = item ? item.desc : `Item ${parseInt(index) + 1}`;
            return {
                readablePath: `${sectionTitle} / ${description} / ${_.startCase(field)}`,
            };
        }

        // Handle other simple paths by splitting and capitalizing
        const readable = path.split('.').map(part => _.startCase(part.replace(/\[(\d+)\]/, ' $1'))).join(' / ');
        return { readablePath: readable };
    };


    return (
        <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-999">
            <div className="tw-bg-white tw-rounded-lg tw-p-4 tw-w-full sm:tw-w-3/4 tw-max-w-3xl tw-shadow-lg tw-flex tw-flex-col tw-max-h-[90vh]">
                <div className="tw-flex tw-justify-between tw-items-center tw-mb-4">
                    <h2 className="tw-text-lg tw-font-bold">Review Changes</h2>
                    <button onClick={onCancel} className="tw-text-gray-500 hover:tw-text-gray-800">
                        <X size={24} />
                    </button>
                </div>
                <div className="tw-overflow-y-auto tw-pr-2 tw-flex-grow">
                    {changes.length > 0 ? (
                        changes.map((change, index) => {
                            const { readablePath } = getChangeContext(change.path);
                            return (
                                <div key={index} className="tw-mb-4 tw-p-2 tw-border tw-rounded">
                                    <p className="tw-font-semibold tw-text-sm tw-break-all">{readablePath}</p>
                                    <div className="tw-grid tw-grid-cols-2 tw-gap-2 tw-text-xs">
                                        <div className="tw-bg-red-50 tw-p-1 tw-rounded">
                                            <p className="tw-font-bold">From:</p>
                                            <pre className="tw-whitespace-pre-wrap tw-break-all">{JSON.stringify(change.from, null, 2)}</pre>
                                        </div>
                                        <div className="tw-bg-green-50 tw-p-1 tw-rounded">
                                            <p className="tw-font-bold">To:</p>
                                            <pre className="tw-whitespace-pre-wrap tw-break-all">{JSON.stringify(change.to, null, 2)}</pre>
                                        </div>
                                    </div>
                                    <textarea
                                        className="tw-w-full tw-mt-2 tw-p-1 tw-border tw-rounded tw-text-sm"
                                        placeholder="Add a note for this change (min. 10 characters)"
                                        value={notes[change.path] || ''}
                                        onChange={(e) => onNoteChange(change.path, e.target.value)}
                                    />
                                    {notes[change.path]?.length > 0 && notes[change.path]?.length < 10 && (
                                        <p className="tw-text-red-500 tw-text-xs">Note must be at least 10 characters long.</p>
                                    )}
                                </div>
                            );
                        })
                    ) : (
                        <p className="tw-text-center tw-text-gray-500">No changes detected.</p>
                    )}
                </div>
                <div className="tw-flex tw-justify-end tw-gap-2 tw-mt-4 tw-flex-shrink-0">
                    <button
                        onClick={onBack}
                        className="tw-px-3 tw-py-1 tw-bg-gray-200 tw-rounded tw-text-sm"
                    >
                        Back to Edit
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={changes.length === 0 ? !approveAfterSave : changes.some(c => !notes[c.path] || notes[c.path].length < 10)}
                        className="tw-px-3 tw-py-1 tw-bg-blue-600 tw-text-white tw-rounded tw-text-sm disabled:tw-bg-gray-400"
                    >
                        {creating ? 'Submitting...' : 'Confirm Changes'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default HumanVerification;
