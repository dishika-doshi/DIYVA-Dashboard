import { File, FileSpreadsheet, FileText, FileVideo, FolderArchive, Lock, MoreVertical } from 'lucide-react';
import { useState } from 'react';

const ProjectFile = ({ departmentId = "2", currentUser = {
    id: "user1",
    name: "John Doe",
    departments: ["1", "2"] // User has access to Engineering and Design departments
} }) => {
    const [files, setFiles] = useState([
        {
            id: 1,
            name: "Project_Specifications.pdf",
            type: "pdf",
            size: "2.4 MB",
            uploadedBy: { id: "user1", name: "John Doe" },
            date: "2025-10-15",
            departments: ["1", "2"]
        },
        {
            id: 2,
            name: "Design_Mockups.png",
            type: "image",
            size: "1.2 MB",
            uploadedBy: { id: "user2", name: "Jane Smith" },
            date: "2025-10-18",
            departments: ["2", "3"]
        },
        {
            id: 3,
            name: "Budget_Estimation.xlsx",
            type: "spreadsheet",
            size: "0.8 MB",
            uploadedBy: { id: "user3", name: "Robert Johnson" },
            date: "2025-10-20",
            departments: ["1", "3"]
        },
        {
            id: 4,
            name: "User_Research_Report.pdf",
            type: "pdf",
            size: "3.1 MB",
            uploadedBy: { id: "user1", name: "John Doe" },
            date: "2025-10-22",
            departments: ["1"]
        },
        {
            id: 5,
            name: "Development_Timeline.xlsx",
            type: "spreadsheet",
            size: "1.5 MB",
            uploadedBy: { id: "user4", name: "Michael Brown" },
            date: "2025-10-25",
            departments: ["2"]
        },
        {
            id: 6,
            name: "Marketing_Plan.pdf",
            type: "pdf",
            size: "2.9 MB",
            uploadedBy: { id: "user5", name: "Emily Davis" },
            date: "2025-10-28",
            departments: ["3"]
        },
        {
            id: 7,
            name: "Product_Demo.mp4",
            type: "video",
            size: "15.7 MB",
            uploadedBy: { id: "user1", name: "John Doe" },
            date: "2025-11-01",
            departments: ["1", "2", "3"]
        },
        {
            id: 8,
            name: "Archived_Assets.zip",
            type: "archive",
            size: "8.4 MB",
            uploadedBy: { id: "user6", name: "Lisa Anderson" },
            date: "2025-11-05",
            departments: ["1", "3"]
        }
    ]);

    const [selectedDepartments, setSelectedDepartments] = useState([]);
    const [showAccessInfo, setShowAccessInfo] = useState(null);
    const [editingFileId, setEditingFileId] = useState(null);
    const [tempDepartments, setTempDepartments] = useState({});

    const getFileIcon = (type) => {
        switch (type) {
            case "pdf":
                return <FileText className="tw-h-5 tw-w-5 tw-text-red-500" />;
            case "spreadsheet":
                return <FileSpreadsheet className="tw-h-5 tw-w-5 tw-text-green-600" />;
            case "archive":
                return <FolderArchive className="tw-h-5 tw-w-5 tw-text-yellow-500" />;
            case "video":
                return <FileVideo className="tw-h-5 tw-w-5 tw-text-purple-500" />;
            case "image":
                return <File className="tw-h-5 tw-w-5 tw-text-blue-500" />;
            default:
                return <File className="tw-h-5 tw-w-5 tw-text-gray-500" />;
        }
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
        });
    };

    const toggleDepartment = (deptId) => {
        setSelectedDepartments(prev =>
            prev.includes(deptId)
                ? prev.filter(id => id !== deptId)
                : [...prev, deptId]
        );
    };

    const hasAccess = (file) => {
        if (selectedDepartments.length === 0) return true;
        return file.departments.some(dept => selectedDepartments.includes(dept));
    };

    const isAccessibleToUser = (file) => {
        return file.departments.includes(departmentId);
    };

    const getDepartmentName = (id) => {
        const names = {
            1: "Engineering",
            2: "Design",
            3: "Marketing"
        };
        return names[id] || `Department ${id}`;
    };

    const isFileOwner = (file) => {
        return file.uploadedBy.id === currentUser.id;
    };

    const toggleEditDepartment = (fileId) => {
        if (editingFileId === fileId) {
            // Save changes
            setFiles(prevFiles =>
                prevFiles.map(file =>
                    file.id === fileId
                        ? { ...file, departments: tempDepartments[fileId] }
                        : file
                )
            );
            setEditingFileId(null);
        } else {
            // Start editing
            const file = files.find(f => f.id === fileId);
            setTempDepartments(prev => ({
                ...prev,
                [fileId]: [...file.departments]
            }));
            setEditingFileId(fileId);
        }
    };

    const handleDepartmentChange = (fileId, deptId, checked) => {
        setTempDepartments(prev => {
            const currentDepts = prev[fileId] || [];
            const newDepts = checked
                ? [...currentDepts, deptId]
                : currentDepts.filter(id => id !== deptId);

            return {
                ...prev,
                [fileId]: newDepts
            };
        });
    };

    const userHasAccessToDepartment = (deptId) => {
        // Check if currentUser exists and has departments property
        return currentUser && currentUser.departments && currentUser.departments.includes(deptId);
    };

    return (
        <div className="tw-space-y-6">
            {/* Department Filter */}
            <div className="tw-flex tw-flex-wrap tw-gap-2 tw-mb-4">
                {[1, 2, 3].map(deptId => (
                    <button
                        key={deptId}
                        onClick={() => toggleDepartment(deptId)}
                        className={`tw-px-3 tw-py-1 tw-rounded-full tw-text-sm tw-border ${selectedDepartments.includes(deptId)
                            ? "tw-bg-blue-100 tw-text-blue-700 tw-border-blue-300"
                            : "tw-bg-gray-100 tw-text-gray-700 tw-border-gray-300"
                            }`}
                    >
                        {getDepartmentName(deptId)}
                    </button>
                ))}
                {selectedDepartments.length > 0 && (
                    <button
                        onClick={() => setSelectedDepartments([])}
                        className="tw-px-3 tw-py-1 tw-rounded-full tw-text-sm tw-bg-gray-100 tw-text-gray-700 tw-border tw-border-gray-300"
                    >
                        Clear Filters
                    </button>
                )}
            </div>

            {/* Files List */}
            <div className="tw-space-y-4">
                {files.filter(hasAccess).map((file) => {
                    const accessible = isAccessibleToUser(file);
                    const isOwner = isFileOwner(file);
                    const isEditing = editingFileId === file.id;
                    const fileDepts = isEditing ? tempDepartments[file.id] || [] : file.departments;

                    return (
                        <div
                            key={file.id}
                            className={`tw-relative tw-flex tw-items-start tw-p-4 tw-rounded-lg tw-border ${accessible
                                ? "tw-bg-white tw-border-gray-200 hover:tw-shadow-sm"
                                : "tw-bg-gray-50 tw-border-gray-100"
                                }`}
                            onMouseEnter={() => setShowAccessInfo(file.id)}
                            onMouseLeave={() => setShowAccessInfo(null)}
                        >
                            {/* File Icon */}
                            <div className={`tw-flex tw-items-center tw-justify-center tw-w-10 tw-h-10 tw-rounded-lg tw-mr-4 ${accessible ? "tw-bg-gray-100" : "tw-bg-gray-50"
                                }`}>
                                {getFileIcon(file.type)}
                                {!accessible && (
                                    <Lock className="tw-absolute tw-h-3.5 tw-w-3.5 tw-text-gray-400" />
                                )}
                            </div>

                            {/* File Info */}
                            <div className="tw-flex-1">
                                <div className="tw-flex tw-items-start tw-justify-between">
                                    <h3 className={`tw-font-medium tw-truncate ${accessible ? "tw-text-gray-800" : "tw-text-gray-400"
                                        }`}>
                                        {file.name}
                                    </h3>

                                    {/* Edit Button (Owner only) */}
                                    {isOwner && (
                                        <div className="tw-relative">
                                            <button
                                                onClick={() => toggleEditDepartment(file.id)}
                                                className="tw-p-1 tw-rounded hover:tw-bg-gray-100"
                                                aria-label="Edit file access"
                                            >
                                                <MoreVertical className="tw-h-4 tw-w-4 tw-text-gray-500" />
                                            </button>

                                            {/* Department Edit Dropdown */}
                                            {isEditing && (
                                                <div className="tw-absolute tw-z-20 tw-top-full tw-right-0 tw-mt-1 tw-w-64 tw-bg-white tw-border tw-border-gray-200 tw-rounded-lg tw-shadow-lg tw-p-3">
                                                    <div className="tw-font-medium tw-text-gray-900 tw-mb-2">
                                                        Edit Access
                                                    </div>
                                                    <div className="tw-space-y-2">
                                                        {[1, 2, 3].map(deptId => (
                                                            <label
                                                                key={deptId}
                                                                className="tw-flex tw-items-center tw-space-x-2"
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    checked={fileDepts.includes(deptId)}
                                                                    onChange={(e) =>
                                                                        handleDepartmentChange(file.id, deptId, e.target.checked)
                                                                    }
                                                                    className="tw-h-4 tw-w-4 tw-text-blue-600 tw-rounded"
                                                                    disabled={!userHasAccessToDepartment(deptId)}
                                                                />
                                                                <span className={`tw-text-sm ${userHasAccessToDepartment(deptId) ? "tw-text-gray-900" : "tw-text-gray-400"}`}>
                                                                    {getDepartmentName(deptId)}
                                                                    {!userHasAccessToDepartment(deptId) && " (No access)"}
                                                                </span>
                                                            </label>
                                                        ))}
                                                    </div>
                                                    <button
                                                        onClick={() => toggleEditDepartment(file.id)}
                                                        className="tw-mt-3 tw-w-full tw-py-1.5 tw-px-3 tw-bg-blue-500 hover:tw-bg-blue-600 tw-text-white tw-text-sm tw-rounded-md"
                                                    >
                                                        Save Changes
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div className="tw-flex tw-items-center tw-text-xs tw-mt-1">
                                    <span className={`tw-truncate ${accessible ? "tw-text-gray-500" : "tw-text-gray-400"
                                        }`}>
                                        {file.uploadedBy.name}
                                    </span>
                                    <span className="tw-mx-2 tw-text-gray-300">•</span>
                                    <span className={accessible ? "tw-text-gray-500" : "tw-text-gray-400"}>
                                        {formatDate(file.date)}
                                    </span>
                                </div>

                                {/* Department Tags */}
                                <div className="tw-flex tw-flex-wrap tw-gap-1 tw-mt-2">
                                    {fileDepts.map(deptId => (
                                        <span
                                            key={deptId}
                                            className={`tw-px-2 tw-py-0.5 tw-text-xs tw-rounded ${deptId === departmentId
                                                ? "tw-bg-blue-100 tw-text-blue-700"
                                                : "tw-bg-gray-100 tw-text-gray-500"
                                                }`}
                                        >
                                            {getDepartmentName(deptId)}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* File Size */}
                            <div className={`tw-text-xs tw-ml-2 ${accessible ? "tw-text-gray-500" : "tw-text-gray-400"
                                }`}>
                                {file.size}
                            </div>

                            {/* Access Tooltip */}
                            {!accessible && showAccessInfo === file.id && (
                                <div className="tw-absolute tw-z-10 tw-top-full tw-mt-2 tw-left-0 tw-w-full tw-px-4 tw-py-2 tw-text-sm tw-text-gray-700 tw-bg-white tw-border tw-border-gray-200 tw-rounded-lg tw-shadow-md">
                                    <div className="tw-font-medium tw-text-gray-900">Restricted Access</div>
                                    <p>Your department does not have permission to view this file</p>
                                </div>
                            )}
                        </div>
                    );
                })}

                {files.filter(hasAccess).length === 0 && (
                    <div className="tw-text-center tw-py-10">
                        <div className="tw-inline-flex tw-items-center tw-justify-center tw-w-16 tw-h-16 tw-bg-gray-100 tw-rounded-full tw-mb-4">
                            <File className="tw-h-8 tw-w-8 tw-text-gray-400" />
                        </div>
                        <p className="tw-text-gray-500 tw-mb-2">
                            No files match the selected departments
                        </p>
                        <button
                            onClick={() => setSelectedDepartments([])}
                            className="tw-text-blue-500 hover:tw-text-blue-700 tw-text-sm"
                        >
                            Clear filters
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default ProjectFile;


// import { File, FileSpreadsheet, FileText, FileVideo, FolderArchive, Lock } from 'lucide-react';
// import React, { useState } from 'react';

// const ProjectFile = ({ departmentId }) => {
//     console.log(departmentId, typeof departmentId)
//     const [files] = useState([
//         {
//             id: 1,
//             name: "Project_Specifications.pdf",
//             type: "pdf",
//             size: "2.4 MB",
//             uploadedBy: "John Doe",
//             date: "2025-10-15",
//             departments: ["1", "2"]
//         },
//         {
//             id: 2,
//             name: "Design_Mockups.png",
//             type: "image",
//             size: "1.2 MB",
//             uploadedBy: "Jane Smith",
//             date: "2025-10-18",
//             departments: ["2", "3"]
//         },
//         {
//             id: 3,
//             name: "Budget_Estimation.xlsx",
//             type: "spreadsheet",
//             size: "0.8 MB",
//             uploadedBy: "Robert Johnson",
//             date: "2025-10-20",
//             departments: ["1", "3"]
//         },
//         {
//             id: 4,
//             name: "User_Research_Report.pdf",
//             type: "pdf",
//             size: "3.1 MB",
//             uploadedBy: "Sarah Williams",
//             date: "2025-10-22",
//             departments: ["1"]
//         },
//         {
//             id: 5,
//             name: "Development_Timeline.xlsx",
//             type: "spreadsheet",
//             size: "1.5 MB",
//             uploadedBy: "Michael Brown",
//             date: "2025-10-25",
//             departments: ["2"]
//         },
//         {
//             id: 6,
//             name: "Marketing_Plan.pdf",
//             type: "pdf",
//             size: "2.9 MB",
//             uploadedBy: "Emily Davis",
//             date: "2025-10-28",
//             departments: ["3"]
//         },
//         {
//             id: 7,
//             name: "Product_Demo.mp4",
//             type: "video",
//             size: "15.7 MB",
//             uploadedBy: "David Wilson",
//             date: "2025-11-01",
//             departments: ["1", "2", "3"]
//         },
//         {
//             id: 8,
//             name: "Archived_Assets.zip",
//             type: "archive",
//             size: "8.4 MB",
//             uploadedBy: "Lisa Anderson",
//             date: "2025-11-05",
//             departments: ["1", "3"]
//         }
//     ]
//     );

//     const [selectedDepartments, setSelectedDepartments] = useState([]);
//     const [showAccessInfo, setShowAccessInfo] = useState(null);

//     const getFileIcon = (type) => {
//         switch (type) {
//             case "pdf":
//                 return <FileText className="tw-h-5 tw-w-5 tw-text-red-500" />;
//             case "spreadsheet":
//                 return <FileSpreadsheet className="tw-h-5 tw-w-5 tw-text-green-600" />;
//             case "archive":
//                 return <FolderArchive className="tw-h-5 tw-w-5 tw-text-yellow-500" />;
//             case "video":
//                 return <FileVideo className="tw-h-5 tw-w-5 tw-text-purple-500" />;
//             case "image":
//                 return <File className="tw-h-5 tw-w-5 tw-text-blue-500" />;
//             default:
//                 return <File className="tw-h-5 tw-w-5 tw-text-gray-500" />;
//         }
//     };

//     const formatDate = (dateString) => {
//         return new Date(dateString).toLocaleDateString("en-US", {
//             month: "short",
//             day: "numeric",
//             year: "numeric",
//         });
//     };

//     const toggleDepartment = (deptId) => {
//         setSelectedDepartments(prev =>
//             prev.includes(deptId)
//                 ? prev.filter(id => id !== deptId)
//                 : [...prev, deptId]
//         );
//     };

//     const hasAccess = (file) => {
//         if (selectedDepartments.length === 0) return true;
//         return file.departments.some(dept => selectedDepartments.includes(dept));
//     };

//     const isAccessibleToUser = (file) => {
//         return file.departments.includes(departmentId);
//     };

//     const getDepartmentName = (id) => {
//         const names = {
//             1: "Engineering",
//             2: "Design",
//             3: "Marketing"
//         };
//         return names[id] || `Department ${id}`;
//     };

//     return (
//         <div className="tw-space-y-6">
//             {/* Department Filter */}
//             <div className="tw-flex tw-flex-wrap tw-gap-2 tw-mb-4">
//                 {[1, 2, 3].map(deptId => (
//                     <button
//                         key={deptId}
//                         onClick={() => toggleDepartment(deptId)}
//                         className={`tw-px-3 tw-py-1 tw-rounded-full tw-text-sm tw-border ${selectedDepartments.includes(deptId)
//                             ? "tw-bg-blue-100 tw-text-blue-700 tw-border-blue-300"
//                             : "tw-bg-gray-100 tw-text-gray-700 tw-border-gray-300"
//                             }`}
//                     >
//                         {getDepartmentName(deptId)}
//                     </button>
//                 ))}
//                 <button
//                     onClick={() => setSelectedDepartments([])}
//                     className="tw-px-3 tw-py-1 tw-rounded-full tw-text-sm tw-bg-gray-100 tw-text-gray-700 tw-border tw-border-gray-300"
//                 >
//                     Clear Filters
//                 </button>
//             </div>

//             {/* Files List */}
//             <div className="tw-space-y-4">
//                 {files.filter(hasAccess).map((file) => {
//                     const accessible = isAccessibleToUser(file);

//                     return (
//                         <div
//                             key={file.id}
//                             className={`tw-relative tw-flex tw-items-start tw-p-4 tw-rounded-lg tw-border ${accessible
//                                 ? "tw-bg-white tw-border-gray-200 hover:tw-shadow-sm"
//                                 : "tw-bg-gray-50 tw-border-gray-100"
//                                 }`}
//                             onMouseEnter={() => setShowAccessInfo(file.id)}
//                             onMouseLeave={() => setShowAccessInfo(null)}
//                         >
//                             {/* File Icon */}
//                             <div className={`tw-flex tw-items-center tw-justify-center tw-w-10 tw-h-10 tw-rounded-lg tw-mr-4 ${accessible ? "tw-bg-gray-100" : "tw-bg-gray-50"
//                                 }`}>
//                                 {getFileIcon(file.type)}
//                                 {!accessible && (
//                                     <Lock className="tw-absolute tw-h-3.5 tw-w-3.5 tw-text-gray-400" />
//                                 )}
//                             </div>

//                             {/* File Info */}
//                             <div className="tw-flex-1">
//                                 <h3 className={`tw-font-medium tw-truncate ${accessible ? "tw-text-gray-800" : "tw-text-gray-400"
//                                     }`}>
//                                     {file.name}
//                                 </h3>
//                                 <div className="tw-flex tw-items-center tw-text-xs tw-mt-1">
//                                     <span className={`tw-truncate ${accessible ? "tw-text-gray-500" : "tw-text-gray-400"
//                                         }`}>
//                                         {file.uploadedBy}
//                                     </span>
//                                     <span className="tw-mx-2 tw-text-gray-300">•</span>
//                                     <span className={accessible ? "tw-text-gray-500" : "tw-text-gray-400"}>
//                                         {formatDate(file.date)}
//                                     </span>
//                                 </div>

//                                 {/* Department Tags */}
//                                 <div className="tw-flex tw-flex-wrap tw-gap-1 tw-mt-2">
//                                     {file.departments.map(deptId => (
//                                         <span
//                                             key={deptId}
//                                             className={`tw-px-2 tw-py-0.5 tw-text-xs tw-rounded ${deptId === departmentId
//                                                 ? "tw-bg-blue-100 tw-text-blue-700"
//                                                 : "tw-bg-gray-100 tw-text-gray-500"
//                                                 }`}
//                                         >
//                                             {getDepartmentName(deptId)}
//                                         </span>
//                                     ))}
//                                 </div>
//                             </div>

//                             {/* File Size */}
//                             <div className={`tw-text-xs tw-ml-2 ${accessible ? "tw-text-gray-500" : "tw-text-gray-400"
//                                 }`}>
//                                 {file.size}
//                             </div>

//                             {/* Access Tooltip */}
//                             {!accessible && showAccessInfo === file.id && (
//                                 <div className="tw-absolute tw-z-10 tw-top-full tw-mt-2 tw-left-0 tw-w-full tw-px-4 tw-py-2 tw-text-sm tw-text-gray-700 tw-bg-white tw-border tw-border-gray-200 tw-rounded-lg tw-shadow-md">
//                                     <div className="tw-font-medium tw-text-gray-900">Restricted Access</div>
//                                     <p>Your department does not have permission to view this file</p>
//                                 </div>
//                             )}
//                         </div>
//                     );
//                 })}

//                 {files.filter(hasAccess).length === 0 && (
//                     <div className="tw-text-center tw-py-10">
//                         <div className="tw-inline-flex tw-items-center tw-justify-center tw-w-16 tw-h-16 tw-bg-gray-100 tw-rounded-full tw-mb-4">
//                             <File className="tw-h-8 tw-w-8 tw-text-gray-400" />
//                         </div>
//                         <p className="tw-text-gray-500 tw-mb-2">
//                             No files match the selected departments
//                         </p>
//                         <button
//                             onClick={() => setSelectedDepartments([])}
//                             className="tw-text-blue-500 hover:tw-text-blue-700 tw-text-sm"
//                         >
//                             Clear filters
//                         </button>
//                     </div>
//                 )}
//             </div>
//         </div>
//     );
// }

// export default ProjectFile;