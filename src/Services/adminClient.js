import { backendUrl } from "../Utils/constant";

/**
 * Shared request helper for the admin services. Resolves with the parsed body, or throws an
 * Error carrying `status`, so pages can show the message and offer a retry.
 */
export async function api(path, { method = "GET", query, body } = {}) {
  const params = new URLSearchParams();
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") params.append(key, value);
  });
  const search = params.toString();
  const isForm = body instanceof FormData; // the browser sets that content type itself

  const response = await fetch(`${backendUrl}${path}${search ? `?${search}` : ""}`, {
    method,
    headers: {
      ...(body !== undefined && !isForm && { "Content-Type": "application/json" }),
      Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
    },
    ...(body !== undefined && { body: isForm ? body : JSON.stringify(body) }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || data?.success === false) {
    const detail = typeof data?.detail === "string" ? data.detail : "";
    const error = new Error(data?.message || detail || "Something went wrong. Please try again.");
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

const num = (value, fallback) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value) : fallback);

/** The backend names its paging fields differently per endpoint; pages only see this shape. */
export function readPaging(meta, { page, limit, rows }) {
  const total = num(meta?.total_count ?? meta?.total_records, rows.length);
  const start = (page - 1) * limit;
  return {
    page: num(meta?.current_page, page),
    pages: Math.max(1, num(meta?.total_pages, Math.ceil(total / limit))),
    total,
    showing: rows.length ? `${start + 1}–${start + rows.length}` : "0",
  };
}
