import PageBar from "../../Components/Shared/PageBar";
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { listProcesses } from "../../Services/workflowApi";
import { ChevronLeft, Box } from "lucide-react";
import QRF3DViewer from "../../Components/projects/QRF3DViewer";
import { buildGeometry, generatePurlinMembers, generateGirtMembers, getPurlinSpacing } from "../../Utils/qrfGeometryBuilder";
import { getPurlinDesign, listPurlinDesigns } from "../../Services/windApi";
import { computePurlinGirtSummary } from "../../Utils/purlinGirtHelper";

export default function QRF3DViewPage() {
    const navigate = useNavigate();
    const location = useLocation();

    const { projectId: routeProjectId } = useParams();
    const [searchParams] = useSearchParams();
    const stateProcess = location.state?.processData;
    const [fetchedProcess, setFetchedProcess] = useState(null);
    const [processLoading, setProcessLoading] = useState(false);
    const [processError, setProcessError] = useState("");

    // Opened by link or refresh (no router state): load the approved QRF from the
    // backend for this project, or the one named in ?process=<id>.
    useEffect(() => {
        if (stateProcess || !routeProjectId) return undefined;
        let cancelled = false;
        setProcessLoading(true);
        setProcessError("");
        listProcesses(routeProjectId)
            .then((rows) => {
                const wanted = searchParams.get("process");
                // The 3D frame is always built from the latest APPROVED revision.
                const pick = wanted
                    ? rows.find((r) => r.process_id === wanted)
                    : rows.find((r) => r.approvedVersion);
                if (!cancelled) setFetchedProcess(pick?.approvedVersion || null);
            })
            .catch((e) => {
                if (!cancelled) setProcessError(e.message || "Could not load the QRF.");
            })
            .finally(() => {
                if (!cancelled) setProcessLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [stateProcess, routeProjectId, searchParams]);

    const effectiveProcessData = stateProcess || fetchedProcess;

    const [purlinGirtData, setPurlinGirtData] = useState(null);
    const [purlinGirtSummary, setPurlinGirtSummary] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!effectiveProcessData?.project_id || !effectiveProcessData?.process_id) {
            setLoading(false);
            return;
        }

        const loadPurlinGirt = async () => {
            try {
                const designs = await listPurlinDesigns(effectiveProcessData.project_id, { limit: 50 });
                // Prefer a design linked to this QRF process; otherwise use the newest design of the project.
                const linked = designs.filter((d) => d.process_id && d.process_id === effectiveProcessData.process_id);
                const matched = (linked.length ? linked : designs)[0];
                if (!matched?.design_run_id) {
                    setPurlinGirtData(null);
                    setPurlinGirtSummary(null);
                    setLoading(false);
                    return;
                }
                const detail = await getPurlinDesign(matched.design_run_id);
                setPurlinGirtData(detail || null);
                setPurlinGirtSummary(detail ? computePurlinGirtSummary(detail) : null);
            } catch (err) {
                console.error("Failed to load purlin-girt data:", err);
                setPurlinGirtData(null);
                setPurlinGirtSummary(null);
            } finally {
                setLoading(false);
            }
        };

        loadPurlinGirt();
    }, [effectiveProcessData]);

    useEffect(() => {
        console.log("[QRF3DViewPage] effectiveProcessData", effectiveProcessData);
    }, [effectiveProcessData]);

    const geometry = useMemo(() => {
        if (!effectiveProcessData?.process_json) return null;
        try {
            const rawGeometry = buildGeometry(effectiveProcessData.process_json);
            if (!rawGeometry) return null;

            // Remove the coarse longitudinal_roof lines; real purlins come from the
            // purlin-girt design run spacing and must not be hard-coded.
            let members = rawGeometry.members.filter((m) => m.type !== "longitudinal_roof");

            const designSpacingMm = purlinGirtData ? getPurlinSpacing(purlinGirtData) : null;
            console.log("[QRF3DViewPage] purlin spacing mm:", designSpacingMm);

            if (designSpacingMm) {
                const purlinMembers = generatePurlinMembers(rawGeometry, purlinGirtData);
                members = [...members, ...purlinMembers];

                const girtMembers = generateGirtMembers(rawGeometry, purlinGirtData);
                members = [...members, ...girtMembers];
            }

            const result = { ...rawGeometry, members };
            console.log("[QRF3DViewPage] geometry nodes:", result.nodes.length, "members:", result.members.length);
            return result;
        } catch (err) {
            console.error("Failed to build QRF geometry:", err);
            return null;
        }
    }, [effectiveProcessData, purlinGirtData]);

    if (processLoading) {
        return (
            <div className="tw-min-h-[50vh] tw-flex tw-items-center tw-justify-center tw-text-sm tw-text-gray-500">
                Loading approved QRF…
            </div>
        );
    }

    if (!effectiveProcessData) {
        return (
            <div className="tw-min-h-screen tw-flex tw-items-center tw-justify-center tw-bg-gray-50 tw-p-4">
                <div className="tw-bg-white tw-rounded-lg tw-shadow-sm tw-border tw-border-red-200 tw-p-6 tw-max-w-md tw-w-full">
                    <h2 className="tw-text-lg tw-font-semibold tw-text-gray-800 tw-mb-2">No approved QRF found</h2>
                    <p className="tw-text-sm tw-text-gray-600 tw-mb-4">
                        {processError || "Approve a QRF for this project first, then open the 3D frame from the QRF screen."}
                    </p>
                    <button
                        onClick={() => navigate(-1)}
                        className="tw-flex tw-items-center tw-gap-2 tw-text-sm tw-text-blue-600 hover:tw-text-blue-700"
                    >
                        <ChevronLeft size={16} />
                        Go Back
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="fit-page">
            <PageBar
                icon={Box} title="3D Frame Geometry" onBack={() => navigate(-1)}
                text={["Generated from approved QRF", effectiveProcessData?.process_name, purlinGirtSummary].filter(Boolean).join(" · ")}
            />

            {/* Viewer */}
            <div className="tw-flex-1 tw-min-h-0 tw-relative tw-overflow-hidden tw-bg-white">
                {loading ? (
                    <div className="tw-flex tw-items-center tw-justify-center tw-h-full tw-text-gray-500">
                        <p className="tw-text-sm">Loading 3D geometry...</p>
                    </div>
                ) : geometry ? (
                    <div className="tw-absolute tw-inset-0">
                        <QRF3DViewer nodes={geometry.nodes} members={geometry.members} slabs={geometry.slabs || []} />
                    </div>
                ) : (
                    <div className="tw-flex tw-flex-col tw-items-center tw-justify-center tw-h-full tw-text-gray-500 tw-p-6">
                        <div className="tw-text-lg tw-font-medium tw-mb-2">No geometry available</div>
                        <p className="tw-text-sm tw-text-center tw-max-w-md">
                            The selected QRF does not contain enough dimension or joint coordinate data to generate a 3D frame view.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}