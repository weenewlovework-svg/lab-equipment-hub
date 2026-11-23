import { describe, it, expect } from "vitest";
import { managementMode, requireReason } from "./admin-management";
describe("Admin management integrity", () => {
  it("confirmed calibration uses revision", () => expect(managementMode("calibration", "confirmed")).toBe("revision"));
  it("superseded calibration cannot be overwritten", () => expect(managementMode("calibration", "superseded")).toBe("revision"));
  it("active profile uses new version", () => expect(managementMode("profile", "active")).toBe("version"));
  it("draft profile can be edited", () => expect(managementMode("profile", "draft")).toBe("update"));
  it("requires an audit reason", () => expect(() => requireReason("  ")).toThrow());
});