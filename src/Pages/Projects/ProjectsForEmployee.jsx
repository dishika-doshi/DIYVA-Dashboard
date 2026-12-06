import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useRecoilValue, useRecoilState } from "recoil";
import { backendUrl } from "../../Utils/constant";
import { ChevronRight, FolderKanban, Activity, CheckCircle2, Gauge, ShieldCheck, Loader2, X, CalendarDays, Building2, Handshake } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { PageHeader, SearchField, EmptyState, SkeletonRows } from "../../Components/Shared/ListUI";
import {
    StatCard, StatGrid, StatusChip, ProgressBar, Toolbar, SortMenu,
    TableCard, Th, Td, TableSkeleton, Initials, Popover,
} from "../../Components/Shared/PortfolioUI";
import { getDepartments } from "../../Services/departmentsApi";
import { extractBasicEmployeeListAtom } from "../../State/employee";
import { formatDate } from "../../Utils/Functions/utils";
import { toast } from "react-toastify";
import {
    projectListAtom,
    projectCurrentPageAtom,
} from "../../State/projects";
import Pagination from "../../Components/Shared/Pagination";
import OutsideClickHandler from "../../hooks/OutsideClickHandler";
import { userAccountState } from "../../State/User";

const roleOptions = ["admin", "user", "guest", "viewer"];

