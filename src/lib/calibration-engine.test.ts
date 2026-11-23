import { describe, it, expect } from "vitest";
import { runEngine, parseNumber } from "./calibration-engine";

describe("calibration engine", () => {
  it("never passes without a configured profile", () => {
    const out = runEngine([{ point_index: 0, reference_value: 100, measured_value: 100, indication_value: null }], null);
    expect(out.overall_result).toBe("not_evaluated");
    expect(out.profile_status).toBe("not_configured");
  });
  it("computes error as measured minus reference", () => {
    const out = runEngine([{ point_index: 0, reference_value: 100, measured_value: 100.3, indication_value: null }], null);
    expect(out.points[0]?.calculated_error).toBe(0.3);
  });
  it("leaves error empty when data is missing", () => {
    const out = runEngine([{ point_index: 0, reference_value: null, measured_value: 5, indication_value: null }], null);
    expect(out.points[0]?.calculated_error).toBeNull();
  });
  it("does not guess numbers from text", () => {
    expect(parseNumber("approx 5")).toBeNull();
    expect(parseNumber("-0.25")).toBe(-0.25);
    expect(parseNumber("1,000.5")).toBe(1000.5);
  });
});
