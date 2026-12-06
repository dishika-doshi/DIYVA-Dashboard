import { backendUrl } from "../Utils/constant";

function getToken() {
    return localStorage.getItem("token");
}

function authHeaders() {
    const token = getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handleJsonResponse(res) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.message || data.detail || `Request failed with status ${res.status}`);
    }
    return data;
}

/**
 * Submit a QRF file to the STAAD generator.
 *
 * @param {File} qrfFile
 * @param {Object} options
 * @param {string} options.projectName
 * @param {number} [options.targetUrMin=0.85]
 * @param {number} [options.targetUrMax=1.05]
 * @param {number} [options.maxIterations=10]
 * @param {boolean} [options.runOptimization=true]
 */
export async function submitQrfToStaad(qrfFile, options = {}) {
    const {
        projectName = "Untitled Project",
        targetUrMin = 0.85,
        targetUrMax = 1.05,
        maxIterations = 10,
        runOptimization = true,
    } = options;

    const formData = new FormData();
    formData.append("qrf_file", qrfFile);
    formData.append("project_name", projectName);
    formData.append("target_ur_min", String(targetUrMin));
    formData.append("target_ur_max", String(targetUrMax));
    formData.append("max_iterations", String(maxIterations));
    formData.append("run_optimization", String(runOptimization));

    const res = await fetch(`${backendUrl}/staad/submit`, {
        method: "POST",
        headers: authHeaders(),
        body: formData,
    });

    return handleJsonResponse(res);
}

/**
 * Poll the status of a STAAD generator job.
 *
 * @param {string} jobId
 */
export async function getStaadJobStatus(jobId) {
    const res = await fetch(`${backendUrl}/staad/status/${encodeURIComponent(jobId)}`, {
        headers: authHeaders(),
    });
    return handleJsonResponse(res);
}

/**
 * Fetch the stored S3/MinIO URLs for a completed STAAD generator job.
 *
 * The backend extracts the worker ZIP and returns presigned/public URLs for
 * each logical file instead of streaming the ZIP bytes.
 *
 * @param {string} jobId
 * @returns {Promise<Object>} Response data containing job_id, project_name,
 *                            files (logical keys → URLs), all_files, and metadata.
 */
export async function downloadStaadResults(jobId) {
    const res = await fetch(`${backendUrl}/staad/download/${encodeURIComponent(jobId)}`, {
        headers: authHeaders(),
    });

    const data = await handleJsonResponse(res);
    return data.data || data;
}

/**
 * Cancel a running STAAD generator job.
 *
 * @param {string} jobId
 */
export async function cancelStaadJob(jobId) {
    const res = await fetch(`${backendUrl}/staad/cancel/${encodeURIComponent(jobId)}`, {
        method: "POST",
        headers: authHeaders(),
    });
    return handleJsonResponse(res);
}
