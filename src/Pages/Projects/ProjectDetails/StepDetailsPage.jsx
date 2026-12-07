import React, { useState, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import {
    ChevronLeft,
    CheckCircle,
    Clock,
    AlertCircle,
    Pause,
    User,
    Pencil,
    Settings,
    FileText,
    Users,
    X,
} from "lucide-react";
import DocumentUploader from "../../../Components/FileUploader/DocumentUploader";
import ProcessFiles from "../../../Components/projects/ProcessFiles";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { userIdState, userRoleState } from "../../../State/User";
import { toast } from "react-toastify";
import { getDepartmentChats } from "../../../Services/chatApi";
import { chatMessagesState } from "../../../State/chatMessages";
import { backendUrl, requirement_gathering_id } from "../../../Utils/constant";
import MemberSelectionPopover from "../../../Components/projects/MemberSelectionPopover";
import { extractBasicEmployeeListAtom } from "../../../State/employee";
import { getUserInitialsFromName } from "../../../Utils/Functions/utils";
import SubTaskList from "./SubTaskList";

const statusColors = {
    completed: "tw-bg-green-100 tw-text-green-800 tw-border-green-200",
    in_progress: "tw-bg-blue-100 tw-text-blue-800 tw-border-blue-200",
    delayed: "tw-bg-red-100 tw-text-red-800 tw-border-red-200",
    not_started: "tw-bg-gray-100 tw-text-gray-800 tw-border-gray-200",
};


const StepDetailsPage = () => {
    const { projectId, departmentId, stepId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();

    // Get tab from URL, default to "details"
    const activeTab = searchParams.get("tab") || "details";

    const token = localStorage.getItem("token");
    const userRoleGlobal = useRecoilValue(userRoleState);
    const userId = useRecoilValue(userIdState);
    const companyUsers = useRecoilValue(extractBasicEmployeeListAtom);
    const setChatMessages = useSetRecoilState(chatMessagesState);

    const [projectData, setProjectData] = useState(null);
    const [department, setDepartment] = useState(null);
    const [stepData, setStepData] = useState(null);

    const [editField, setEditField] = useState(null);
    const [status, setStatus] = useState("");
    const [priority, setPriority] = useState("");
    const [description, setDescription] = useState("");
    const [deadline, setDeadline] = useState("");

    const [showFiles, setShowFiles] = useState(false);

    const [uploadTick, setUploadTick] = useState(0);

    const [uploadedIds, setUploadedIds] = useState([]);
    const [popoverPosition, setPopoverPosition] = useState(null);
    const [selectedStep, setSelectedStep] = useState(null);

    const statusOptions = [
        { value: "not_started", label: "Not Started" },
        { value: "in_progress", label: "In Progress" },
        { value: "completed", label: "Completed" },
        { value: "delayed", label: "Delayed" },
    ];


    // Fetch project → department → step
    useEffect(() => {
        const fetchProject = async () => {
            try {
                const res = await fetch(
                    `${backendUrl}/project/get-projects/${projectId}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.message || "Failed to load project");
                }
                const { data } = await res.json();
                setProjectData(data);

                // find step
                const step = (data.stages || []).find((s) => s.stage_id === stepId);
                if (!step) throw new Error("Step not found");
                setStepData(step);

                // find department containing this step
                const dept = data.departments.find(
                    (d) => d.department_id === step.department_id
                );
                if (!dept) throw new Error("Department not found");
                setDepartment(dept);

                // initialize fields
                setStatus(step.status);
                setPriority(step.priority);
                setDescription(step.stage_description || "");
                setDeadline(step.deadline || "");
            } catch (err) {
                toast.error(err.message);
            }
        };
        fetchProject();
    }, [projectId, stepId, token]);

    // Fetch chats
    useEffect(() => {
        if (projectId && departmentId && token) {
            const fetchChats = async () => {
                const chats = await getDepartmentChats(projectId, departmentId, token);
                setChatMessages(chats);
            };
            fetchChats();
        }
    }, [projectId, departmentId, token, setChatMessages]);

    const canEdit = (field) => {
        if (userRoleGlobal === "superadmin") return true;
        const role = department?.userRoles?.[userId] || "guest";
        if (role === "admin") return true;
        if (role === "employee") {
            return ["status", "description"].includes(field);
        }
        return false;
    };

    const handleSave = (field) => {
        const updatedData = {};
        if (field === 'deadline') updatedData.deadline = deadline;
        if (field === 'status') updatedData.status = status;
        if (field === 'priority') updatedData.priority = priority;
        if (field === 'description') updatedData.stage_description = description;

        // logStepUpdate(updatedData, projectId, stepId, userId);

        setStepData((prev) => ({
            ...prev,
            status: field === "status" ? status : prev.status,
            priority: field === "priority" ? priority : prev.priority,
            stage_description:
                field === "description" ? description : prev.stage_description,
            deadline: field === "deadline" ? deadline : prev.deadline,
        }));
        setEditField(null);
        toast.success("Updated " + field);
    };

    const handleCancel = (field) => {
        if (!stepData) return;
        if (field === "status") setStatus(stepData.status);
        if (field === "priority") setPriority(stepData.priority);
        if (field === "description")
            setDescription(stepData.stage_description || "");
        if (field === "deadline") setDeadline(stepData.deadline || "");
        setEditField(null);
    };

    const handleOpenPopover = (event, step) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const popoverHeight = 300;
        const spaceBelow = window.innerHeight - rect.bottom;

        let top;
        if (spaceBelow < popoverHeight) {
            top = rect.top + window.scrollY - popoverHeight;
        } else {
            top = rect.bottom + window.scrollY;
        }

        setPopoverPosition({ top, left: rect.left + window.scrollX - 280 });
        setSelectedStep(step);
    };

    const handleClosePopover = () => {
        setPopoverPosition(null);
        setSelectedStep(null);
    };

    const handleMemberUpdate = (userId, isAdded) => {
        if (!projectData || !selectedStep) return;

        const updatedStep = { ...selectedStep };
        if (isAdded) {
            const memberToAdd = projectData.all_members.find(
                (m) => m.user_id === userId
            );
            if (memberToAdd) {
                updatedStep.members = [...updatedStep.members, memberToAdd];
            }
        } else {
            updatedStep.members = updatedStep.members.filter(
                (m) => m.user_id !== userId
            );
        }

        setStepData(updatedStep);
        setSelectedStep(updatedStep);
    };

    const handleTabChange = (newTab) => {
        setSearchParams({ tab: newTab });
    };

    if (!projectData || !department || !stepData) {
        return (
            <div className="tw-flex tw-items-center tw-justify-center tw-h-screen">
                <div className="tw-h-12 tw-w-12 tw-border-2 tw-border-blue-500 tw-border-t-transparent tw-rounded-full tw-animate-spin"></div>
                <p className="tw-ml-4">Loading step…</p>
            </div>
        );
    }

    return (
        <div className="tw-flex tw-flex-col tw-h-full tw-bg-gray-100">
            {/* Header */}
            <header className="tw-px-4 tw-py-2 tw-bg-white tw-border-b tw-flex-shrink-0">
                <div className="tw-flex tw-flex-col md:tw-flex-row tw-justify-between tw-gap-2">
                    <div>
                        <nav
                            aria-label="Breadcrumb"
                            className="tw-text-sm tw-text-gray-500 tw-mb-2"
                        >
                            <Link to="/projects" className="hover:tw-underline">
                                Projects
                            </Link>
                            <span className="tw-mx-2">/</span>
                            <Link
                                to={`/projects/${projectId}`}
                                className="hover:tw-underline"
                            >
                                {projectData?.project_name}
                            </Link>
                            <span className="tw-mx-2">/</span>
                            <Link
                                to={`/projects/${projectId}/departments/${department.department_id}`}
                                className="hover:tw-underline"
                            >
                                {department?.dept_name}
                            </Link>
                            <span className="tw-mx-2">/</span>
                            <span className="tw-font-medium tw-text-gray-700">
                                {stepData?.stage_name}
                            </span>
                        </nav>
                        <h1 className="tw-text-xl tw-font-bold tw-text-gray-900">
                            {stepData?.stage_name}
                        </h1>
                    </div>
                    {stepData?.stage_id !== requirement_gathering_id ? (
                        <button
                            onClick={() => setShowFiles(true)}
                            className="tw-flex tw-items-center tw-gap-1 tw-text-gray-600 hover:tw-text-gray-800 tw-bg-gray-100 hover:tw-bg-gray-200 tw-px-3 tw-py-2 tw-rounded-md tw-text-sm"
                        >
                            <ChevronLeft className="tw-w-5 tw-h-5" />
                            <span>Show files</span>
                        </button>
                    ) : (
                        <div className="tw-flex tw-justify-end tw-overflow-hidden tw-mt-4">
                            <div className="tw-flex">
                                <button
                                    onClick={() => handleTabChange("details")}
                                    className={`tw-px-4 tw-py-2 tw-flex tw-items-center tw-gap-1 tw-border tw-rounded-tl-md tw-rounded-bl-md ${activeTab === "details"
                                        ? "tw-bg-blue-600 tw-text-white"
                                        : "tw-bg-white tw-text-gray-700 hover:tw-bg-gray-100"
                                        }`}
                                >
                                    <Settings className="tw-w-4 tw-h-4" />
                                    Details
                                </button>
                                <button
                                    onClick={() => handleTabChange("process")}
                                    className={`tw-px-4 tw-py-2 tw-flex tw-items-center tw-gap-1 tw-border tw-rounded-tr-md tw-rounded-br-md ${activeTab === "process"
                                        ? "tw-bg-blue-600 tw-text-white"
                                        : "tw-bg-white tw-text-gray-700 hover:tw-bg-gray-100"
                                        }`}
                                >
                                    <FileText className="tw-w-4 tw-h-4" />
                                    Files
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </header>

            <div className="tw-flex tw-flex-1 tw-overflow-hidden">
                {activeTab === "details" ? (
                    <div className="tw-flex tw-flex-col lg:tw-flex-row tw-flex-1 tw-min-w-0">
                        {/* Main Content: Chat */}
                        <div className="tw-w-full lg:tw-w-2/3 xl:tw-w-3/4 tw-flex tw-flex-col">
                            <SubTaskList />
                        </div>

                        {/* Details Panel */}
                        <aside className="tw-w-full lg:tw-w-1/3 xl:tw-w-1/4 tw-bg-white tw-border-l tw-flex tw-flex-col">
                            <div className="tw-p-2 tw-border-b">
                                <h3 className="tw-text-xl tw-font-semibold tw-text-gray-900">
                                    Step Details
                                </h3>
                            </div>

                            <div className="tw-flex-1 tw-overflow-y-auto">
                                <div className="tw-p-6 tw-space-y-6">
                                    {/* Status & Priority */}
                                    <div className="">
                                        <div>
                                            <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-500">
                                                Status
                                            </label>
                                            {editField === 'status' ? (
                                                <div className="tw-flex tw-items-center tw-gap-2 tw-mt-1">
                                                    <select
                                                        value={status}
                                                        onChange={(e) => setStatus(e.target.value)}
                                                        className="tw-p-1 tw-border tw-rounded-md"
                                                    >
                                                        {statusOptions.map((option) => (
                                                            <option key={option.value} value={option.value}>
                                                                {option.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <button onClick={() => handleSave('status')} className="tw-text-green-600 hover:tw-underline">Save</button>
                                                    <button onClick={() => handleCancel('status')} className="tw-text-red-600 hover:tw-underline">Cancel</button>
                                                </div>
                                            ) : (
                                                <div className="tw-flex tw-items-center tw-gap-2 tw-mt-1">
                                                    <span
                                                        className={`tw-px-3 tw-py-1 tw-rounded-full tw-text-sm tw-font-medium tw-border ${statusColors[stepData.status]
                                                            }`}
                                                    >
                                                        {statusOptions.find(
                                                            (o) => o.value === stepData.status
                                                        )?.label || "Unknown"}
                                                    </span>
                                                    {canEdit("status") && (
                                                        <button
                                                            onClick={() => setEditField("status")}
                                                            className="tw-text-gray-400 hover:tw-text-gray-600"
                                                        >
                                                            <Pencil className="tw-w-4 tw-h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Description */}
                                    <div>
                                        <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-500">
                                            Description
                                        </label>
                                        <p className="tw-mt-1 tw-text-gray-800 tw-bg-gray-50 tw-p-3 tw-rounded-md">
                                            {stepData.stage_description || "No description provided."}
                                        </p>
                                    </div>

                                    {/* Assignee & Deadline */}
                                    <div className="tw-space-y-4">
                                        <div>
                                            <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-500">
                                                Members
                                            </label>
                                            <div className="tw-flex tw-items-center tw-gap-2 tw-mt-1">
                                                <div className="tw-flex -tw-space-x-2">
                                                    {stepData.members?.slice(0, 5).map((member) => {
                                                        const user = companyUsers.find(
                                                            (u) => u.id === member.user_id
                                                        );
                                                        return (
                                                            <div
                                                                key={member.user_id}
                                                                className="tw-w-8 tw-h-8 tw-bg-blue-100 tw-rounded-full tw-flex tw-items-center tw-justify-center tw-ring-2 tw-ring-white"
                                                                title={user ? user.name : ""}
                                                            >
                                                                <span className="tw-text-xs tw-font-semibold tw-text-blue-600">
                                                                    {getUserInitialsFromName(user?.name)}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                    {stepData.members?.length > 5 && (
                                                        <div className="tw-w-8 tw-h-8 tw-bg-gray-200 tw-rounded-full tw-flex tw-items-center tw-justify-center tw-ring-2 tw-ring-white">
                                                            <span className="tw-text-xs">
                                                                +{stepData.members.length - 5}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                                {stepData.members?.length === 0 && (
                                                    <span className="tw-text-gray-500">Unassigned</span>
                                                )}
                                                {canEdit("assignee") && (
                                                    <div className="tw-relative">
                                                        <button
                                                            onClick={(e) => handleOpenPopover(e, stepData)}
                                                            className="tw-ml-2 tw-text-gray-400 hover:tw-text-gray-600"
                                                        >
                                                            <Users className="tw-w-5 tw-h-5" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="tw-block tw-text-sm tw-font-medium tw-text-gray-500">
                                                Deadline
                                            </label>
                                            {editField === 'deadline' ? (
                                                <div className="tw-flex tw-items-center tw-gap-2 tw-mt-1">
                                                    <input
                                                        type="date"
                                                        value={deadline ? deadline.split('T')[0] : ''}
                                                        onChange={(e) => setDeadline(e.target.value)}
                                                        className="tw-p-1 tw-border tw-rounded-md"
                                                    />
                                                    <button onClick={() => handleSave('deadline')} className="tw-text-green-600 hover:tw-underline">Save</button>
                                                    <button onClick={() => handleCancel('deadline')} className="tw-text-red-600 hover:tw-underline">Cancel</button>
                                                </div>
                                            ) : (
                                                <div className="tw-flex tw-items-center tw-gap-2 tw-mt-1">
                                                    <span className="tw-text-gray-800">
                                                        {stepData.deadline
                                                            ? new Date(stepData.deadline).toLocaleDateString()
                                                            : "—"}
                                                    </span>
                                                    {canEdit("deadline") && (
                                                        <button
                                                            onClick={() => setEditField("deadline")}
                                                            className="tw-text-gray-400 hover:tw-text-gray-600"
                                                        >
                                                            <Pencil className="tw-w-4 tw-h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </aside>
                    </div>
                ) : (
                    <ProcessFiles projectId={projectId} stepId={stepId} refreshKey={uploadTick} incomingFileIds={uploadedIds} />
                )}
            </div>

            {popoverPosition && selectedStep && (
                <MemberSelectionPopover
                    isOpen={Boolean(popoverPosition)}
                    onClose={handleClosePopover}
                    allMembers={companyUsers.filter((user) =>
                        projectData?.all_members.some((pm) => pm.user_id === user.id)
                    )}
                    selectedMembers={(selectedStep.members || []).map((m) => m.user_id)}
                    projectId={projectId}
                    stageId={selectedStep.stage_id}
                    token={token}
                    onUpdate={handleMemberUpdate}
                    position={popoverPosition}
                    department_id={departmentId}
                />
            )}

            {/* Slide-out files */}
            {showFiles && (
                <div
                    className="tw-fixed tw-inset-0 tw-bg-black tw-bg-opacity-50 tw-z-100"
                    onClick={() => setShowFiles(false)}
                >
                    <div
                        className="tw-fixed tw-right-0 tw-top-0 tw-h-full tw-w-full sm:tw-w-96 tw-bg-white tw-shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="tw-flex tw-justify-between tw-items-center tw-p-4 tw-border-b">
                            <h3 className="tw-text-lg tw-font-semibold">Step Files</h3>
                            <button onClick={() => setShowFiles(false)}>
                                <X className="tw-text-gray-500" />
                            </button>
                        </div>
                        <div className="tw-p-4">
                            <DocumentUploader
                                projectId={projectId}
                                compact
                                onUploaded={(ids) => {
                                    setUploadedIds(ids);
                                    setUploadTick((t) => t + 1);
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StepDetailsPage;