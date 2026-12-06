import React from "react";
import { AlertCircle, MapPin } from "lucide-react";

const formatNum = (val, digits = 2) =>
    val !== undefined && val !== null ? Number(val).toFixed(digits) : "—";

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

const TerrainRationalePanel = ({ windData }) => {
    const geocoding = windData?.geocoding;
    const location = windData?.location;
    const profiles = React.useMemo(() => windData?.wind_factors?.terrain_profiles || [], [windData?.wind_factors?.terrain_profiles]);
    const governingK2 = windData?.wind_factors?.K2;

    const governingProfile = React.useMemo(() => {
        if (!profiles.length) return null;
        if (governingK2 != null) {
            const match = profiles.find((p) => Math.abs(p.k2 - governingK2) < 0.001);
            if (match) return match;
        }
        return profiles[0];
    }, [profiles, governingK2]);

    const segments = governingProfile?.terrain_segments || [];
    const evidence = governingProfile?.evidence;

    return (
        <div className="tw-bg-gray-50 tw-border tw-border-gray-200 tw-rounded-md tw-p-3 tw-mb-3 tw-text-sm tw-space-y-4">
            <div className="tw-flex tw-items-center tw-gap-2">
                <AlertCircle size={16} className="tw-text-blue-600" />
                <span className="tw-font-semibold tw-text-gray-800">Terrain category rationale</span>
            </div>

            {/* Geocoding */}
            <div>
                <div className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-mb-1">Geocoding</div>
                {geocoding ? (
                    <div className="tw-space-y-1.5 tw-text-gray-700">
                        <div className="tw-flex tw-flex-wrap tw-gap-x-4 tw-gap-y-1">
                            <span><strong>Success:</strong> {geocoding.success ? "Yes" : "No"}</span>
                            {geocoding.source && <span><strong>Source:</strong> {geocoding.source}</span>}
                            {geocoding.address_accurate !== undefined && (
                                <span><strong>Address accurate:</strong> {geocoding.address_accurate ? "Yes" : "No"}</span>
                            )}
                            {geocoding.lat != null && geocoding.lng != null && (
                                <span><strong>Coords:</strong> {formatNum(geocoding.lat, 4)}, {formatNum(geocoding.lng, 4)}</span>
                            )}
                        </div>
                        {geocoding.address_used && <div><strong>Address used:</strong> {geocoding.address_used}</div>}
                        {location?.site_locations && <div><strong>Raw site_locations:</strong> {location.site_locations}</div>}
                        {location?.job_site && <div><strong>Raw job_site:</strong> {location.job_site}</div>}
                        {Array.isArray(geocoding.attempts) && geocoding.attempts.length > 0 && (
                            <div>
                                <div className="tw-font-medium tw-text-xs tw-mb-0.5">Attempts:</div>
                                <ul className="tw-list-disc tw-list-inside tw-text-xs tw-text-gray-600 tw-space-y-0.5">
                                    {geocoding.attempts.map((a, idx) => <li key={idx}>{a}</li>)}
                                </ul>
                            </div>
                        )}
                        {geocoding.warning && (
                            <div className="tw-text-xs tw-text-amber-700 tw-bg-amber-50 tw-border tw-border-amber-200 tw-rounded tw-p-2">
                                {geocoding.warning}
                            </div>
                        )}
                    </div>
                ) : (
                    <p className="tw-text-gray-500 tw-text-xs">
                        No detailed geocoding information was returned by the backend.
                    </p>
                )}
            </div>

            {/* Governing directional profile */}
            {governingProfile && (
                <div>
                    <div className="tw-flex tw-items-center tw-gap-2 tw-text-xs tw-font-semibold tw-text-gray-500 tw-mb-1">
                        <MapPin size={14} />
                        Governing directional profile
                    </div>
                    <div className="tw-grid tw-grid-cols-2 md:tw-grid-cols-4 tw-gap-2 tw-mb-2">
                        <div className="tw-bg-white tw-border tw-border-gray-200 tw-rounded tw-p-2 tw-text-center">
                            <div className="tw-text-[10px] tw-text-gray-500">Direction</div>
                            <div className="tw-text-sm tw-font-bold tw-text-gray-800">{governingProfile.wind_direction_deg ?? 0}°</div>
                        </div>
                        <div className="tw-bg-white tw-border tw-border-gray-200 tw-rounded tw-p-2 tw-text-center">
                            <div className="tw-text-[10px] tw-text-gray-500">K2</div>
                            <div className="tw-text-sm tw-font-bold tw-text-gray-800">{formatNum(governingProfile.k2)}</div>
                        </div>
                        <div className="tw-bg-white tw-border tw-border-gray-200 tw-rounded tw-p-2 tw-text-center">
                            <div className="tw-text-[10px] tw-text-gray-500">Category</div>
                            <div className="tw-text-sm tw-font-bold tw-text-gray-800">{governingProfile.governing_terrain_category ?? "—"}</div>
                        </div>
                        <div className="tw-bg-white tw-border tw-border-gray-200 tw-rounded tw-p-2 tw-text-center">
                            <div className="tw-text-[10px] tw-text-gray-500">Confidence</div>
                            <div className="tw-flex tw-justify-center">{confidenceBadge(governingProfile.confidence)}</div>
                        </div>
                    </div>

                    {segments.length > 0 && (
                        <div className="tw-overflow-x-auto tw-mb-2">
                            <table className="tw-w-full tw-text-xs tw-border tw-border-gray-200 tw-rounded-md">
                                <thead className="tw-bg-gray-100">
                                    <tr>
                                        <th className="tw-px-2 tw-py-1 tw-text-left tw-font-medium tw-text-gray-600">Cat</th>
                                        <th className="tw-px-2 tw-py-1 tw-text-left tw-font-medium tw-text-gray-600">Start–End (m)</th>
                                        <th className="tw-px-2 tw-py-1 tw-text-left tw-font-medium tw-text-gray-600">Fetch x (m)</th>
                                        <th className="tw-px-2 tw-py-1 tw-text-left tw-font-medium tw-text-gray-600">hx (m)</th>
                                        <th className="tw-px-2 tw-py-1 tw-text-left tw-font-medium tw-text-gray-600">Confidence</th>
                                    </tr>
                                </thead>
                                <tbody className="tw-divide-y tw-divide-gray-100 tw-bg-white">
                                    {segments.map((seg, idx) => (
                                        <tr key={idx}>
                                            <td className="tw-px-2 tw-py-1">{seg.terrain_category}</td>
                                            <td className="tw-px-2 tw-py-1">{formatNum(seg.start_distance_m, 0)}–{formatNum(seg.end, 0)}</td>
                                            <td className="tw-px-2 tw-py-1">{formatNum(seg.fetch_m)}</td>
                                            <td className="tw-px-2 tw-py-1">{formatNum(seg.developed_height_hx_m)}</td>
                                            <td className="tw-px-2 tw-py-1">{confidenceBadge(seg.confidence)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {evidence?.overview?.url && (
                        <div>
                            <div className="tw-text-xs tw-font-semibold tw-text-gray-500 tw-mb-1">Evidence overview</div>
                            <img
                                src={evidence.overview.url}
                                alt="Terrain overview"
                                className="tw-w-full tw-max-h-64 tw-object-contain tw-rounded tw-border tw-border-gray-200"
                                crossOrigin="anonymous"
                            />
                        </div>
                    )}

                    {governingProfile._override && (
                        <div className="tw-text-xs tw-text-amber-700 tw-bg-amber-50 tw-border tw-border-amber-200 tw-rounded tw-p-2">
                            <strong>Override active:</strong> category {governingProfile._override.terrain_category} — {governingProfile._override.reason || "No reason provided"}
                        </div>
                    )}
                </div>
            )}

            {profiles.length > 1 && (
                <div className="tw-text-xs tw-text-gray-500">
                    {profiles.length} directional profile{profiles.length !== 1 ? "s" : ""} available. Use the <strong>Terrain Analysis</strong> card below to inspect each direction.
                </div>
            )}
        </div>
    );
};

export default TerrainRationalePanel;
