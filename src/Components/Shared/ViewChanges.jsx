import React from 'react';

const ViewChanges = ({ changes }) => {
    if (!changes) return null;

    return (
        <div className="tw-px-6 tw-py-4">
            {changes.summary && (
                <div className="tw-mb-6 tw-p-4 tw-bg-blue-50 tw-rounded tw-border tw-border-blue-200">
                    <h3 className="tw-text-sm tw-font-semibold tw-text-blue-900 tw-mb-2">
                        Summary
                    </h3>
                    <p className="tw-text-sm tw-text-blue-800">{changes.summary}</p>
                </div>
            )}

            <div className="tw-overflow-x-auto">
                <table className="tw-w-full tw-border-collapse tw-text-sm">
                    <thead>
                        <tr className="tw-bg-gray-50 tw-border-b tw-border-gray-200">
                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700">
                                Field Path
                            </th>
                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700">
                                Note
                            </th>
                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700">
                                Previous Value
                            </th>
                            <th className="tw-px-4 tw-py-3 tw-text-left tw-text-xs tw-font-semibold tw-text-gray-700">
                                New Value
                            </th>
                        </tr>
                    </thead>
                    <tbody className="tw-divide-y tw-divide-gray-100">
                        {changes.comments?.map((comment, index) => (
                            <tr
                                key={index}
                                className="hover:tw-bg-gray-50 tw-transition-colors"
                            >
                                <td className="tw-px-4 tw-py-3 tw-text-xs tw-font-medium tw-text-gray-900">
                                    {comment.path}
                                </td>
                                <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-gray-600">
                                    {comment.note}
                                </td>
                                <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-red-600 tw-font-medium tw-bg-red-50">
                                    {comment.from || "N/A"}
                                </td>
                                <td className="tw-px-4 tw-py-3 tw-text-xs tw-text-green-600 tw-font-medium tw-bg-green-50">
                                    {comment.to || "N/A"}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default ViewChanges;
