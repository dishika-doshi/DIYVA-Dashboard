import React, { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { account_type, backendUrl } from '../../Utils/constant';
import { toast } from 'react-toastify';
import { formatDate, formatUTCByCountryCode } from '../../Utils/Functions/utils';
import { useRecoilValue } from 'recoil';
import { userAccountState } from '../../State/User';

const ALLOWED_TYPES = [
    '.csv', '.dwg', '.gif', '.jpeg', '.jpg', '.pdf', '.png', '.webp', '.xls', '.xlsx', '.zip', '.txt'
];

// File type to icon mapping
const FILE_ICONS = {
    '.csv': '📊', '.dwg': '📐', '.gif': '🖼️',
    '.jpeg': '🖼️', '.jpg': '🖼️', '.pdf': '📄',
    '.png': '🖼️', '.webp': '🖼️', '.xls': '📊',
    '.xlsx': '📊', 'default': '📄'
};

export default function FileUploader({ projectId, companyId, onUploaded }) {
    // const userRole = useRecoilValue(userRoleState)
    const userAccount = useRecoilValue(userAccountState)
    const [pendingFiles, setPendingFiles] = useState([]); // Files to be uploaded
    const [uploading, setUploading] = useState(false);
    const [dragActive, setDragActive] = useState(false);
    const [uploadedFiles, setUploadedFiles] = useState([]); // Already uploaded files
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [displayCount, setDisplayCount] = useState(5);

    const token = localStorage.getItem('token');

    // const getProjectFilesUrl = userRole === "partner" ? `${backendUrl}/project/partner-files/${projectId}` : `${backendUrl}/project/${projectId}/companies/${companyId}/files`
    const getProjectFilesUrl = userAccount.account_type === account_type.platform_provider ? `${backendUrl}/project/${projectId}/companies/${companyId}/files` : `${backendUrl}/project/partner-files/${projectId}`

    // console.log("***************uploader************")


    // One loader for the file list. With a companyId it uses the original company endpoint;
    // without one it reads the project's files grouped by company (same source the
    // extraction screen uses), so the list and duplicate-name detection always work.
    const fetchFileList = async () => {
        if (companyId || userAccount.account_type !== account_type.platform_provider) {
            const response = await fetch(getProjectFilesUrl, { headers: { Authorization: `Bearer ${token}` } });
            const body = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(body.message || "Failed to fetch project files");
            return body.files || [];
        }
        const response = await fetch(`${backendUrl}/project/${projectId}/companies`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || "Failed to fetch project files");
        const grouped = Object.values(body.data || {})[0] || {};
        return Object.values(grouped).flat().filter((f) => f && f.file_id);
    };

    const isAllowedFileType = (filename) => {
        const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
        return ALLOWED_TYPES.includes(ext);
    };

    const getFileIcon = (filename) => {
        const ext = filename?.substring(filename.lastIndexOf('.')).toLowerCase();
        return FILE_ICONS[ext] || FILE_ICONS.default;
    };

    const getFileSize = (size) => {
        if (size < 1024) return `${size} B`;
        if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
        return `${(size / (1024 * 1024)).toFixed(1)} MB`;
    };

    // Fetch existing uploaded files
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                setError(null);
                const files = await fetchFileList();
                if (!cancelled) setUploadedFiles(files);
            } catch (err) {
                if (cancelled) return;
                setError(err.message);
                toast.error(`Error loading files: ${err.message}`);
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, companyId, token]);

    const handleFileChange = (e) => {
        const newFiles = Array.from(e.target.files);
        addFilesToPending(newFiles);
        e.target.value = ''; // Reset input
    };

    const addFilesToPending = async (files) => {
        const newPendingFiles = [...pendingFiles];
        const uploadedFilenames = uploadedFiles.map((f) => f.filename);

        for (const file of files) {
            if (file.name.endsWith('.zip')) {
                try {
                    const jszip = new JSZip();
                    const zip = await jszip.loadAsync(file);
                    const filesInZip = [];

                    for (const filename in zip.files) {
                        if (!zip.files[filename].dir) {
                            const fileData = await zip.files[filename].async('blob');
                            const extractedFile = new File([fileData], filename, { type: fileData.type });
                            filesInZip.push(extractedFile);
                        }
                    }

                    const filesToAdd = filesInZip.map((f) => {
                        const isDuplicate = uploadedFilenames.includes(f.name);
                        return {
                            file: f,
                            id: `${f.name}-${f.size}-${Date.now()}`,
                            name: f.name,
                            size: f.size,
                            allowed: isAllowedFileType(f.name),
                            status: 'pending',
                            error: null,
                            isDuplicate,
                            notes: isDuplicate ? '' : null,
                        };
                    });

                    const existing = new Set(newPendingFiles.map((pf) => `${pf.name}-${pf.size}`));
                    const filtered = filesToAdd.filter((f) => !existing.has(`${f.name}-${f.size}`));
                    newPendingFiles.push(...filtered);

                } catch (error) {
                    console.error("Error unzipping file:", error);
                    toast.error("Could not read the zip file. It might be corrupted or in an unsupported format.");
                }
            } else {
                const isDuplicate = uploadedFilenames.includes(file.name);
                const fileToAdd = {
                    file,
                    id: `${file.name}-${file.size}-${Date.now()}`,
                    name: file.name,
                    size: file.size,
                    allowed: isAllowedFileType(file.name),
                    status: 'pending',
                    error: null,
                    isDuplicate,
                    notes: isDuplicate ? '' : null,
                };

                const existing = new Set(newPendingFiles.map((pf) => `${pf.name}-${pf.size}`));
                if (!existing.has(`${fileToAdd.name}-${fileToAdd.size}`)) {
                    newPendingFiles.push(fileToAdd);
                }
            }
        }

        setPendingFiles(newPendingFiles);
    };

    const handleDrag = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            const droppedFiles = Array.from(e.dataTransfer.files);
            addFilesToPending(droppedFiles);
        }
    };

    const handleRemove = (id) => {
        setPendingFiles(prev => prev.filter(f => f.id !== id));
    };

    const handleNoteChange = (id, notes) => {
        setPendingFiles(prev =>
            prev.map(f => (f.id === id ? { ...f, notes } : f))
        );
    };

    const handleRemoveAll = () => {
        setPendingFiles([]);
    };

    const areNotesValid = useMemo(() => {
        return pendingFiles
            .filter(f => f.isDuplicate)
            .every(f => f.notes && f.notes.length >= 10);
    }, [pendingFiles]);

    const handleUpload = async () => {
        const allowedFiles = pendingFiles.filter(f => f.allowed);

        if (allowedFiles.length === 0) {
            toast.warning("No valid files to upload");
            return;
        }

        if (!areNotesValid) {
            toast.error("Please provide a note (min. 10 characters) for all duplicate files.");
            return;
        }

        setUploading(true);

        // Update status to uploading
        setPendingFiles(prev => prev.map(f =>
            f.allowed ? { ...f, status: 'uploading' } : f
        ));

        const formData = new FormData();
        formData.append('project_id', projectId);

        allowedFiles.forEach((f) => {
            formData.append('supporting_files', f.file);
        });

        const notes = {};
        allowedFiles.forEach(f => {
            if (f.isDuplicate && f.notes) {
                notes[f.name] = f.notes;
            }
        });

        if (Object.keys(notes).length > 0) {
            formData.append('notes', JSON.stringify(notes));
        }


        try {
            const res = await fetch(`${backendUrl}/project/upload-initial-project-file`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || `Server responded with ${res.status}`);
            }

            const data = await res.json();

            // Update uploaded files list with new uploads
            const newUploadedFiles = (data.successful_uploads || []).map((u) => ({
                file_id: u.file_id,
                filename: u.filename,
                file_url: u.file_url,
                created_at: formatUTCByCountryCode(u.created_at),
                file_size: u.file_size
            }));

            setUploadedFiles(prev => [...newUploadedFiles, ...prev]);
            if (newUploadedFiles.length > 0 && onUploaded) onUploaded(newUploadedFiles);

            // Handle failed uploads
            if (data.failed_uploads && data.failed_uploads.length > 0) {
                const failedNames = (data.failed_uploads || []).map(f => f.filename);
                setPendingFiles(prev => prev.map(f =>
                    failedNames.includes(f.name)
                        ? { ...f, status: 'failed', error: data.failed_uploads.find(fail => fail.filename === f.name)?.error }
                        : f
                ));
                toast.error(`${data.failed_uploads.length} file(s) failed to upload`);
            }

            // Remove successfully uploaded files from pending
            const successfulNames = (data.successful_uploads || []).map(u => u.filename);
            setPendingFiles(prev => prev.filter(f => !successfulNames.includes(f.name)));

            if (data.successful_uploads && data.successful_uploads.length > 0) {
                toast.success(`Successfully uploaded ${data.successful_uploads.length} file(s)`);
            }

        } catch (err) {
            console.error("Upload error:", err);
            setPendingFiles(prev => prev.map(f => ({
                ...f,
                status: 'failed',
                error: err.message || 'Upload failed'
            })));
            toast.error(`Upload failed: ${err.message}`);
        }
        setUploading(false);
    };

    const loadMoreFiles = () => {
        setDisplayCount(prev => prev + 5);
    };

    const refreshFileList = async () => {
        try {
            setLoading(true);
            setError(null);
            setUploadedFiles(await fetchFileList());
            toast.success("File list refreshed");
        } catch (err) {
            setError(err.message);
            toast.error(`Error refreshing files: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const allowedFilesCount = pendingFiles.filter(f => f.allowed).length;
    const displayedFiles = uploadedFiles.slice(0, displayCount);
    const hasMoreFiles = displayCount < uploadedFiles.length;

    return (
        <div className="tw-max-w-full tw-mx-auto tw-p-4 sm:tw-p-6 tw-mb-8 tw-bg-white tw-rounded-xl tw-shadow-md">
            <h2 className="tw-text-xl sm:tw-text-2xl tw-font-bold tw-mb-4 sm:tw-mb-6 tw-text-gray-800">Project File Uploader</h2>

            {/* Upload section */}
            <div className="tw-mb-8">
                {/* Drag and drop area */}
                <div
                    className={`tw-relative tw-border-2 tw-border-dashed tw-rounded-lg tw-p-4 sm:tw-p-8 tw-mb-6 tw-text-center tw-cursor-pointer tw-transition-colors
                        ${dragActive ? 'tw-border-indigo-400 tw-bg-indigo-50' : 'tw-border-gray-300 hover:tw-border-indigo-300'}`}
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                >
                    <input
                        type="file"
                        multiple
                        onChange={handleFileChange}
                        className="tw-absolute tw-inset-0 tw-w-full tw-h-full tw-opacity-0 tw-cursor-pointer"
                        accept={ALLOWED_TYPES.join(',')}
                        id="file-upload"
                    />
                    <div className="tw-flex tw-flex-col tw-items-center tw-justify-center tw-space-y-2">
                        <svg className="tw-w-10 tw-h-10 sm:tw-w-12 sm:tw-h-12 tw-text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
                        </svg>
                        <p className="tw-text-sm sm:tw-text-base tw-text-gray-600">
                            <span className="tw-font-medium tw-text-indigo-600">Click to upload</span> or drag and drop
                        </p>
                        <p className="tw-text-xxs sm:tw-text-xs tw-text-gray-500">Supported formats: {ALLOWED_TYPES.join(', ')}</p>
                    </div>
                </div>

                {/* Pending files preview */}
                {pendingFiles.length > 0 && (
                    <div className="tw-mb-6">
                        <div className="tw-flex tw-justify-between tw-items-center tw-mb-4 tw-flex-wrap">
                            <h3 className="tw-text-base sm:tw-text-lg tw-font-semibold tw-text-gray-700">
                                Files to Upload ({allowedFilesCount} allowed)
                            </h3>
                            <button
                                onClick={handleRemoveAll}
                                className="tw-text-xs sm:tw-text-sm tw-text-red-600 hover:tw-text-red-800 tw-font-medium"
                                disabled={uploading}
                            >
                                Remove All
                            </button>
                        </div>

                        <ul className="tw-space-y-3">
                            {pendingFiles.map((f) => (
                                <li
                                    key={f.id}
                                    className="tw-flex tw-flex-col sm:tw-flex-row tw-items-start sm:tw-items-center tw-justify-between tw-bg-gray-50 tw-p-3 sm:tw-p-4 tw-rounded-lg tw-border tw-border-gray-200"
                                >
                                    <div className="tw-flex tw-items-start tw-gap-3 sm:tw-gap-4 tw-w-full">
                                        <div className="tw-w-8 tw-h-8 sm:tw-w-10 sm:tw-h-10 tw-flex tw-items-center tw-justify-center tw-bg-white tw-rounded-lg tw-border tw-border-gray-200 tw-flex-shrink-0">
                                            <span className="tw-text-lg sm:tw-text-xl">{getFileIcon(f.name)}</span>
                                        </div>
                                        <div className="tw-flex-grow">
                                            <p className="tw-font-medium tw-text-sm sm:tw-text-base tw-text-gray-800">{f.name}</p>
                                            <p className="tw-text-xxs sm:tw-text-xs tw-text-gray-500">{getFileSize(f.size)}</p>
                                            <div className="tw-flex tw-items-center tw-gap-2 tw-mt-1 tw-flex-wrap">
                                                {!f.allowed ? (
                                                    <span className="tw-text-xxs sm:tw-text-xs tw-font-medium tw-bg-red-100 tw-text-red-700 tw-px-2 tw-py-1 tw-rounded-full">
                                                        File type not allowed
                                                    </span>
                                                ) : f.status === 'uploading' ? (
                                                    <span className="tw-text-xxs sm:tw-text-xs tw-font-medium tw-bg-blue-100 tw-text-blue-700 tw-px-2 tw-py-1 tw-rounded-full">
                                                        Uploading...
                                                    </span>
                                                ) : f.status === 'failed' ? (
                                                    <span className="tw-text-xxs sm:tw-text-xs tw-font-medium tw-bg-red-100 tw-text-red-700 tw-px-2 tw-py-1 tw-rounded-full">
                                                        Failed: {f.error}
                                                    </span>
                                                ) : (
                                                    <span className="tw-text-xxs sm:tw-text-xs tw-font-medium tw-bg-green-100 tw-text-green-700 tw-px-2 tw-py-1 tw-rounded-full">
                                                        Ready to upload
                                                    </span>
                                                )}
                                                {f.isDuplicate && (
                                                    <span className="tw-text-xxs sm:tw-text-xs tw-font-medium tw-bg-yellow-100 tw-text-yellow-800 tw-px-2 tw-py-1 tw-rounded-full">
                                                        Same file detected
                                                    </span>
                                                )}
                                            </div>
                                            {f.isDuplicate && (
                                                <div className="tw-mt-2 tw-w-full">
                                                    <textarea
                                                        id={`notes-${f.id}`}
                                                        value={f.notes}
                                                        onChange={(e) => handleNoteChange(f.id, e.target.value)}
                                                        className={`tw-w-full tw-mt-1 tw-p-2 tw-border tw-rounded-md tw-text-xs sm:tw-text-sm ${f.notes?.length < 10 ? 'tw-border-red-500' : 'tw-border-gray-300'
                                                            }`}
                                                        placeholder="Please provide a reason for uploading a duplicate file (min. 10 chars)."
                                                        rows="2"
                                                        minLength="10"
                                                        required
                                                    />
                                                    {f.notes?.length > 0 && f.notes?.length < 10 && (
                                                        <p className="tw-text-xxs sm:tw-text-xs tw-text-red-500 tw-mt-1">
                                                            The note must be at least 10 characters long.
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleRemove(f.id)}
                                        className="tw-text-gray-400 hover:tw-text-red-500 tw-transition-colors sm:tw-ml-4 tw-mt-2 sm:tw-mt-0"
                                        disabled={uploading}
                                    >
                                        <svg className="tw-w-4 tw-h-4 sm:tw-w-5 sm:tw-h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                                        </svg>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* Upload button */}
                <div className="tw-flex tw-flex-col sm:tw-flex-row sm:tw-justify-between sm:tw-items-center tw-gap-4">
                    <div className="tw-text-xs sm:tw-text-sm tw-text-gray-500">
                        {pendingFiles?.length > 0 && `${allowedFilesCount} of ${pendingFiles?.length} files ready to upload`}
                    </div>
                    <button
                        disabled={uploading || allowedFilesCount === 0 || !areNotesValid}
                        onClick={handleUpload}
                        className="tw-w-full sm:tw-w-auto tw-relative tw-flex tw-items-center tw-justify-center tw-bg-indigo-600 tw-text-white tw-px-4 sm:tw-px-6 tw-py-2 sm:tw-py-3 tw-rounded-lg hover:tw-bg-indigo-700 disabled:tw-bg-gray-400 disabled:tw-cursor-not-allowed tw-transition-colors tw-font-medium tw-text-sm sm:tw-text-base"
                    >
                        {uploading ? (
                            <>
                                <svg className="tw-animate-spin -tw-ml-1 tw-mr-2 tw-h-4 tw-w-4 tw-text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="tw-opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="tw-opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Uploading...
                            </>
                        ) : (
                            `Upload Files (${allowedFilesCount})`
                        )}
                    </button>
                </div>
            </div>

            {/* Uploaded files list */}
            <div className="tw-p-4 sm:tw-p-6 tw-bg-gray-50 tw-rounded-xl tw-border">
                <div className="tw-flex tw-justify-between tw-items-center tw-mb-4 tw-flex-wrap">
                    <h3 className="tw-text-lg sm:tw-text-xl tw-font-semibold tw-text-gray-800">
                        Uploaded Files {uploadedFiles.length > 0 && `(${uploadedFiles.length})`}
                    </h3>
                    <button
                        onClick={refreshFileList}
                        disabled={loading}
                        className="tw-flex tw-items-center tw-text-indigo-600 hover:tw-text-indigo-800 tw-font-medium tw-text-xs sm:tw-text-sm"
                    >
                        <svg className={`tw-w-4 tw-h-4 tw-mr-1 ${loading ? 'tw-animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
                        </svg>
                        Refresh
                    </button>
                </div>

                {loading && (
                    <div className="tw-flex tw-justify-center tw-items-center tw-py-8">
                        <svg className="tw-animate-spin tw-h-8 tw-w-8 tw-text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="tw-opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="tw-opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                    </div>
                )}

                {error && (
                    <div className="tw-bg-red-50 tw-border tw-border-red-200 tw-text-red-700 tw-px-4 tw-py-3 tw-rounded tw-mb-4">
                        <div className="tw-flex tw-items-center">
                            <svg className="tw-w-5 tw-h-5 tw-mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                            <span>{error}</span>
                        </div>
                    </div>
                )}

                {!loading && uploadedFiles.length === 0 && !error && (
                    <div className="tw-text-center tw-py-8 tw-text-gray-500">
                        <svg className="tw-w-16 tw-h-16 tw-mx-auto tw-mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                        </svg>
                        <p>No files uploaded yet</p>
                    </div>
                )}

                {!loading && uploadedFiles.length > 0 && (
                    <>
                        <div className="tw-space-y-3">
                            {displayedFiles.map((file) => (
                                <div key={file.file_id} className="tw-flex tw-flex-col sm:tw-flex-row sm:tw-items-center sm:tw-justify-between tw-bg-white tw-p-3 tw-rounded-lg tw-border tw-border-gray-200">
                                    <div className="tw-flex tw-items-center">
                                        <span className="tw-text-lg sm:tw-text-xl tw-mr-3">{getFileIcon(file.filename)}</span>
                                        <div>
                                            <p className="tw-font-medium tw-text-sm sm:tw-text-base">{file.filename}</p>
                                            <p className="tw-text-xxs sm:tw-text-xs tw-text-gray-500">
                                                {formatDate(file.created_at)}
                                                {file.file_size && ` • ${file.file_size} KB`}
                                            </p>
                                        </div>
                                    </div>
                                    <a
                                        href={file.file_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="tw-mt-2 sm:tw-mt-0 tw-text-indigo-600 hover:tw-text-indigo-800 tw-font-medium tw-text-xs sm:tw-text-sm tw-flex tw-items-center"
                                    >
                                        Download
                                        <svg className="tw-w-3 tw-h-3 sm:tw-w-4 sm:tw-h-4 tw-ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
                                        </svg>
                                    </a>
                                </div>
                            ))}
                        </div>

                        {hasMoreFiles && (
                            <div className="tw-mt-4 tw-text-center">
                                <button
                                    onClick={loadMoreFiles}
                                    className="tw-text-indigo-600 hover:tw-text-indigo-800 tw-font-medium tw-text-sm"
                                >
                                    Show more files ({uploadedFiles.length - displayCount} remaining)
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
