import { describe, expect, it } from "vitest";
import { angularDiff, bearingDeg, compassLabel, describeCorridor, extractCorridor, projectCorridor } from "./evidenceGeo";

const east = { start: { lat: 23, lng: 72.5 }, end: { lat: 23, lng: 72.6 } };

describe("evidenceGeo", () => {
  it("computes bearings and labels", () => {
    expect(Math.round(bearingDeg(east.start, east.end))).toBe(90);
    expect(Math.round(bearingDeg(east.end, east.start))).toBe(270);
    expect(compassLabel(270)).toBe("W");
    expect(compassLabel(359)).toBe("N");
    expect(angularDiff(350, 10)).toBe(20);
  });

  it("flags a corridor that runs against the wind direction", () => {
    expect(describeCorridor(east, 90).mismatch).toBe(false);
    const d = describeCorridor({ start: east.end, end: east.start }, 90);
    expect(d.mismatch).toBe(true);
    expect(d.bearingLabel).toBe("W");
  });

  it("reads coordinates from fields, url and classifications", () => {
    expect(extractCorridor({ evidence: { overview: { start: { lat: 1, lng: 2 }, end: [3, 4] } } }).end).toEqual({ lat: 3, lng: 4 });
    const url = "https://maps.googleapis.com/maps/api/staticmap?size=640x640&visible=23,72.5|23,72.6";
    expect(extractCorridor({}, url).source).toBe("url-visible");
    const prof = { classifications: { classifications: [{ distance_m: 200, lat: 5, lng: 5 }, { distance_m: 0, lat: 4, lng: 4 }] } };
    expect(extractCorridor(prof).start).toEqual({ lat: 4, lng: 4 });
  });

  it("projects start and end onto the image", () => {
    const url = "https://maps.googleapis.com/maps/api/staticmap?size=640x640&visible=23,72.5|23,72.6";
    const p = projectCorridor(url, east);
    expect(p.start.x).toBeLessThan(p.end.x);
    expect(Math.round(p.start.y)).toBe(50);
  });
});
