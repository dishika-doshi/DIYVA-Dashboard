// src/Components/projects/EditProcessModal.jsx
import React from 'react';
import DynamicForm from '../Forms/DynamicForm';

const EditProcessModal = ({ isOpen, onClose, selectedProcess, editedData, onFormSubmit, onDownload, loadProcesses }) => {
    if (!isOpen) return null;

    return (
        <div className="tw-fixed tw-inset-0 tw-bg-black/50 tw-flex tw-items-center tw-justify-center tw-z-999">
            <div className="tw-max-h-[95%] tw-h-full tw-bg-white tw-rounded-xl tw-w-[98%] md:tw-w-[90%] lg:tw-w-[85%] tw-flex tw-flex-col tw-overflow-hidden tw-shadow-2xl">
                <div className="tw-flex-1 tw-min-h-0 tw-overflow-hidden">
                    <DynamicForm
                        selectedProcess={selectedProcess}
                        processType={selectedProcess?.process_type}
                        initialData={editedData}
                        onSubmit={(formData, options) => onFormSubmit(formData, options)}
                        readOnly={isOpen && selectedProcess?.status !== "approved"}
                        loadProcesses={loadProcesses}
                        onClose={onClose}
                        onDownload={onDownload}
                    />
                </div>
            </div>
        </div>
    );
};

export default EditProcessModal;
