import React, { useMemo, useState } from "react";
import { GoogleMap, LoadScript, Marker, Polyline } from "@react-google-maps/api";
import {
    AlertTriangle,
    CheckCircle,
    ChevronDown,
    ChevronUp,
    MapPin,
    PenLine,
    Save,
} from "lucide-react";
import { toast } from "react-toastify";
import { saveTerrainOverride } from "../../Services/windApi";
import { googleMapsApiKey } from "../../Utils/constant";

const DIRECTIONS = [0, 90, 180, 270];

const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

const offsetPoint = (lat, lng, distanceM, bearingDeg) => {
    const R = 6371000;
    const brng = toRad(bearingDeg);
    const latRad = toRad(lat);
    const lngRad = toRad(lng);
    const dR = distanceM / R;
    const newLat = Math.asin(
        Math.sin(latRad) * Math.cos(dR) +
            Math.cos(latRad) * Math.sin(dR) * Math.cos(brng)
    );
    const newLng =
        lngRad +
        Math.atan2(
            Math.sin(brng) * Math.sin(dR) * Math.cos(latRad),
            Math.cos(dR) - Math.sin(latRad) * Math.sin(newLat)
        );
    return { lat: toDeg(newLat), lng: toDeg(newLng) };
};

const confidenceBadge = (confidence) => {
    const styles = {
        high: "tw-bg-green-100 tw-text-green-700",
        medium: "tw-bg-yellow-100 tw-text-yellow-700",
        low: "tw-bg-red-100 tw-text-red-700",
    };
    return (
        <span
            className={`tw-text-xs tw-px-2 tw-py-0.5 tw-rounded-full tw-font-medium ${
                styles[confidence] || styles.low
            }`}
        >
            {confidence || "unknown"}
        </span>
    );
};

const formatNum = (val, digits = 2) =>
    val !== undefined && val !== null ? Number(val).toFixed(digits) : "—";

