import { describe, it, expect } from "vitest";
import { runEngine, parseNumber, decide, type PointInput, type ProfileInput } from "./calibration-engine";

const pt = (o: Partial<PointInput>): PointInput => ({ point_index: 0, parameter: null, nominal_value: 100, reference_value: 100, measured_value: 100, indication_value: null, error: null, uncertainty: null, unit: "uL", ...o });
const prof = (rule: string, o: Partial<ProfileInput> = {}): ProfileInput => ({
  id: "p", name: "T", status: "active", decision_rule_code: rule, calculation_version: "1",
  criteria: [{ id: "c", parameter: "", nominal_value: 100, lower_limit: -0.8, upper_limit: 0.8, unit: "µL", criteria_version: "1", reference_source: "test" }], ...o,
});

describe("calibration engine", () => {
  it("never decides without a configured profile", () => {
    const out = runEngine([pt({})], null);
    expect(out.overall_result).toBe("not_evaluated");
    expect(out.profile_status).toBe("not_configured");
  });
  it("draft profile is not used for decisions", () => {
    expect(runEngine([pt({})], prof("simple_acceptance", { status: "draft" })).overall_result).toBe("not_evaluated");
  });
  it("computes error as measured minus reference", () => {
    expect(runEngine([pt({ measured_value: 100.3 })], null).points[0]?.calculated_error).toBe(0.3);
  });
  it("simple acceptance passes within limits and fails outside", () => {
    expect(runEngine([pt({ measured_value: 100.5 })], prof("simple_acceptance")).overall_result).toBe("pass");
    expect(runEngine([pt({ measured_value: 101 })], prof("simple_acceptance")).overall_result).toBe("fail");
  });
  it("guard band: missing U is indeterminate, never pass", () => {
    expect(runEngine([pt({ measured_value: 100.1 })], prof("guard_band_u")).overall_result).toBe("indeterminate");
  });
  it("guard band decisions", () => {
    expect(decide("guard_band_u", 0.2, -0.8, 0.8, 0.3)).toBe("pass");
    expect(decide("guard_band_u", 0.6, -0.8, 0.8, 0.3)).toBe("indeterminate");
    expect(decide("guard_band_u", 1.2, -0.8, 0.8, 0.3)).toBe("fail");
  });
  it("unit mismatch is indeterminate", () => {
    expect(runEngine([pt({ unit: "mL" })], prof("simple_acceptance")).overall_result).toBe("indeterminate");
  });
  it("no matching criterion is indeterminate", () => {
    expect(runEngine([pt({ nominal_value: 500 })], prof("simple_acceptance")).overall_result).toBe("indeterminate");
  });
  it("any failing point fails overall", () => {
    const out = runEngine([pt({}), pt({ point_index: 1, measured_value: 102 })], prof("simple_acceptance"));
    expect(out.overall_result).toBe("fail");
  });
  it("does not guess numbers from text", () => {
    expect(parseNumber("approx 5")).toBeNull();
    expect(parseNumber("-0.25")).toBe(-0.25);
  });
});
