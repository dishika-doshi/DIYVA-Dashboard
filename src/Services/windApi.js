import { toast } from "react-toastify";
import { backendUrl } from "../Utils/constant";

/**
 * Save a terrain-category override for a specific wind direction.
 *
 * NOTE: The exact endpoint path and payload shape should be confirmed with
 * the backend owner. The values below are the planned contract based on
 * VER-831.
 */
export const saveTerrainOverride = async (
  runId,
  windDirectionDeg,
  terrainCategory,
  reason,
  token
) => {
  try {
    const response = await fetch(
      `${backendUrl}/boq/calculation/${runId}/terrain-override`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          wind_direction_deg: windDirectionDeg,
          terrain_category: terrainCategory,
          reason,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.message || "Failed to save terrain override"
      );
    }

    return await response.json();
  } catch (error) {
    console.error("Error saving terrain override:", error);
    toast.error(error.message || "Failed to save terrain override.");
    throw error;
  }
};