const EvidenceImages = ({ evidence }) => {
    if (!evidence) return null;
    const { overview, tiles } = evidence;
    return (
        <div className="tw-space-y-4">
            {overview?.url && (
                <div>
                    <div className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-mb-1">
                        Overview
                    </div>
                    <img
                        src={overview.url}
                        alt="Terrain overview"
                        className="tw-w-full tw-max-h-80 tw-object-contain tw-rounded tw-border tw-border-gray-200"
                        crossOrigin="anonymous"
                    />
                </div>
            )}
            {tiles?.length > 0 && (
                <div>
                    <div className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-mb-2">
                        Segment Tiles
                    </div>
                    <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-3">
                        {tiles.map((tile, idx) => (
                            <div key={idx} className="tw-space-y-1">
                                <img
                                    src={tile.url}
                                    alt={`Tile ${idx + 1}`}
                                    className="tw-w-full tw-h-28 tw-object-cover tw-rounded tw-border tw-border-gray-200"
                                    crossOrigin="anonymous"
                                />
                                <div className="tw-text-[10px] tw-text-gray-500 tw-text-center">
                                    {tile.distance_m !== undefined && `${tile.distance_m} m`}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const ClassificationsPanel = ({ title, data }) => {
    if (!data) return null;
    const list = data.classifications || data.segments || [];
    return (
        <div>
            <div className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-mb-1">{title}</div>
            <div className="tw-text-xs tw-text-gray-600 tw-mb-2">{data.notes}</div>
            {list.length > 0 && (
                <div className="tw-overflow-x-auto">
                    <table className="tw-w-full tw-text-xs tw-border tw-border-gray-200 tw-rounded-md">
                        <thead className="tw-bg-gray-50">
                            <tr>
                                <th className="tw-px-2 tw-py-1 tw-text-left tw-font-medium tw-text-gray-600">Segment</th>
                                <th className="tw-px-2 tw-py-1 tw-text-left tw-font-medium tw-text-gray-600">Category</th>
                                <th className="tw-px-2 tw-py-1 tw-text-left tw-font-medium tw-text-gray-600">Confidence</th>
                            </tr>
                        </thead>
                        <tbody className="tw-divide-y tw-divide-gray-100">
                            {list.map((item, idx) => (
                                <tr key={idx}>
                                    <td className="tw-px-2 tw-py-1">{item.segment_index ?? item.index ?? idx + 1}</td>
                                    <td className="tw-px-2 tw-py-1">{item.terrain_category ?? item.category ?? "—"}</td>
                                    <td className="tw-px-2 tw-py-1">{confidenceBadge(item.confidence)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

const TerrainMap = ({ center, direction, segments, maxDistance }) => {
    if (!googleMapsApiKey) {
        return (
            <div className="tw-bg-gray-50 tw-border tw-border-gray-200 tw-rounded tw-p-4 tw-text-sm tw-text-gray-500 tw-text-center">
                Google Maps API key is not configured. Use the overview and tile
                images below for terrain evidence.
            </div>
        );
    }

    const upwindPoint = offsetPoint(center.lat, center.lng, maxDistance || 2000, direction);
    const path = [
        upwindPoint,
        ...segments.map((s) => ({ lat: s.center_lat, lng: s.center_lng })).filter((p) => p.lat != null && p.lng != null),
        { lat: center.lat, lng: center.lng },
    ];

    return (
        <LoadScript googleMapsApiKey={googleMapsApiKey}>
            <GoogleMap
                mapContainerStyle={{ width: "100%", height: "320px" }}
                center={{ lat: center.lat, lng: center.lng }}
                zoom={15}
                mapTypeId="satellite"
                options={{
                    disableDefaultUI: true,
                    zoomControl: true,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: false,
                }}
            >
                <Marker
                    position={{ lat: center.lat, lng: center.lng }}
                    title="Project site"
                    icon={{ url: "http://maps.google.com/mapfiles/ms/icons/blue-dot.png" }}
                />
                {segments.map((s, idx) =>
                    s.center_lat != null && s.center_lng != null ? (
                        <Marker
                            key={idx}
                            position={{ lat: s.center_lat, lng: s.center_lng }}
                            title={`Segment ${idx + 1}`}
                            label={{ text: String(idx + 1), color: "white" }}
                        />
                    ) : null
                )}
                <Polyline
                    path={path}
                    options={{
                        strokeColor: "#F59E0B",
                        strokeOpacity: 0.9,
                        strokeWeight: 3,
                    }}
                />
            </GoogleMap>
        </LoadScript>
    );
};

const TerrainAnalysis = ({
    terrainProfiles,
    location,
    designHeight,
    governingK2,
    runId,
    token,
}) => {
    const profiles = useMemo(() => {
        if (Array.isArray(terrainProfiles) && terrainProfiles.length > 0) {
            return terrainProfiles;
        }
        return [];
    }, [terrainProfiles]);

    const hasDirectionalData = profiles.length > 0;

    const governingDirection = useMemo(() => {
        if (!hasDirectionalData) return null;
        const match = governingK2 != null
            ? profiles.find((p) => Math.abs(p.k2 - governingK2) < 0.001)
            : null;
        return match?.wind_direction_deg ?? profiles[0]?.wind_direction_deg ?? 0;
    }, [profiles, governingK2, hasDirectionalData]);

    const [selectedDirection, setSelectedDirection] = useState(
        governingDirection ?? profiles[0]?.wind_direction_deg ?? 0
    );
    const [isExpanded, setIsExpanded] = useState(false);
    const [overrideCategory, setOverrideCategory] = useState("");
    const [overrideReason, setOverrideReason] = useState("");
    const [saving, setSaving] = useState(false);
    const [localOverrides, setLocalOverrides] = useState({});

    const selectedProfile = useMemo(() => {
        return profiles.find((p) => p.wind_direction_deg === selectedDirection) || profiles[0];
    }, [profiles, selectedDirection]);

    if (profiles.length === 0) return null;

    const isGoverning = selectedProfile.wind_direction_deg === governingDirection;
    const activeOverride = selectedProfile._override || localOverrides[selectedDirection];
    const isLowConfidence = (selectedProfile.confidence || "").toLowerCase() !== "high";

    const handleSaveOverride = async (e) => {
        e.preventDefault();
        if (overrideCategory === "" || !overrideReason.trim()) {
            toast.error("Please select a terrain category and provide a reason.");
            return;
        }
        setSaving(true);
        try {
            await saveTerrainOverride(
                runId,
                selectedDirection,
                Number(overrideCategory),
                overrideReason.trim(),
                token
            );
            setLocalOverrides((prev) => ({
                ...prev,
                [selectedDirection]: {
                    terrain_category: Number(overrideCategory),
                    reason: overrideReason.trim(),
                },
            }));
            toast.success("Terrain override saved.");
            setOverrideCategory("");
            setOverrideReason("");
        } catch {
            // error already toasted by service
        } finally {
            setSaving(false);
        }
    };

    const segments = selectedProfile.terrain_segments || [];
    const maxDistance =
        selectedProfile.evidence?.max_analysed_distance_m ||
        (segments.length > 0 ? segments[segments.length - 1].end : 2000);

    return (
        <div className="tw-bg-white tw-rounded-lg tw-shadow-sm tw-border tw-border-gray-200 tw-overflow-hidden" data-pdf-card>
            <button
                onClick={() => setIsExpanded((v) => !v)}
                className="tw-w-full tw-px-4 tw-py-3 tw-border-b tw-border-gray-100 tw-bg-gray-50 tw-flex tw-items-center tw-justify-between tw-text-left"
            >
                <div className="tw-flex tw-items-center tw-gap-2">
                    <MapPin size={18} className="tw-text-gray-500" />
                    <h3 className="tw-text-sm tw-font-semibold tw-text-gray-800">
                        Terrain Analysis
                    </h3>
                    {isLowConfidence && (
                        <span className="tw-inline-flex tw-items-center tw-gap-1 tw-text-xs tw-font-medium tw-text-red-700 tw-bg-red-100 tw-px-2 tw-py-0.5 tw-rounded-full">
                            <AlertTriangle size={12} />
                            Review required
                        </span>
                    )}
                </div>
                {isExpanded ? <ChevronUp size={18} className="tw-text-gray-500" /> : <ChevronDown size={18} className="tw-text-gray-500" />}
            </button>

            {!isExpanded && (
                <div className="tw-px-4 tw-py-3 tw-text-sm tw-text-gray-600">
                    {hasDirectionalData
                        ? `Governing terrain profile: ${governingDirection ?? 0}° · Category ${selectedProfile.governing_terrain_category} · K2 ${formatNum(selectedProfile.k2)}`
                        : `Terrain category ${selectedProfile.governing_terrain_category} · K2 ${formatNum(selectedProfile.k2)}`}
                </div>
            )}

            {isExpanded && (
                <div className="tw-p-4 tw-space-y-5">
                    {isLowConfidence && (
                        <div className="tw-bg-red-50 tw-border tw-border-red-200 tw-rounded-md tw-p-3 tw-flex tw-items-start tw-gap-2">
                            <AlertTriangle size={16} className="tw-text-red-600 tw-mt-0.5 tw-shrink-0" />
                            <div>
                                <p className="tw-text-sm tw-font-semibold tw-text-red-800">
                                    Terrain review required
                                </p>
                                <p className="tw-text-xs tw-text-red-600">
                                    Confidence is {selectedProfile.confidence || "unknown"}. Please review the
                                    terrain evidence before engineering approval.
                                </p>
                            </div>
                        </div>
                    )}

                    {hasDirectionalData && (
                        <div className="tw-flex tw-flex-wrap tw-gap-2">
                            {DIRECTIONS.map((deg) => {
                                const profile = profiles.find((p) => p.wind_direction_deg === deg);
                                const isActive = selectedDirection === deg;
                                const isGov = deg === governingDirection;
                                if (!profile) return null;
                                return (
                                    <button
                                        key={deg}
                                        onClick={() => setSelectedDirection(deg)}
                                        className={`tw-px-3 tw-py-1.5 tw-rounded-md tw-text-sm tw-font-medium tw-border ${
                                            isActive
                                                ? "tw-bg-blue-600 tw-text-white tw-border-blue-600"
                                                : "tw-bg-white tw-text-gray-700 tw-border-gray-300 hover:tw-bg-gray-50"
                                        }`}
                                    >
                                        {deg}° {isGov && "· Governing"}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {isGoverning && (
                        <div className="tw-flex tw-items-center tw-gap-2 tw-text-xs tw-font-medium tw-text-green-700 tw-bg-green-50 tw-px-3 tw-py-2 tw-rounded-md">
                            <CheckCircle size={14} />
                            This is the governing profile used for the simple building result.
                        </div>
                    )}

                    {location?.lat != null && location?.lng != null && (
                        <div>
                            <div className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-mb-2">
                                Upwind corridor ({selectedDirection}°)
                            </div>
                            <TerrainMap
                                center={{ lat: location.lat, lng: location.lng }}
                                direction={selectedDirection}
                                segments={segments}
                                maxDistance={maxDistance}
                            />
                        </div>
                    )}

                    <div>
                        <div className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-mb-2">
                            Terrain Segments
                        </div>
                        <div className="tw-overflow-x-auto">
                            <table className="tw-w-full tw-text-sm tw-border tw-border-gray-200 tw-rounded-md">
                                <thead className="tw-bg-gray-50">
                                    <tr>
                                        <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Cat</th>
                                        <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Start–End (m)</th>
                                        <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Fetch x (m)</th>
                                        <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">hx (m)</th>
                                        <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Center</th>
                                        <th className="tw-px-3 tw-py-2 tw-text-left tw-font-medium tw-text-gray-600">Confidence</th>
                                    </tr>
                                </thead>
                                <tbody className="tw-divide-y tw-divide-gray-100">
                                    {segments.length > 0 ? (
                                        segments.map((seg, idx) => (
                                            <tr key={idx}>
                                                <td className="tw-px-3 tw-py-2 tw-font-medium">
                                                    {seg.terrain_category}
                                                </td>
                                                <td className="tw-px-3 tw-py-2">
                                                    {formatNum(seg.start_distance_m, 0)}–{formatNum(seg.end, 0)}
                                                </td>
                                                <td className="tw-px-3 tw-py-2">{formatNum(seg.fetch_m)}</td>
                                                <td className="tw-px-3 tw-py-2">{formatNum(seg.developed_height_hx_m)}</td>
                                                <td className="tw-px-3 tw-py-2 tw-text-xs tw-text-gray-500">
                                                    {seg.center_lat != null && seg.center_lng != null
                                                        ? `${formatNum(seg.center_lat, 4)}, ${formatNum(seg.center_lng, 4)}`
                                                        : "—"}
                                                </td>
                                                <td className="tw-px-3 tw-py-2">
                                                    {confidenceBadge(seg.confidence)}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={6} className="tw-px-3 tw-py-4 tw-text-center tw-text-gray-500">
                                                No segment data available.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-3">
                        <div className="tw-bg-blue-50 tw-rounded-lg tw-p-3 tw-text-center">
                            <div className="tw-text-xs tw-text-gray-500">Design height z</div>
                            <div className="tw-text-lg tw-font-bold tw-text-blue-700">
                                {formatNum(selectedProfile.design_height_m ?? designHeight)} m
                            </div>
                        </div>
                        <div className="tw-bg-blue-50 tw-rounded-lg tw-p-3 tw-text-center">
                            <div className="tw-text-xs tw-text-gray-500">Governing category</div>
                            <div className="tw-text-lg tw-font-bold tw-text-blue-700">
                                {selectedProfile.governing_terrain_category ?? "—"}
                            </div>
                        </div>
                        <div className="tw-bg-blue-50 tw-rounded-lg tw-p-3 tw-text-center">
                            <div className="tw-text-xs tw-text-gray-500">K2</div>
                            <div className="tw-text-lg tw-font-bold tw-text-blue-700">{formatNum(selectedProfile.k2)}</div>
                        </div>
                        <div className="tw-bg-blue-50 tw-rounded-lg tw-p-3 tw-text-center">
                            <div className="tw-text-xs tw-text-gray-500">Transition</div>
                            <div className="tw-text-xs tw-font-bold tw-text-blue-700 tw-break-words">
                                {selectedProfile.transition_method || "—"}
                            </div>
                        </div>
                    </div>

                    {selectedProfile.evidence && <EvidenceImages evidence={selectedProfile.evidence} />}

                    {selectedProfile.evidence?.overview_classification && (
                        <ClassificationsPanel
                            title="Overview Classification"
                            data={selectedProfile.evidence.overview_classification}
                        />
                    )}

                    {selectedProfile.evidence?.classifications && (
                        <ClassificationsPanel
                            title="Segment Classifications"
                            data={selectedProfile.evidence.classifications}
                        />
                    )}

                    {activeOverride && (
                        <div className="tw-bg-amber-50 tw-border tw-border-amber-200 tw-rounded-md tw-p-3 tw-flex tw-items-start tw-gap-2">
                            <PenLine size={16} className="tw-text-amber-600 tw-mt-0.5 tw-shrink-0" />
                            <div>
                                <p className="tw-text-sm tw-font-semibold tw-text-amber-800">
                                    Engineer override active
                                </p>
                                <p className="tw-text-xs tw-text-amber-700">
                                    Terrain category overridden to{" "}
                                    <strong>{activeOverride.terrain_category}</strong>. Reason:{" "}
                                    {activeOverride.reason || "Not recorded"}
                                </p>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleSaveOverride} className="tw-border tw-border-gray-200 tw-rounded-md tw-p-4 tw-space-y-3">
                        <div className="tw-flex tw-items-center tw-gap-2 tw-text-sm tw-font-semibold tw-text-gray-800">
                            <PenLine size={16} />
                            Override terrain category
                        </div>
                        <div className="tw-grid tw-grid-cols-1 md:tw-grid-cols-2 tw-gap-3">
                            <div>
                                <label className="tw-block tw-text-xs tw-font-medium tw-text-gray-600 tw-mb-1">
                                    Terrain category
                                </label>
                                <select
                                    value={overrideCategory}
                                    onChange={(e) => setOverrideCategory(e.target.value)}
                                    className="tw-w-full tw-border tw-border-gray-300 tw-rounded-md tw-px-3 tw-py-2 tw-text-sm focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-500"
                                >
                                    <option value="">Select category</option>
                                    <option value="1">1 - Open sea/coast</option>
                                    <option value="2">2 - Open terrain</option>
                                    <option value="3">3 - Scattered obstructions</option>
                                    <option value="4">4 - Dense obstructions</option>
                                </select>
                            </div>
                            <div>
                                <label className="tw-block tw-text-xs tw-font-medium tw-text-gray-600 tw-mb-1">
                                    Reason
                                </label>
                                <input
                                    type="text"
                                    value={overrideReason}
                                    onChange={(e) => setOverrideReason(e.target.value)}
                                    placeholder="Reason for override"
                                    className="tw-w-full tw-border tw-border-gray-300 tw-rounded-md tw-px-3 tw-py-2 tw-text-sm focus:tw-outline-none focus:tw-ring-2 focus:tw-ring-blue-500"
                                />
                            </div>
                        </div>
                        <button
                            type="submit"
                            disabled={saving}
                            className={`tw-inline-flex tw-items-center tw-gap-2 tw-px-4 tw-py-2 tw-rounded-md tw-text-sm tw-text-white ${
                                saving
                                    ? "tw-bg-blue-400 tw-cursor-wait"
                                    : "tw-bg-blue-600 hover:tw-bg-blue-700"
                            }`}
                        >
                            {saving ? (
                                <>
                                    <span className="tw-animate-spin">⏳</span>
                                    Saving…
                                </>
                            ) : (
                                <>
                                    <Save size={16} />
                                    Save override
                                </>
                            )}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};

export default TerrainAnalysis;
