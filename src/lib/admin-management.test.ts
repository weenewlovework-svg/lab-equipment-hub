import { describe, it, expect } from "vitest";
import { managementMode, requireReason, managementAuditReason, profileChangeAuditReason } from "./admin-management";
describe("Admin management integrity", () => {
  it("confirmed calibration uses revision", () => expect(managementMode("calibration", "confirmed")).toBe("revision"));
  it("superseded calibration cannot be overwritten", () => expect(managementMode("calibration", "superseded")).toBe("revision"));
  it("active profile uses new version", () => expect(managementMode("profile", "active")).toBe("version"));
  it("draft profile can be edited", () => expect(managementMode("profile", "draft")).toBe("update"));
  it("requires an audit reason", () => expect(() => requireReason("  ")).toThrow());
  it("allows profile edits without a user reason and supplies audit context", () => {
    expect(managementAuditReason("profile", "update", "  ")).toBe("แก้ไข Profile โดยผู้ดูแลระบบ");
  });
  it("allows adding criteria without a user reason and supplies audit context", () => {
    expect(profileChangeAuditReason("add", "")).toBe("เพิ่มเกณฑ์ยอมรับโดยผู้ดูแลระบบ");
  });
  it("preserves an optional user-provided reason", () => {
    expect(managementAuditReason("profile", "update", " ปรับหน่วย ")).toBe("ปรับหน่วย");
    expect(profileChangeAuditReason("add", " เพิ่มช่วงวัด ")).toBe("เพิ่มช่วงวัด");
  });
  it("still requires reasons for other management actions", () => {
    for (const [entity, action] of [["profile", "archive"], ["criterion", "update"], ["criterion", "archive"], ["equipment", "update"], ["calibration", "revision"], ["schedule", "update"]]) {
      if (entity && action) expect(() => managementAuditReason(entity, action, "")).toThrow();
    }
    expect(() => profileChangeAuditReason("version", "")).toThrow();
  });
});