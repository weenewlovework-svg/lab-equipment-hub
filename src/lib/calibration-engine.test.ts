import { describe, it, expect } from "vitest";
import { runEngine, parseNumber, decide, type PointInput, type ProfileInput } from "./calibration-engine";

const pt = (o: Partial<PointInput>): PointInput => ({
  point_index: 0, parameter: null, nominal_value: 100, reference_value: 100, measured_value: 100,
  indication_value: null, error: null, error_unit: "uL", uncertainty: null, uncertainty_unit: "uL",
  uncertainty_source: null, unit: "uL", ...o,
});
const prof = (rule: string, o: Partial<ProfileInput> = {}): ProfileInput => ({
  id: "p", name: "T", status: "active", decision_rule_code: rule, calculation_version: "1",
  criteria: [{ id: "c", parameter: "", nominal_value: 100, lower_limit: -0.8, upper_limit: 0.8, unit: "µL", criteria_version: "1", reference_source: "test" }], ...o,
});
const band = prof("guard_band_u", {
  criteria: [{ id: "c", parameter: "", nominal_value: 100, lower_limit: -5, upper_limit: 5, unit: "uL", criteria_version: "1", reference_source: "Acceptance Criteria test" }],
});

describe("calibration engine", () => {
  it("keeps results NOT EVALUATED without an active configured profile", () => {
    const out = runEngine([pt({})], null);
    expect(out.overall_result).toBe("not_evaluated");
    expect(out.profile_status).toBe("not_configured");
  });
  it("does not use a draft profile", () => {
    expect(runEngine([pt({})], prof("simple_acceptance", { status: "draft" })).overall_result).toBe("not_evaluated");
  });
  it("computes Error as Measured minus Reference when Certificate Error is absent", () => {
    expect(runEngine([pt({ measured_value: 100.3 })], null).points[0]?.calculated_error).toBe(0.3);
  });
  it("uses Error written on the Certificate instead of replacing it with a calculated value", () => {
    const result = runEngine([pt({ error: 0.2, measured_value: 101 })], prof("simple_acceptance"));
    expect(result.points[0]?.error_used).toBe(0.2);
    expect(result.points[0]?.error_source).toBe("certificate");
  });
  it("preserves Simple Acceptance for profiles configured with that rule", () => {
    expect(runEngine([pt({ measured_value: 100.5 })], prof("simple_acceptance")).overall_result).toBe("pass");
    expect(runEngine([pt({ measured_value: 101 })], prof("simple_acceptance")).overall_result).toBe("fail");
  });
  it("returns PASS for Error 2 and U 1 with Acceptance Criteria -5 to +5", () => {
    expect(runEngine([pt({ error: 2, uncertainty: 1 })], band).overall_result).toBe("pass");
  });
  it("returns INDETERMINATE for Error 4.5 and U 1 with Acceptance Criteria -5 to +5", () => {
    expect(runEngine([pt({ error: 4.5, uncertainty: 1 })], band).overall_result).toBe("indeterminate");
  });
  it("returns FAIL for Error 7 and U 1 with Acceptance Criteria -5 to +5", () => {
    expect(runEngine([pt({ error: 7, uncertainty: 1 })], band).overall_result).toBe("fail");
  });
  it("returns FAIL for Error -7 and U 1 with Acceptance Criteria -5 to +5", () => {
    expect(runEngine([pt({ error: -7, uncertainty: 1 })], band).overall_result).toBe("fail");
  });
  it("returns MISSING UNCERTAINTY instead of treating absent U as zero", () => {
    const result = runEngine([pt({ error: 0, uncertainty: null, uncertainty_unit: null })], band);
    expect(result.overall_result).toBe("missing_uncertainty");
    expect(result.points[0]?.error_minus_uncertainty).toBeNull();
  });
  it("returns MISSING UNCERTAINTY when U has no valid unit", () => {
    expect(runEngine([pt({ error: 0, uncertainty: 1, uncertainty_unit: null, unit: null })], band).overall_result).toBe("missing_uncertainty");
  });
  it("returns INDETERMINATE when Error and U units do not match", () => {
    expect(runEngine([pt({ error: 2, uncertainty: 1, error_unit: "uL", uncertainty_unit: "mL" })], band).overall_result).toBe("indeterminate");
  });
  it("returns INDETERMINATE when Error units do not match Acceptance Criteria", () => {
    expect(runEngine([pt({ error: 2, uncertainty: 1, error_unit: "mL", uncertainty_unit: "mL" })], band).overall_result).toBe("indeterminate");
  });
  it("returns NOT EVALUATED when Error is unavailable", () => {
    expect(runEngine([pt({ error: null, measured_value: null, indication_value: null })], band).overall_result).toBe("not_evaluated");
  });
  it("returns NOT EVALUATED when no Acceptance Criterion matches", () => {
    expect(runEngine([pt({ nominal_value: 500, error: 2, uncertainty: 1 })], band).overall_result).toBe("not_evaluated");
  });
  it("pairs each point with its own U", () => {
    const result = runEngine([
      pt({ point_index: 0, error: 2, uncertainty: 1, uncertainty_source: "point 1" }),
      pt({ point_index: 1, error: 4.5, uncertainty: 0.1, uncertainty_source: "point 2" }),
    ], band);
    expect(result.points.map((point) => point.point_result)).toEqual(["pass", "pass"]);
    expect(result.points.map((point) => point.uncertainty_source)).toEqual(["point 1", "point 2"]);
  });
  it("any failing point makes the overall result FAIL", () => {
    const out = runEngine([pt({ error: 0, uncertainty: 1 }), pt({ point_index: 1, error: 7, uncertainty: 1 })], band);
    expect(out.overall_result).toBe("fail");
  });
  it("does not guess numbers from text and rejects non-finite values", () => {
    expect(parseNumber("approx 5")).toBeNull();
    expect(parseNumber("-0.25")).toBe(-0.25);
    expect(parseNumber("1e999")).toBeNull();
  });
  it("uses inclusive PASS limits and strict outside FAIL limits for guard band", () => {
    expect(decide("guard_band_u", 4, -5, 5, 1)).toBe("pass");
    expect(decide("guard_band_u", 6, -5, 5, 1)).toBe("fail");
    expect(decide("guard_band_u", -6, -5, 5, 1)).toBe("fail");
  });
});