const ProjectsForEmployee = () => {
    const userAccount = useRecoilValue(userAccountState)
    const [projects, setProjects] = useRecoilState(projectListAtom);
    const [currentPage, setCurrentPage] = useRecoilState(projectCurrentPageAtom);
    const [loading, setLoading] = useState(false);
    const [meta, setMeta] = useState(null);
    const [itemsPerPage, setItemsPerPage] = useState(25);

    const [sortConfig, setSortConfig] = useState({
        key: "created_at",
        direction: "desc",
    });
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingProject, setEditingProject] = useState(null);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const token = localStorage.getItem("token");
    const [currentStep, setCurrentStep] = useState(1);

    const [allDepartments, setAllDepartments] = useState([]);
    const allEmployees = useRecoilValue(extractBasicEmployeeListAtom);
    const [is_submitted, set_is_submitted] = useState(false)
    const [popoverVisible, setPopoverVisible] = useState(null);

    // New project form state
    const [newProject, setNewProject] = useState({
        departments: [],
    });

    const [userManagementCollapse, setUserManagementCollapse] = useState({});

    const fetchProjects = useCallback(async (page, search = "", limit = 25) => {
        setLoading(true);
        try {
            const response = await fetch(`${backendUrl}/project/get-projects?page=${page}&search=${search}&limit=${limit}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await response.json();
            if (data.success) {
                setProjects(data.data);
                setMeta(data.meta);
                setCurrentPage(data.meta.current_page);
            }
        } catch (error) {
            console.error("Failed to fetch projects:", error);
            toast.error("Failed to fetch projects.");
        } finally {
            setLoading(false);
        }
    }, [setProjects, setCurrentPage, token]);

    useEffect(() => {
        const handler = setTimeout(() => {
            setCurrentPage(1);
            setDebouncedSearchTerm(searchTerm);
        }, 500);

        return () => {
            clearTimeout(handler);
        };
    }, [searchTerm, setCurrentPage]);

    useEffect(() => {
        fetchProjects(currentPage, debouncedSearchTerm, itemsPerPage);
    }, [currentPage, debouncedSearchTerm, fetchProjects, itemsPerPage]);

    useEffect(() => {
        setCurrentPage(1);
    }, [itemsPerPage, setCurrentPage]);

    useEffect(() => {
        const getAllDepartments = async () => {
            const response = await getDepartments("active");
            // console.log(response.data);
            const normalizedDepartments = (response.data || []).map(d => ({
                ...d,
                departmentName: d.dept_name,
            }));
            setAllDepartments(normalizedDepartments);
        };
        getAllDepartments();
    }, []);


    // Toggle department selection - INITIALLY ALL USERS UNCHECKED
    const toggleDepartment = (deptId) => {
        const exists = newProject.departments.find(
            (d) => d.department_id === deptId
        );
        if (exists) {
            // Remove department
            setNewProject((p) => ({
                ...p,
                departments: p.departments.filter((d) => d.department_id !== deptId),
            }));
        } else {
            // Add department with NO users initially (all unchecked)
            const dept = allDepartments.find((d) => d.department_id === deptId);
            if (dept) {
                setNewProject((p) => ({
                    ...p,
                    departments: [
                        ...p.departments,
                        {
                            department_id: dept.department_id,
                            departmentName: dept.departmentName,
                            description: dept.description,
                            users: [], // Start with empty users array - all unchecked
                        },
                    ],
                }));
            }
        }
    };

    // User management functions
    const toggleUserInDepartment = (deptId, userId) => {
        setNewProject(prev => ({
            ...prev,
            departments: prev.departments.map(dept => {
                if (dept.department_id === deptId) {
                    const userExists = dept.users.find(u => u.id === userId);
                    if (userExists) {
                        // Remove user
                        return {
                            ...dept,
                            users: dept.users.filter(u => u.id !== userId),
                        };
                    } else {
                        // Add user
                        const employee = allEmployees.find(e => e.id === userId);
                        if (employee) {
                            return {
                                ...dept,
                                users: [...dept.users, {
                                    id: employee.id,
                                    name: employee.name,
                                    role: "user"
                                }]
                            };
                        }
                    }
                }
                return dept;
            })
        }));
    };

    const changeUserRole = (deptId, userId, role) => {
        setNewProject(prev => ({
            ...prev,
            departments: prev.departments.map(dept => {
                if (dept.department_id === deptId) {
                    return {
                        ...dept,
                        users: dept.users.map(user =>
                            user.id === userId ? { ...user, role } : user
                        )
                    };
                }
                return dept;
            })
        }));
    };

    // Sorted, filtered, searched projects
    // const sortedProjects = [...projects].sort((a, b) => {
    //     if (!sortConfig.key) return 0;
    //     if (a[sortConfig.key] < b[sortConfig.key])
    //         return sortConfig.direction === "asc" ? -1 : 1;
    //     if (a[sortConfig.key] > b[sortConfig.key])
    //         return sortConfig.direction === "asc" ? 1 : -1;
    //     return 0;
    // });

    // Replace the sortedProjects logic with this improved version:

    const sortedProjects = [...projects].sort((a, b) => {
        if (!sortConfig.key) return 0;

        // Get values and handle null/undefined
        let aVal = a[sortConfig.key];
        let bVal = b[sortConfig.key];

        // Handle null/undefined - push them to the end
        if (aVal == null && bVal == null) return 0;
        if (aVal == null) return 1;
        if (bVal == null) return -1;

        // Convert to lowercase for case-insensitive string comparison
        if (typeof aVal === 'string') aVal = aVal.toLowerCase();
        if (typeof bVal === 'string') bVal = bVal.toLowerCase();

        // Compare values
        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
    });

    // Edit project handler: fetch full details
    const handleAccessProject = (project) => {
        // Renamed from handleEditProject
        setIsEditModalOpen(true);
        setLoadingDetails(true);
        fetch(`${backendUrl}/project/get-projects/${project.project_id}`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.success && data.data) {
                    setEditingProject(data.data);

                    // Transform API data to form format
                    const formattedProject = {
                        departments: data.data.departments
                            ? data.data.departments.map((apiDept) => {
                                const departmentUsers = (apiDept.members || []).map(member => {
                                    const employee = allEmployees.find(e => e.id === member.user_id);
                                    const access = member.department_access && member.department_access[0];
                                    return {
                                        id: member.user_id,
                                        name: employee ? employee.name : "Unknown User",
                                        role: access ? access.access_level : "user",
                                    };
                                });

                                return {
                                    department_id: apiDept.department_id,
                                    departmentName: apiDept.dept_name,
                                    description: apiDept.dept_description,
                                    users: departmentUsers,
                                };
                            })
                            : [],
                    };

                    const existingDepartmentIds = allDepartments.map(
                        (d) => d.department_id
                    );

                    const newDepartments =
                        data.data.departments
                            ?.filter(
                                (apiDept) =>
                                    !existingDepartmentIds.includes(apiDept.department_id)
                            )
                            .map((apiDept) => ({
                                department_id: apiDept.department_id,
                                departmentName: apiDept.dept_name,
                                description: apiDept.dept_description,
                                isCollapsed: true,
                                userRoles: {
                                    user1: "employee",
                                    user2: "employee",
                                    user3: "employee",
                                    user4: "employee",
                                    user5: "employee",
                                },
                            })) || [];

                    if (newDepartments.length > 0) {
                        setAllDepartments((prev) => [...prev, ...newDepartments]);
                    }

                    setNewProject(formattedProject);
                } else {
                    setEditingProject(null);
                }
                setLoadingDetails(false);
            })
            .catch(() => {
                setLoadingDetails(false);
                setEditingProject(null);
            });
    };

    // Update project access
    const handleUpdateAccess = async () => {
        if (!editingProject) return;

        set_is_submitted(true);

        const updateData = {
            project_id: editingProject.project_id,
            department_access: newProject.departments.map((dept) => ({
                department_id: dept.department_id,
                users: dept.users.map((user) => ({
                    user_id: user.id,
                    access_level: user.role,
                })),
            })),
        };

        try {
            const response = await fetch(`${backendUrl}/project/create-project-member`, {
                method: "POST", // or "PUT"
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(updateData),
            });

            const data = await response.json();

            if (response.ok && data.success) {
                toast.success("Project access updated successfully");
                closeModal();
            } else {
                toast.error(
                    "Failed to update project access: " +
                    (data.message || "Unknown error")
                );
            }
        } catch (error) {
            console.error("Update error:", error);
            toast.error("Failed to update project access");
        } finally {
            set_is_submitted(false);
        }
    };

    // Reset form
    const resetForm = () => {
        setNewProject({
            departments: [],
        });
    };

    const handleClearFilters = () => {
        setSearchTerm("");
    };

    const handleNext = () => {
        setCurrentStep(currentStep + 1);
    };

    // Close modal
    const closeModal = () => {
        setIsEditModalOpen(false);
        setEditingProject(null);
        resetForm();
        setCurrentStep(1);
    };


    // Close dropdowns when clicking outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (!e.target.closest(".dropdown-container")) {
                // Do nothing
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const renderDepartmentSelection = () => (
        <div className="tw-grid tw-grid-cols-1 tw-gap-2.5 md:tw-grid-cols-2">
            {allDepartments.map((dept) => {
                const isSelected = newProject.departments.some(
                    (d) => d.department_id === dept.department_id
                );
                return (
                    <label
                        key={dept.department_id}
                        className="tw-flex tw-cursor-pointer tw-items-center tw-gap-3 tw-rounded-xl tw-px-3.5 tw-py-3 tw-transition-all"
                        style={{
                            background: isSelected ? "var(--brand-soft)" : "var(--surface)",
                            border: `1px solid ${isSelected ? "var(--brand)" : "var(--line)"}`,
                            boxShadow: isSelected ? "0 0 0 3px var(--brand-ring)" : "none",
                        }}
                    >
                        <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleDepartment(dept.department_id)}
                            className="tw-h-4 tw-w-4 tw-shrink-0"
                            style={{ accentColor: "var(--brand)" }}
                        />
                        <span className="dx-title tw-truncate tw-text-sm tw-font-medium" title={dept.departmentName}>
                            {dept.departmentName}
                        </span>
                    </label>
                );
            })}
        </div>
    );

    const renderUserManagement = () => (
        <div className="tw-space-y-3">
            {newProject.departments.map((dept) => {
                const open = !!userManagementCollapse[dept.department_id];
                return (
                    <div key={dept.department_id} className="tw-overflow-hidden tw-rounded-xl" style={{ border: "1px solid var(--line)", background: "var(--surface-2)" }}>
                        <button
                            type="button"
                            className="tw-flex tw-w-full tw-items-center tw-justify-between tw-gap-3 tw-p-4 tw-text-left"
                            onClick={() =>
                                setUserManagementCollapse((prev) => ({
                                    ...prev,
                                    [dept.department_id]: !prev[dept.department_id],
                                }))
                            }
                            aria-expanded={open}
                        >
                            <div className="tw-min-w-0 tw-flex-1">
                                <h4 className="dx-title tw-truncate tw-text-sm tw-font-semibold">{dept.departmentName}</h4>
                                {dept.description && <p className="dx-text-3 tw-truncate tw-text-xs">{dept.description}</p>}
                            </div>
                            <span className="dx-chip dx-chip-muted">{dept.users?.length || 0} users</span>
                            <ChevronRight className={`dx-text-3 tw-h-5 tw-w-5 tw-shrink-0 tw-transition-transform ${open ? "tw-rotate-90" : ""}`} />
                        </button>
                        {open && (
                            <div className="dx-scroll tw-max-h-64 tw-space-y-1 tw-overflow-y-auto tw-p-3" style={{ background: "var(--surface)", borderTop: "1px solid var(--line)" }}>
                                {allEmployees.map((employee) => {
                                    const isAssigned = dept.users.some((u) => u.id === employee.id);
                                    const assignedUser = dept.users.find((u) => u.id === employee.id);
                                    return (
                                        <div
                                            key={employee.id}
                                            className="tw-flex tw-items-center tw-justify-between tw-gap-3 tw-rounded-lg tw-px-2.5 tw-py-2"
                                            style={{ background: isAssigned ? "var(--brand-soft)" : "transparent" }}
                                        >
                                            <label className="tw-flex tw-flex-1 tw-cursor-pointer tw-items-center tw-gap-2.5">
                                                <input
                                                    type="checkbox"
                                                    checked={isAssigned}
                                                    onChange={() => toggleUserInDepartment(dept.department_id, employee.id)}
                                                    className="tw-h-4 tw-w-4"
                                                    style={{ accentColor: "var(--brand)" }}
                                                />
                                                <Initials first={employee.name?.split(" ")[0]} last={employee.name?.split(" ")[1]} size={26} />
                                                <span className="dx-title tw-text-sm">{employee.name}</span>
                                            </label>
                                            {isAssigned && (
                                                <select
                                                    value={assignedUser.role}
                                                    onChange={(e) => changeUserRole(dept.department_id, employee.id, e.target.value)}
                                                    className="dx-input"
                                                    style={{ height: 32, width: "auto", fontSize: 12, paddingRight: 28 }}
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    {roleOptions.map((role) => (
                                                        <option key={role} value={role}>
                                                            {role}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );

    const isSuperadmin = userAccount.role === "superadmin";
    const colCount = isSuperadmin ? 7 : 6;
    const pageActive = sortedProjects.filter((p) => /active|progress/i.test(p.status || "")).length;
    const pageDone = sortedProjects.filter((p) => /complet|finish/i.test(p.status || "")).length;
    const avgProgress = sortedProjects.length
        ? Math.round(sortedProjects.reduce((s, p) => s + (Number(p.completion_percentage) || 0), 0) / sortedProjects.length)
        : 0;
    const toggleSort = (key) =>
        setSortConfig((cur) => ({ key, direction: cur.key === key && cur.direction === "asc" ? "desc" : "asc" }));

    return (
        <div className="tw-flex tw-h-full tw-flex-col">
            <div className="tw-mx-auto tw-flex tw-h-full tw-w-full tw-max-w-7xl tw-flex-col">
                <PageHeader icon={FolderKanban} title="Projects" subtitle="Track every project, its partner and how far along it is" />

                <StatGrid>
                    <StatCard index={0} icon={FolderKanban} label="Total projects" value={meta?.total_count ?? projects.length} tone="brand" />
                    <StatCard index={1} icon={Activity} label="Active · this page" value={pageActive} tone="warn" />
                    <StatCard index={2} icon={CheckCircle2} label="Completed · this page" value={pageDone} tone="ok" />
                    <StatCard index={3} icon={Gauge} label="Avg progress · this page" value={`${avgProgress}%`} tone="brand" />
                </StatGrid>

                {/* Toolbar */}
                <Toolbar>
                    <SearchField
                        value={searchTerm}
                        onChange={setSearchTerm}
                        placeholder="Search by project, company, or partner…"
                        className="tw-w-full md:tw-w-[360px]"
                    />
                    <div className="tw-ml-auto">
                        <SortMenu
                            value={sortConfig}
                            onChange={setSortConfig}
                            options={[
                                { key: "created_at", label: "Date created", hint: "When the project was added", icon: CalendarDays, kind: "date" },
                                { key: "project_name", label: "Project name", hint: "Alphabetical by title", icon: FolderKanban, kind: "text" },
                                { key: "client_company_name", label: "Company", hint: "Client company name", icon: Building2, kind: "text" },
                                { key: "partner_name", label: "Partner / customer", hint: "Assigned partner", icon: Handshake, kind: "text" },
                            ]}
                        />
                    </div>
                </Toolbar>

                {/* Projects Table */}
                <TableCard>
                    <thead>
                        <tr>
                            <Th sortable active={sortConfig.key === "project_name"} direction={sortConfig.direction} onSort={() => toggleSort("project_name")}>Project</Th>
                            <Th sortable active={sortConfig.key === "client_company_name"} direction={sortConfig.direction} onSort={() => toggleSort("client_company_name")}>Company</Th>
                            <Th sortable active={sortConfig.key === "partner_name"} direction={sortConfig.direction} onSort={() => toggleSort("partner_name")}>Partner / Customer</Th>
                            <Th sortable active={sortConfig.key === "created_at"} direction={sortConfig.direction} onSort={() => toggleSort("created_at")}>Created</Th>
                            <Th>Status</Th>
                            <Th>Progress</Th>
                            {isSuperadmin && <Th align="right">Access</Th>}
                        </tr>
                    </thead>
                    <tbody>
                        {loading && sortedProjects.length === 0 ? (
                            <TableSkeleton cols={colCount} rows={7} />
                        ) : (
                            sortedProjects.map((project, i) => (
                                <motion.tr
                                    key={project.project_id}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: Math.min(i, 12) * 0.025, duration: 0.25 }}
                                    className="hover:tw-bg-[var(--surface-2)]"
                                >
                                    <Td>
                                        <Link
                                            to={`/projects/${project.project_id}`}
                                            className="tw-flex tw-items-center tw-gap-3 tw-font-semibold hover:tw-underline"
                                            style={{ color: "var(--brand)" }}
                                        >
                                            <span className="dx-icon-box tw-h-9 tw-w-9 tw-shrink-0 tw-rounded-lg">
                                                <FolderKanban size={16} />
                                            </span>
                                            <span className="tw-max-w-[280px] tw-truncate">{project.project_name}</span>
                                        </Link>
                                    </Td>
                                    <Td className="dx-text-2">{project.client_company_name || "—"}</Td>
                                    <Td>
                                        <div className="tw-relative">
                                            <button
                                                type="button"
                                                className="tw-flex tw-items-center tw-gap-2 hover:tw-opacity-80"
                                                style={{ cursor: project.partner_details ? "pointer" : "default" }}
                                                onClick={() => project.partner_details && setPopoverVisible(popoverVisible === project.project_id ? null : project.project_id)}
                                            >
                                                {project.partner_name ? (
                                                    <>
                                                        <Initials first={project.partner_details?.first_name || project.partner_name?.split(" ")[0]} last={project.partner_details?.last_name || project.partner_name?.split(" ")[1]} src={project.partner_details?.profile_url} size={26} />
                                                        <span className="dx-title tw-text-[13.5px]">{project.partner_name}</span>
                                                    </>
                                                ) : (
                                                    <span className="dx-text-3">—</span>
                                                )}
                                            </button>
                                            {popoverVisible === project.project_id && project.partner_details && (
                                                <OutsideClickHandler onOutsideClick={() => setPopoverVisible(null)}>
                                                    <Popover>
                                                        <div className="tw-mb-3 tw-flex tw-items-center tw-gap-3">
                                                            <Initials first={project.partner_details.first_name} last={project.partner_details.last_name} src={project.partner_details.profile_url} size={44} />
                                                            <div className="tw-min-w-0">
                                                                <div className="dx-title tw-truncate tw-font-bold">{`${project.partner_details.first_name} ${project.partner_details.last_name}`}</div>
                                                                <div className="dx-text-3 tw-text-xs tw-capitalize">{project.partner_details.account_type}</div>
                                                            </div>
                                                        </div>
                                                        <dl className="tw-space-y-1.5 tw-text-[13px]">
                                                            <div className="tw-flex tw-gap-2"><dt className="dx-text-3 tw-w-12 tw-shrink-0">Email</dt><dd className="dx-title tw-break-all">{project.partner_details.email || "N/A"}</dd></div>
                                                            <div className="tw-flex tw-gap-2">
                                                                <dt className="dx-text-3 tw-w-12 tw-shrink-0">Phone</dt>
                                                                <dd className="dx-title">
                                                                    {project.partner_details?.phone_numbers?.[0]?.phone_number
                                                                        ? `+${project.partner_details.phone_numbers[0].phone_number_extension} ${project.partner_details.phone_numbers[0].phone_number}`
                                                                        : "N/A"}
                                                                </dd>
                                                            </div>
                                                        </dl>
                                                    </Popover>
                                                </OutsideClickHandler>
                                            )}
                                        </div>
                                    </Td>
                                    <Td className="dx-text-2">{formatDate(project.created_at)}</Td>
                                    <Td>
                                        <StatusChip status={project.status} />
                                    </Td>
                                    <Td>
                                        <ProgressBar value={project.completion_percentage} status={project.status} />
                                    </Td>
                                    {isSuperadmin && (
                                        <Td style={{ textAlign: "right" }}>
                                            <button onClick={() => handleAccessProject(project)} className="dx-btn dx-btn-ghost dx-btn-sm">
                                                <ShieldCheck size={14} />
                                                Manage access
                                            </button>
                                        </Td>
                                    )}
                                </motion.tr>
                            ))
                        )}
                    </tbody>
                </TableCard>

                {/* Empty State */}
                {sortedProjects.length === 0 && !loading && (
                    <div className="dx-card tw-mt-4">
                        <EmptyState icon={FolderKanban} title="No projects found" text="No projects match your current search criteria.">
                            <button onClick={handleClearFilters} className="dx-btn dx-btn-primary">Clear filters</button>
                        </EmptyState>
                    </div>
                )}

                {/* Pagination */}
                {meta && (
                    <Pagination
                        currentPage={currentPage}
                        totalPages={meta.total_pages}
                        onPageChange={setCurrentPage}
                        itemsPerPage={itemsPerPage}
                        onItemsPerPageChange={setItemsPerPage}
                        totalItems={meta.total_count}
                        showing={meta.showing}
                    />
                )}

                {/* Manage access wizard */}
                <AnimatePresence>
                    {isEditModalOpen && (
                        <motion.div
                            key="access-modal"
                            className="tw-fixed tw-inset-0 tw-z-100 tw-flex tw-items-center tw-justify-center tw-p-4"
                            style={{ background: "rgba(8,14,28,.55)", backdropFilter: "blur(6px)" }}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                        >
                            <motion.div
                                role="dialog"
                                aria-modal="true"
                                initial={{ opacity: 0, y: 24, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                                className="dx-card tw-flex tw-max-h-[90vh] tw-w-full tw-max-w-3xl tw-flex-col tw-overflow-hidden tw-p-0"
                                style={{ boxShadow: "var(--shadow-pop)" }}
                            >
                                <div className="tw-flex tw-items-start tw-justify-between tw-gap-4 tw-px-6 tw-py-5" style={{ background: "linear-gradient(120deg,var(--banner-a),var(--banner-b))", borderBottom: "1px solid var(--line)" }}>
                                    <div>
                                        <div className="tw-mb-2 tw-flex tw-items-center tw-gap-1.5" aria-label={`Step ${currentStep} of 2`}>
                                            {[1, 2].map((s) => (
                                                <span key={s} className="tw-h-1.5 tw-w-10 tw-rounded-full tw-transition-all" style={{ background: s <= currentStep ? "var(--brand)" : "var(--line-strong)" }} />
                                            ))}
                                            <span className="dx-text-3 tw-ml-2 tw-text-xs tw-font-semibold">Step {currentStep} of 2</span>
                                        </div>
                                        <h2 className="dx-title tw-text-xl tw-font-bold">
                                            {currentStep === 1 && "Select departments"}
                                            {currentStep === 2 && "Manage users"}
                                        </h2>
                                    </div>
                                    <button onClick={closeModal} className="dx-icon-btn" aria-label="Close">
                                        <X size={18} />
                                    </button>
                                </div>

                                <div className="dx-scroll tw-min-h-[320px] tw-flex-1 tw-overflow-y-auto tw-px-6 tw-py-5">
                                    {loadingDetails ? (
                                        <SkeletonRows n={4} />
                                    ) : (
                                        <>
                                            {currentStep === 1 && renderDepartmentSelection()}
                                            {currentStep === 2 && renderUserManagement()}
                                        </>
                                    )}
                                </div>

                                {!loadingDetails && (
                                    <div className="tw-flex tw-items-center tw-justify-between tw-gap-3 tw-px-6 tw-py-4" style={{ background: "var(--surface-2)", borderTop: "1px solid var(--line)" }}>
                                        <div>
                                            {currentStep > 1 && (
                                                <button onClick={() => setCurrentStep(currentStep - 1)} className="dx-btn dx-btn-ghost">Back</button>
                                            )}
                                        </div>
                                        <div className="tw-flex tw-gap-3">
                                            <button onClick={closeModal} className="dx-btn dx-btn-ghost">Cancel</button>
                                            {currentStep < 2 ? (
                                                <button
                                                    onClick={handleNext}
                                                    disabled={currentStep === 1 && newProject.departments.length === 0}
                                                    className="dx-btn dx-btn-primary"
                                                >
                                                    Next
                                                </button>
                                            ) : (
                                                <button onClick={handleUpdateAccess} disabled={is_submitted} className="dx-btn dx-btn-primary tw-min-w-[120px]">
                                                    {is_submitted ? (<><Loader2 size={16} className="dx-spin" />Submitting…</>) : "Submit"}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default ProjectsForEmployee;
