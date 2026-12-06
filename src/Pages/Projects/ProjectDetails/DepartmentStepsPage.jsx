import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
    ListTodo,
    Clock,
    CheckCircle,
    AlertCircle,
    Pause,
    User,
    Search,
    X,
    Users,
    Menu,
    ChevronLeft,
    MessageSquare,
} from "lucide-react";
import { backendUrl } from "../../../Utils/constant";
import MemberSelectionPopover from "../../../Components/projects/MemberSelectionPopover";
import { useRecoilValue } from "recoil";
import { extractBasicEmployeeListAtom } from "../../../State/employee";
import { getUserInitialsFromName } from "../../../Utils/Functions/utils";
import { ChatInterface } from "./ChatInterface";

const DepartmentStepsPage = () => {
    const { projectId, departmentId } = useParams();
    const navigate = useNavigate();
    const token = localStorage.getItem("token");
    const companyUsers = useRecoilValue(extractBasicEmployeeListAtom);

    const [projectData, setProjectData] = useState(null);
    const [department, setDepartment] = useState(null);
    const [steps, setSteps] = useState([]);
    const [filteredSteps, setFilteredSteps] = useState([]);

    // filters
    const [searchTerm, setSearchTerm] = useState("");
    const [priorityFilter] = useState("All");

    // popover state
    const [popoverPosition, setPopoverPosition] = useState(null);
    const [selectedStage, setSelectedStage] = useState(null);

    // responsive state
    const [, setIsMobileMenuOpen] = useState(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const [, setIsTablet] = useState(
        window.innerWidth >= 768 && window.innerWidth < 1024
    );

    // Mobile tab toggle state - "steps" or "chat"
    const [mobileActiveTab, setMobileActiveTab] = useState("steps");

    // loading / error
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Handle responsive breakpoints
    useEffect(() => {
        const handleResize = () => {
            const width = window.innerWidth;
            setIsMobile(width < 768);
            setIsTablet(width >= 768 && window.innerWidth < 1024);
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const fetchProjectData = async () => {
        setLoading(true);
        try {
            const projectRes = await fetch(`${backendUrl}/project/get-projects/${projectId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!projectRes.ok) {
                const err = await projectRes.json();
                throw new Error(err.message || "Failed to load project");
            }

            const projectJson = await projectRes.json();
            const data = projectJson.data;

            setProjectData(data);

            const dept = data.departments.find(
                (d) => d.department_id === departmentId
            );
            if (!dept) throw new Error("Department not found");
            setDepartment(dept);

            const departmentStages = data.stages.filter(
                (s) => s.department_id === departmentId
            );
            setSteps(departmentStages);
        } catch (err) {
            setError(err.message);
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProjectData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, departmentId, token]);

    // filtering
    useEffect(() => {
        let result = [...steps];
        if (searchTerm) {
            result = result.filter((s) =>
                s.stage_name.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }
        if (priorityFilter !== "All") {
            result = result.filter((s) => s.priority === Number(priorityFilter));
        }
        setFilteredSteps(result);
    }, [steps, searchTerm, priorityFilter]);

    const handleStepClick = (s) => {
        navigate(`/projects/${projectId}/departments/${departmentId}/steps/${s.stage_id}`);
        setIsMobileMenuOpen(false);
    };

    const handleOpenPopover = (event, stage) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const popoverWidth = 280;
        const popoverHeight = 300;
        const spacing = 8;

        let top = rect.bottom + window.scrollY + spacing;
        let left = rect.left + window.scrollX - popoverWidth + 60;

        // Mobile adjustments
        if (isMobile) {
            // Center popover on mobile
            left = (window.innerWidth - popoverWidth) / 2;
            top = Math.min(top, window.innerHeight - popoverHeight - 20);
        } else {
            // Ensure popover doesn't go off-screen horizontally
            if (left < 0) {
                left = spacing;
            }
            if (left + popoverWidth > window.innerWidth) {
                left = window.innerWidth - popoverWidth - spacing;
            }

            // Ensure popover doesn't go off-screen vertically
            const spaceBelow = window.innerHeight - rect.bottom;
            if (spaceBelow < popoverHeight) {
                top = rect.top + window.scrollY - popoverHeight - spacing;
            }
        }

        setPopoverPosition({ top, left });
        setSelectedStage(stage);
    };

    const handleClosePopover = () => {
        setPopoverPosition(null);
        setSelectedStage(null);
    };

    const handleMemberUpdate = (userId, isAdded) => {
        setSteps(prevSteps => {
            return prevSteps.map(step => {
                if (step.stage_id === selectedStage.stage_id) {
                    let newMembers;
                    if (isAdded) {
                        const memberToAdd = projectData.all_members.find(m => m.user_id === userId);
                        newMembers = memberToAdd ? [...step.members, memberToAdd] : step.members;
                    } else {
                        newMembers = step.members.filter(m => m.user_id !== userId);
                    }
                    return { ...step, members: newMembers };
                }
                return step;
            });
        });
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case "completed":
                return <CheckCircle className="tw-text-green-500" />;
            case "in_progress":
                return <Clock className="tw-text-blue-500" />;
            case "blocked":
                return <AlertCircle className="tw-text-red-500" />;
            case "not_started":
            default:
                return <Pause className="tw-text-gray-400" />;
        }
    };

    if (loading) {
        return (
            <div className="tw-flex tw-items-center tw-justify-center tw-h-screen">
                <div className="tw-h-12 tw-w-12 tw-border-2 tw-border-blue-500 tw-border-t-transparent tw-rounded-full tw-animate-spin"></div>
                <p className="tw-ml-4 tw-text-sm sm:tw-text-base">Loading…</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="tw-p-4 sm:tw-p-8 tw-text-center tw-text-red-600 tw-text-sm sm:tw-text-base">
                Error: {error}
            </div>
        );
    }

    return (
        <div className="tw-h-full tw-flex tw-flex-col tw-bg-gray-50">
            {/* Header */}
            <header className="tw-mb-4 sm:tw-mb-6 tw-flex-shrink-0 tw-bg-white tw-p-4 sm:tw-p-6 tw-shadow-sm">
                {/* Breadcrumb Navigation - Hide on very small screens */}
                <nav aria-label="Breadcrumb" className="tw-text-xs sm:tw-text-sm tw-text-gray-500 tw-mb-3 sm:tw-mb-4 tw-hidden sm:tw-block tw-overflow-x-auto tw-whitespace-nowrap">
                    <Link to="/projects" className="hover:tw-underline">
                        Projects
                    </Link>
                    <span className="tw-mx-2">/</span>
                    <Link to={`/projects/${projectId}`} className="hover:tw-underline">
                        {projectData?.project_name}
                    </Link>
                    <span className="tw-mx-2">/</span>
                    <span className="tw-font-medium tw-text-gray-700">
                        {department?.dept_name}
                    </span>
                </nav>

                {/* Header with back button on mobile */}
                <div className="tw-flex tw-justify-between tw-items-start sm:tw-items-center tw-gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="tw-p-2 tw-text-gray-600 hover:tw-bg-gray-100 tw-rounded-lg sm:tw-hidden tw-flex-shrink-0"
                        aria-label="Go back"
                    >
                        <ChevronLeft className="tw-h-5 tw-w-5" />
                    </button>
                    <div className="tw-min-w-0 tw-flex-1">
                        <h1 className="tw-text-lg sm:tw-text-2xl tw-font-bold tw-text-gray-900 tw-truncate">
                            {department?.dept_name}
                        </h1>
                        <p className="tw-text-xs sm:tw-text-sm tw-text-gray-500 tw-mt-1 tw-line-clamp-1">
                            {department?.dept_description}
                        </p>
                    </div>
                </div>
            </header>

            {/* Mobile Tab Navigation - Show only on mobile */}
            <div className="md:tw-hidden tw-bg-white tw-border-b tw-border-gray-200 tw-flex tw-flex-shrink-0">
                <button
                    onClick={() => setMobileActiveTab("steps")}
                    className={`tw-flex-1 tw-py-3 tw-px-4 tw-font-medium tw-text-sm tw-flex tw-items-center tw-justify-center tw-gap-2 tw-transition-colors ${mobileActiveTab === "steps"
                        ? "tw-text-blue-600 tw-border-b-2 tw-border-blue-600 tw-bg-blue-50"
                        : "tw-text-gray-600 hover:tw-text-gray-900"
                        }`}
                >
                    <ListTodo className="tw-h-4 tw-w-4" />
                    Steps
                </button>
                <button
                    onClick={() => setMobileActiveTab("chat")}
                    className={`tw-flex-1 tw-py-3 tw-px-4 tw-font-medium tw-text-sm tw-flex tw-items-center tw-justify-center tw-gap-2 tw-transition-colors ${mobileActiveTab === "chat"
                        ? "tw-text-blue-600 tw-border-b-2 tw-border-blue-600 tw-bg-blue-50"
                        : "tw-text-gray-600 hover:tw-text-gray-900"
                        }`}
                >
                    <MessageSquare className="tw-h-4 tw-w-4" />
                    Chat
                </button>
            </div>

            {/* Main Content - Responsive two-column or tabbed layout */}
            <div className="tw-flex-1 tw-flex tw-flex-col md:tw-flex-row tw-gap-4 tw-overflow-hidden">

                {/* Left Column - Steps List (Desktop) / Mobile Tab Content */}
                <div className={`tw-w-full md:tw-w-2/5 tw-flex tw-flex-col tw-overflow-hidden tw-min-h-0 ${isMobile && mobileActiveTab === "chat" ? "tw-hidden" : ""
                    }`}>
                    {/* Filters - Responsive stacking */}
                    <div className="tw-bg-white tw-p-3 sm:tw-p-4 tw-rounded-lg tw-shadow-sm tw-flex tw-flex-col gap-3 tw-mb-4 tw-flex-shrink-0">
                        <div className="tw-relative">
                            <Search className="tw-absolute tw-left-3 tw-top-1/2 tw-translate-y-[-50%] tw-text-gray-400 tw-h-4 tw-w-4" />
                            <input
                                type="text"
                                className="tw-w-full tw-pl-10 tw-py-2 tw-text-sm tw-border tw-border-gray-300 tw-rounded-md focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-500"
                                placeholder="Search steps…"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>

                        {/* <div className="tw-flex tw-gap-2 tw-flex-wrap">
                            <select
                                className="tw-py-2 tw-px-3 tw-text-sm tw-border tw-border-gray-300 tw-rounded-md tw-flex-1 tw-min-w-max focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-500"
                                value={priorityFilter}
                                onChange={(e) => setPriorityFilter(e.target.value)}
                            >
                                {getUniquePriorities().map((p) => (
                                    <option key={p} value={p}>
                                        {p === "All" ? "All Priorities" : p}
                                    </option>
                                ))}
                            </select>

                            {(searchTerm || priorityFilter !== "All") && (
                                <button
                                    onClick={clearFilters}
                                    className="tw-flex tw-items-center tw-gap-1 tw-px-3 tw-py-2 tw-text-sm tw-text-gray-600 tw-bg-gray-100 hover:tw-bg-gray-200 tw-rounded-md tw-transition-colors"
                                    aria-label="Clear filters"
                                >
                                    <X className="tw-h-4 tw-w-4" />
                                    <span className="tw-hidden sm:tw-inline">Clear</span>
                                </button>
                            )}
                        </div> */}
                    </div>

                    {/* Steps List - Scrollable */}
                    <div className="tw-bg-white tw-rounded-lg tw-shadow-sm tw-flex-1 tw-overflow-y-auto tw-min-h-0">
                        <ul className="tw-divide-y tw-divide-gray-200">
                            {filteredSteps.map((s) => (
                                <li key={s.stage_id} className="hover:tw-bg-gray-50 tw-transition-colors">
                                    <div className="tw-flex tw-items-center tw-justify-between tw-gap-3">
                                        {/* Left section - Icon and title */}
                                        <div className="tw-flex tw-items-center tw-gap-3 tw-min-w-0 tw-p-2">
                                            <div
                                                className="tw-flex-shrink-0 tw-text-blue-500 tw-cursor-pointer"
                                                onClick={() => handleStepClick(s)}
                                            >
                                                <ListTodo className="tw-h-5 tw-w-5" />
                                            </div>
                                            <div className="tw-min-w-0">
                                                <p
                                                    className="tw-text-sm sm:tw-text-base tw-font-medium tw-truncate tw-cursor-pointer hover:tw-text-blue-600"
                                                    onClick={() => handleStepClick(s)}
                                                >
                                                    {s.stage_name}
                                                </p>
                                                <p className="tw-text-xs sm:tw-text-sm tw-text-gray-500 tw-truncate">
                                                    {s.stage_description}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Right section - Priority, status, members */}
                                        <div className="tw-flex tw-items-center tw-justify-end tw-gap-2 sm:tw-gap-4">
                                            {/* Priority badge */}
                                            {/* <span
                                                className={`tw-text-xs tw-px-2 tw-py-1 tw-rounded-full tw-whitespace-nowrap ${getPriorityColor(
                                                    s.priority
                                                )}`}
                                            >
                                                P{s.priority}
                                            </span> */}

                                            {/* Status icon */}
                                            <div className="tw-flex-shrink-0" title={s.status.replace('_', ' ')}>
                                                {getStatusIcon(s.status)}
                                            </div>

                                            {/* Members avatars - Hide on mobile, show on tablet+ */}
                                            <div className="tw-hidden sm:tw-flex tw-items-center tw-gap-1">
                                                <div className="tw-flex -tw-space-x-2">
                                                    {s.members?.slice(0, 2).map(member => {
                                                        const user = companyUsers.find(u => u.id === member.user_id);
                                                        return (
                                                            <div
                                                                key={member.user_id}
                                                                className="tw-w-7 tw-h-7 tw-bg-blue-100 tw-rounded-full tw-flex tw-items-center tw-justify-center tw-ring-2 tw-ring-white"
                                                                title={user ? user.name : ''}
                                                            >
                                                                <span className="tw-text-xs tw-font-semibold tw-text-blue-600">
                                                                    {getUserInitialsFromName(user?.name || '')}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                {s.members?.length > 2 && (
                                                    <span className="tw-text-xs tw-text-gray-500 tw-px-1">
                                                        +{s.members.length - 2}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Users button */}
                                            <button
                                                onClick={(e) => handleOpenPopover(e, s)}
                                                className="tw-p-2 tw-text-gray-500 hover:tw-bg-gray-100 tw-rounded-full tw-flex-shrink-0 tw-transition-colors"
                                                aria-label="Manage members"
                                            >
                                                <Users className="tw-h-4 tw-w-4 sm:tw-h-5 sm:tw-w-5" />
                                            </button>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>

                        {/* Empty state */}
                        {filteredSteps.length === 0 && (
                            <div className="tw-text-center tw-py-12 sm:tw-py-16 tw-text-gray-500">
                                <ListTodo className="tw-w-10 sm:tw-w-12 tw-h-10 sm:tw-h-12 tw-mx-auto tw-mb-4" />
                                <p className="tw-text-sm sm:tw-text-lg">
                                    {steps.length ? "No matching steps" : "No steps available"}
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column - Chat Interface */}
                {/* Desktop: Always visible | Mobile: Only visible when chat tab is active */}
                <div className={`tw-w-full md:tw-w-3/5 tw-flex tw-flex-col tw-overflow-hidden ${isMobile && mobileActiveTab === "steps" ? "tw-hidden" : ""
                    }`}>
                    <div className="tw-h-full tw-flex tw-flex-col tw-bg-white tw-rounded-lg tw-shadow-sm">
                        <ChatInterface />
                    </div>
                </div>
            </div>

            {/* Popover */}
            {popoverPosition && selectedStage && (
                <MemberSelectionPopover
                    isOpen={Boolean(popoverPosition)}
                    onClose={handleClosePopover}
                    allMembers={companyUsers.filter(user =>
                        projectData?.all_members?.some(pm => pm.user_id === user.id)
                    )}
                    selectedMembers={(selectedStage.members || []).map(m => m.user_id)}
                    projectId={projectId}
                    stageId={selectedStage.stage_id}
                    token={token}
                    onUpdate={(userId, isAdded) => {
                        handleMemberUpdate(userId, isAdded);
                    }}
                    position={popoverPosition}
                    department_id={departmentId}
                />
            )}
        </div>
    );
};

export default DepartmentStepsPage;
