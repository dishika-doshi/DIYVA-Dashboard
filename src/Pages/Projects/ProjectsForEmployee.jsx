import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useRecoilState } from "recoil";
import { backendUrl } from "../../Utils/constant";
import { FolderKanban, Activity, CheckCircle2, Gauge, CalendarDays, Building2, Handshake } from "lucide-react";
import { motion } from "framer-motion";
import { SearchField, EmptyState } from "../../Components/Shared/ListUI";
import {
    StatCard, StatGrid, StatusChip, ProgressBar, Toolbar, SortMenu,
    TableCard, Th, Td, TableSkeleton, Initials, Popover,
} from "../../Components/Shared/PortfolioUI";
import { formatDate } from "../../Utils/Functions/utils";
import { toast } from "react-toastify";
import {
    projectListAtom,
    projectCurrentPageAtom,
} from "../../State/projects";
import Pagination from "../../Components/Shared/Pagination";
import OutsideClickHandler from "../../hooks/OutsideClickHandler";
import WorkflowMenu from "./WorkflowMenu";

const ProjectsForEmployee = () => {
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
    const token = localStorage.getItem("token");

    const [popoverVisible, setPopoverVisible] = useState(null);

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

    const handleClearFilters = () => {
        setSearchTerm("");
    };

    const colCount = 7;
    const pageActive = sortedProjects.filter((p) => /active|progress/i.test(p.status || "")).length;
    const pageDone = sortedProjects.filter((p) => /complet|finish/i.test(p.status || "")).length;
    const avgProgress = sortedProjects.length
        ? Math.round(sortedProjects.reduce((s, p) => s + (Number(p.completion_percentage) || 0), 0) / sortedProjects.length)
        : 0;
    const toggleSort = (key) =>
        setSortConfig((cur) => ({ key, direction: cur.key === key && cur.direction === "asc" ? "desc" : "asc" }));

    return (
        <div className="tw-flex tw-h-full tw-flex-col">
            <div className="pj-page tw-mx-auto tw-w-full tw-max-w-7xl">
                <div className="page-hero">
                    <span className="ph-tile"><FolderKanban size={22} /></span>
                    <div className="ph-titles">
                        <span className="ph-eyebrow">Workspace</span>
                        <h1>Projects</h1>
                        <span className="ph-sub">Track every project, its partner and how far along it is</span>
                    </div>
                </div>

                <StatGrid compact>
                    <StatCard compact index={0} icon={FolderKanban} label="Total projects" value={meta?.total_count ?? projects.length} tone="brand" />
                    <StatCard compact index={1} icon={Activity} label="Active · this page" value={pageActive} tone="warn" />
                    <StatCard compact index={2} icon={CheckCircle2} label="Completed · this page" value={pageDone} tone="ok" />
                    <StatCard compact index={3} icon={Gauge} label="Avg progress · this page" value={`${avgProgress}%`} tone="brand" />
                </StatGrid>

                {/* Toolbar */}
                <Toolbar compact>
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
                <TableCard className="projects-table-scroll thin-scroll">
                    <thead>
                        <tr>
                            <Th sortable active={sortConfig.key === "project_name"} direction={sortConfig.direction} onSort={() => toggleSort("project_name")}>Project</Th>
                            <Th sortable active={sortConfig.key === "client_company_name"} direction={sortConfig.direction} onSort={() => toggleSort("client_company_name")}>Company</Th>
                            <Th sortable active={sortConfig.key === "partner_name"} direction={sortConfig.direction} onSort={() => toggleSort("partner_name")}>Partner / Customer</Th>
                            <Th sortable active={sortConfig.key === "created_at"} direction={sortConfig.direction} onSort={() => toggleSort("created_at")}>Created</Th>
                            <Th>Status</Th>
                            <Th>Progress</Th>
                            <Th align="right">Engineering Workflow</Th>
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
                                            to={`/projects/${project.project_id}/extraction`}
                                            className="tw-flex tw-items-center tw-gap-3 tw-font-semibold hover:tw-underline"
                                            style={{ color: "var(--brand)" }}
                                        >
                                            <span className="dx-icon-box tw-h-8 tw-w-8 tw-shrink-0 tw-rounded-lg">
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
                                    <Td style={{ textAlign: "right" }}>
                                        <WorkflowMenu project={project} />
                                    </Td>
                                </motion.tr>
                            ))
                        )}
                    </tbody>
                </TableCard>

                {/* Empty State */}
                {sortedProjects.length === 0 && !loading && (
                    <div className="dx-card">
                        <EmptyState icon={FolderKanban} title="No projects found" text="No projects match your current search criteria.">
                            <button onClick={handleClearFilters} className="dx-btn dx-btn-primary">Clear filters</button>
                        </EmptyState>
                    </div>
                )}

                {/* Pagination */}
                {meta && (
                    <div className="dx-card pj-pager">
                        <Pagination
                            currentPage={currentPage}
                            totalPages={meta.total_pages}
                            onPageChange={setCurrentPage}
                            itemsPerPage={itemsPerPage}
                            onItemsPerPageChange={setItemsPerPage}
                            totalItems={meta.total_count}
                            showing={meta.showing}
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProjectsForEmployee;
