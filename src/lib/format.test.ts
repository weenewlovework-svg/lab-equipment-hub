import { describe, it, expect } from "vitest";
import { daysUntil, dueState } from "./format";

const today = new Date(2026, 10, 23);
describe("calibration due state", () => {
  it("past due date is overdue", () => expect(dueState("2026-11-22", 30, today)).toBe("overdue"));
  it("within warning window is due soon", () => expect(dueState("2026-12-20", 30, today)).toBe("due_soon"));
  it("beyond warning window is ok", () => expect(dueState("2027-01-30", 30, today)).toBe("ok"));
  it("no date is unscheduled", () => expect(dueState(null, 30, today)).toBe("unscheduled"));
  it("counts days", () => expect(daysUntil("2026-11-30", today)).toBe(7));
});
