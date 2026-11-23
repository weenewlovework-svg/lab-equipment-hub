import { describe, it, expect } from "vitest";
import { buildAlerts } from "./alerts";

const today = new Date(2026, 10, 23);
const eq = (id: string, due: string | null, status = "active") => ({ id, equipment_code: id, name: id, status, next_calibration_due: due });
const rec = (o: Record<string, unknown>) => ({ id: "r", equipment_id: "a", workflow_status: "confirmed", result: "pass", certificate_number: "C", confirmed_at: null, calibration_date: "2026-01-01", ...o }) as never;

describe("alerts", () => {
  it("classifies due dates using the warning window", () => {
    const a = buildAlerts([eq("o", "2026-11-20"), eq("t", "2026-11-23"), eq("s", "2026-12-10"), eq("f", "2027-06-01")], [], 30, today);
    expect(a.map((x) => x.kind).sort()).toEqual(["due_soon", "due_today", "overdue"]);
  });
  it("a shorter window excludes far items", () => {
    expect(buildAlerts([eq("s", "2026-12-10")], [], 7, today)).toHaveLength(0);
  });
  it("retired equipment is not alerted", () => {
    expect(buildAlerts([eq("o", "2026-11-01", "retired")], [], 30, today)).toHaveLength(0);
  });
  it("alerts on latest confirmed FAIL / INDETERMINATE only", () => {
    const a = buildAlerts([eq("a", null)], [rec({ id: "1", result: "fail", calibration_date: "2025-01-01" }), rec({ id: "2", result: "pass" })], 30, today);
    expect(a).toHaveLength(0);
    expect(buildAlerts([eq("a", null)], [rec({ result: "indeterminate" })], 30, today)[0]?.kind).toBe("indeterminate");
  });
  it("alerts on records waiting for review", () => {
    expect(buildAlerts([], [rec({ workflow_status: "pending_review" })], 30, today)[0]?.kind).toBe("pending_review");
  });
});
