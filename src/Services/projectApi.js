import { toast } from "react-toastify";
import { backendUrl } from "../Utils/constant";

export const getProjectPartners = async (projectId, token) => {
  try {
    const response = await fetch(
      `${backendUrl}/project/${projectId}/partners`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch project partners");
    }

    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error("Error fetching project partners:", error);
    throw error;
  }
};

export const deleteProcess = async (token, projectId, processId) => {
  try {
    const response = await fetch(
      `${backendUrl}/project/${projectId}/processed-docs/${processId}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      toast.error("Failed to delete process");
      throw new Error(errorData.message || "Failed to delete process");
    }

    return await response.json();
  } catch (error) {
    console.error("Error deleting process:", error);
    throw error;
  }
};

export const regenerateQRF = async (token, process_id, project_id, data) => {
  try {
    const response = await fetch(
      `${backendUrl}/project/process-file/re-generate-qrf`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question: "Fill and validate",
          process_id,
          project_id,
          uploads: [
            {
              data: JSON.stringify([data]),
              type: "file:full",
              name: "file.txt",
              mime: "text/plain",
            },
          ],
          overrideConfig: {
            vars: {
              process_id,
              project_id,
              process_type: "qrf",
            },
          },
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      toast.error("Failed to regenerate QRF");
      throw new Error(errorData.message || "Failed to regenerate QRF");
    }

    return await response.json();
  } catch (error) {
    console.error("Error regenerating QRF:", error);
    throw error;
  }
};

export const deleteProjectFile = async (token, projectId, fileId) => {
  const response = await fetch(`${backendUrl}/project/${projectId}/files/${fileId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Failed to delete file");
  return data;
};
