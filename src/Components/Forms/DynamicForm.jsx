import React from 'react';
import QRFForm from './QRFForm';
import BOQForm from './BOQForm';
// Import other forms like BOQForm, StadForm, etc. when they are created
// import BOQForm from './BOQForm';
// import StadForm from './StadForm';

const DynamicForm = ({ selectedProcess, processType, initialData, onSubmit, readOnly = false, loadProcesses, onClose, onDownload }) => {
    // console.log(processType, initialData, readOnly)
    switch (processType?.toLowerCase()) {
        case 'qrf':
            return <QRFForm selectedProcess={selectedProcess} initialData={initialData} onSubmit={(formData, options) => onSubmit(formData, options)} readOnly={!readOnly} loadProcesses={loadProcesses} onClose={onClose} onDownload={onDownload} />;
        case 'boq':
            return <BOQForm initialData={initialData} onClose={onClose} onDownload={onDownload} />;
        // case 'stad':
        //     return <StadForm initialData={initialData} onSubmit={onSubmit} />;
        default:
            return (
                <div className="tw-p-4">
                    <p>No form available for process type: {processType}</p>
                </div>
            );
    }
};

export default DynamicForm;
