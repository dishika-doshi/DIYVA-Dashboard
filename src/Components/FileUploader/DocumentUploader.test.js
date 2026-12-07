import { describe, expect, it } from "vitest";
import { ALLOWED_TYPES, isAllowedType, formatSize } from "./DocumentUploader";

describe("uploader rules", () => {
  it("accepts the supported document types, case-insensitively", () => {
    ["a.pdf", "b.XLSX", "c.dwg", "d.zip", "e.png"].forEach((n) => expect(isAllowedType(n)).toBe(true));
  });
  it("rejects unsupported or extensionless files", () => {
    ["a.exe", "b.js", "noext", "c.docx"].forEach((n) => expect(isAllowedType(n)).toBe(false));
    expect(ALLOWED_TYPES).toContain(".zip");
  });
  it("formats sizes", () => {
    expect(formatSize(512)).toBe("512 B");
    expect(formatSize(2048)).toBe("2.0 KB");
    expect(formatSize(5 * 1048576)).toBe("5.0 MB");
  });
});
