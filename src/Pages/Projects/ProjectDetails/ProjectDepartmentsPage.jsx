import PageBar from "../../../Components/Shared/PageBar";
import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
    FolderKanban,
    Clock,
    CheckCircle,
    AlertCircle,
    Pause,
} from "lucide-react";
import { useRecoilValue } from "recoil";
import { userAccountState, userIdState } from "../../../State/User";
import { toast } from "react-toastify";
import { backendUrl } from "../../../Utils/constant";

const ProjectDepartmentsPage = () => {
    const userAccount = useRecoilValue(userAccountState);
    const { projectId } = useParams();
    const navigate = useNavigate();
    const userId = useRecoilValue(userIdState);
    const token = localStorage.getItem("token");

    const [projectData, setProjectData] = useState(null);
    const [accessibleDepartments, setAccessibleDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchProject = async () => {
            setLoading(true);
            try {
                const res = await fetch(
                    `${backendUrl}/project/get-projects/${projectId}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(err.message || "Failed to load project");
                }
                const response = await res.json();
                const data = response.data;
                const meta = response.meta;
                setProjectData(data);

                if (meta?.has_full_access) {
                    setAccessibleDepartments(data.departments || []);
                } else {
                    const userDepts = (data.departments || []).filter((d) =>
                        d.members.some((m) => m.user_id === userId)
                    );
                    setAccessibleDepartments(userDepts);
                }
            } catch (err) {
                setError(err.message);
                toast.error(err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchProject();
    }, [projectId, userId, token]);

    const getUserRole = (dept) => {
        const member = dept.members?.find((m) => m.user_id === userId);
        if (!member) return "guest";
        const deptAccess = member.department_access?.find(
            (da) => da.department_id === dept.department_id
        );
        return deptAccess?.access_level || "guest";
    };

    const computeProgress = (dept) => {
        const deptStages =
            projectData?.stages?.filter(
                (s) => s.department_id === dept.department_id
            ) || [];
        if (!deptStages.length) return 0;
        const done = deptStages.filter((s) => s.is_completed).length;
        return Math.round((done / deptStages.length) * 100);
    };

    const getStatusIcon = (pct) => {
        if (pct === 100)
            return <CheckCircle className="tw-w-4 tw-h-4 tw-text-green-500" />;
        if (pct === 0)
            return <Pause className="tw-w-4 tw-h-4 tw-text-gray-400" />;
        return <Clock className="tw-w-4 tw-h-4 tw-text-blue-500" />;
    };

    if (loading) {
        return (
            <div className="tw-flex tw-items-center tw-justify-center tw-min-h-screen tw-bg-gray-50">
                <div className="tw-text-center">
                    <div className="tw-w-10 tw-h-10 tw-border-2 tw-border-blue-500 tw-border-t-transparent tw-rounded-full tw-animate-spin tw-mx-auto"></div>
                    <p className="tw-mt-3 tw-text-gray-600">Loading project...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="tw-flex tw-items-center tw-justify-center tw-min-h-screen tw-bg-gray-50">
                <div className="tw-text-center tw-max-w-md tw-p-6 tw-bg-white tw-rounded-lg tw-shadow">
                    <AlertCircle className="tw-w-12 tw-h-12 tw-text-red-500 tw-mx-auto tw-mb-4" />
                    <h2 className="tw-text-lg tw-font-semibold tw-text-gray-900 tw-mb-2">
                        Error Loading Project
                    </h2>
                    <p className="tw-text-gray-600">{error}</p>
                    <button
                        onClick={() => navigate("/projects")}
                        className="tw-mt-4 tw-px-4 tw-py-2 tw-bg-blue-500 tw-text-white tw-rounded-md hover:tw-bg-blue-600 tw-transition-colors"
                    >
                        Back to Projects
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="fit-page">
            <PageBar icon={FolderKanban} title={projectData?.project_name} text={projectData?.client_company_name} onBack={() => navigate("/projects")} />

            {/* Table */}
            <div className="dx-card fit-table dx-scroll">
                    <table className="tw-min-w-full tw-text-sm">
                        <thead>
                            <tr>
                                <th scope="col">Department</th>
                                <th scope="col">Description</th>
                                <th scope="col">Progress</th>
                                <th scope="col">Stages</th>
                                <th scope="col">Access</th>
                                <th scope="col">Status</th>
                            </tr>
                        </thead>

                        <tbody className="tw-divide-y">
                            {accessibleDepartments.map((dept) => {
                                const deptStages =
                                    projectData?.stages?.filter(
                                        (s) => s.department_id === dept.department_id
                                    ) || [];
                                const total = deptStages.length;
                                const done = deptStages.filter((s) => s.is_completed).length;
                                const pct = computeProgress(dept);

                                return (
                                    <tr
                                        key={dept.department_id}
                                        // onClick={() =>
                                        //     navigate(
                                        //         `/projects/${projectId}/departments/${dept.department_id}`
                                        //     )
                                        // }
                                        className="hover:tw-bg-gray-50"
                                    >
                                        {/* Department */}
                                        <td onClick={() =>
                                            navigate(
                                                `/projects/${projectId}/departments/${dept.department_id}`
                                            )
                                        } className="tw-p-3 tw-font-medium tw-whitespace-normal tw-break-words tw-text-blue-600 hover:tw-underline tw-cursor-pointer">
                                            {dept.dept_name}
                                        </td>

                                        {/* Description */}
                                        <td className="tw-p-3 tw-text-gray-600">
                                            <div className="tw-line-clamp-2 tw-max-w-[280px] md:tw-max-w-[360px] lg:tw-max-w-[420px]">
                                                {dept.dept_description || "No description"}
                                            </div>
                                        </td>

                                        {/* Progress */}
                                        <td className="tw-p-3">
                                            <div className="tw-w-full tw-max-w-[220px] sm:tw-max-w-[260px] md:tw-max-w-[320px]">
                                                <div className="tw-h-2.5 tw-bg-gray-200 tw-rounded-full tw-overflow-hidden">
                                                    <div
                                                        className="tw-h-full tw-bg-blue-600 tw-rounded-full tw-transition-all"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                                <div className="tw-text-xs tw-mt-1 tw-text-gray-500 tw-whitespace-nowrap">
                                                    {pct}% complete
                                                </div>
                                            </div>
                                        </td>

                                        {/* Stages */}
                                        <td className="tw-p-3">
                                            {done}/{total}
                                        </td>

                                        {/* Access */}
                                        <td className="tw-p-3">
                                            <span className="tw-px-2 tw-py-1 tw-rounded tw-bg-gray-100 tw-capitalize">
                                                {userAccount.role === 'superadmin' ? "Admin" : getUserRole(dept)}
                                            </span>
                                        </td>

                                        {/* Status */}
                                        <td className="tw-p-3">
                                            <div className="tw-flex tw-items-center tw-gap-2">
                                                {getStatusIcon(pct)}
                                                <span className="tw-text-xs tw-whitespace-nowrap">
                                                    {pct === 100
                                                        ? "Completed"
                                                        : pct === 0
                                                            ? "Not Started"
                                                            : "In Progress"}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
            </div>
        </div>
    );
};

export default ProjectDepartmentsPage;
