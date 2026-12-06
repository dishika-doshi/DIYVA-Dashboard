const STORAGE_KEY = "boqPurlinGirtRuns";

export const getPurlinGirtRuns = () => {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
        return {};
    }
};

export const setPurlinGirtRun = (processId, data) => {
    try {
        const runs = getPurlinGirtRuns();
        runs[processId] = {
            design_run_id: data.design_run_id,
            project_id: data.project_id,
            process_id: processId,
            status: data.status || "completed",
            created_at: data.created_at || new Date().toISOString(),
            completed_at: data.completed_at || null,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
    } catch {
        /* ignore localStorage errors */
    }
};

export const removePurlinGirtRun = (processId) => {
    try {
        const runs = getPurlinGirtRuns();
        if (runs[processId]) {
            delete runs[processId];
            localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
        }
    } catch {
        /* ignore localStorage errors */
    }
};

export const computePurlinGirtSummary = (designData) => {
    if (!designData || !Array.isArray(designData.members)) return null;

    const purlinMembers = designData.members.filter((m) =>
        m.member_type?.toLowerCase().includes("purlin")
    );

    if (purlinMembers.length === 0) return null;

    const totalPurlins = purlinMembers.reduce((sum, m) => {
        const qty =
            m.quantity ??
            m.inputs_snapshot?.quantity ??
            0;
        return sum + (Number(qty) || 0);
    }, 0);

    const spacings = new Set();
    purlinMembers.forEach((m) => {
        const spacing =
            m.spacing_mm ??
            m.inputs_snapshot?.spacing_mm ??
            m.inputs_snapshot?.optimized_spacing_mm ??
            null;
        if (spacing !== null && spacing !== undefined) {
            spacings.add(Number(spacing));
        }
    });

    const spacingArr = Array.from(spacings);
    const spacingText =
        spacingArr.length === 1
            ? `${spacingArr[0].toFixed(0)} mm c/c`
            : spacingArr.length > 1
            ? `${Math.min(...spacingArr).toFixed(0)}–${Math.max(...spacingArr).toFixed(0)} mm`
            : null;

    if (!totalPurlins) return null;
    return spacingText
        ? `${totalPurlins} purlins @ ${spacingText}`
        : `${totalPurlins} purlins`;
};
