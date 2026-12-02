/**
 * Deterministic Calibration Calculation & Decision Engine.
 * AI transcribes source values only; this module applies configured criteria.
 */
export const ENGINE_VERSION = "1.1.0";

export type Result = "pass" | "fail" | "indeterminate" | "missing_uncertainty" | "not_evaluated";
export type DecisionRuleCode = "simple_acceptance" | "guard_band_u";

export const DECISION_RULES: Record<DecisionRuleCode, { label: string; description: string }> = {
  simple_acceptance: {
    label: "Simple Acceptance (ไม่นำความไม่แน่นอนมาพิจารณา)",
    description: "PASS เมื่อ Lower ≤ Error ≤ Upper; FAIL เมื่ออยู่นอกช่วง",
  },
  guard_band_u: {
    label: "Guard band ด้วย Uncertainty (U)",
    description: "PASS เมื่อ Error − U ≥ Lower และ Error + U ≤ Upper; FAIL เมื่อ Error − U > Upper หรือ Error + U < Lower; กรณีอื่นเป็น INDETERMINATE และถ้าไม่มี U ที่ถูกต้องเป็น MISSING UNCERTAINTY",
  },
};

export type PointInput = {
  point_index: number; parameter: string | null; nominal_value: number | null; reference_value: number | null;
  measured_value: number | null; indication_value: number | null; error: number | null; error_unit: string | null;
  uncertainty: number | null; uncertainty_unit: string | null; uncertainty_source: string | null; unit: string | null;
};
export type Criterion = { id: string; parameter: string; nominal_value: number | null; lower_limit: number; upper_limit: number; unit: string | null; criteria_version: string; reference_source: string | null };
export type ProfileInput = { id: string; name: string; status: string; decision_rule_code: string | null; calculation_version: string; criteria: Criterion[] };

export type PointCalc = {
  point_index: number; formula: string; calculated_error: number | null; error_used: number | null; error_source: "calculated" | "certificate" | null;
  error_unit: string | null; uncertainty: number | null; uncertainty_unit: string | null; uncertainty_source: string | null;
  error_minus_uncertainty: number | null; error_plus_uncertainty: number | null;
  criterion: { lower: number; upper: number; unit: string | null; source: string | null } | null;
  point_result: Result; note: string | null;
};
export type EngineOutput = {
  engine_version: string; profile_status: "not_configured" | "active"; profile_id: string | null; profile_name: string | null;
  profile_version: string | null; decision_rule_code: string | null; overall_result: Result; reason: string; points: PointCalc[];
};

export function parseNumber(s: string | null | undefined): number | null {
  if (s == null) return null;
  const cleaned = s.replace(/[ ,\s]/g, "").replace(/^\+/, "").replace(/−/g, "-");
  if (!/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

const round = (n: number) => Math.round(n * 1e9) / 1e9;
export const normUnit = (u: string | null | undefined) =>
  (u ?? "").trim().toLowerCase().replace(/µ|μ/g, "u").replace(/°/g, "").replace(/\s+/g, "");
const normParam = (p: string | null | undefined) => (p ?? "").trim().toLowerCase();
const finiteOrNull = (value: number | null) => value != null && Number.isFinite(value) ? value : null;
const cleanUnit = (value: string | null) => value?.trim() || null;

function matchCriterion(p: PointInput, criteria: Criterion[]): Criterion | null {
  const sameParam = (c: Criterion) => !c.parameter || !p.parameter || normParam(c.parameter) === normParam(p.parameter) || c.parameter === "*";
  const byNominal = criteria.filter((c) => c.nominal_value != null && p.nominal_value != null && c.nominal_value === p.nominal_value && sameParam(c));
  if (byNominal.length === 1) return byNominal[0] ?? null;
  if (byNominal.length > 1) return null;
  const general = criteria.filter((c) => c.nominal_value == null && sameParam(c));
  return general.length === 1 ? general[0] ?? null : null;
}

function isDecisionRuleCode(value: string | null | undefined): value is DecisionRuleCode {
  return value === "simple_acceptance" || value === "guard_band_u";
}

export function decide(rule: DecisionRuleCode, error: number, lower: number, upper: number, u: number | null): Result {
  if (rule === "simple_acceptance") return error >= lower && error <= upper ? "pass" : "fail";
  if (u == null || !Number.isFinite(u) || u < 0) return "missing_uncertainty";
  const errorLower = round(error - u);
  const errorUpper = round(error + u);
  if (errorLower >= lower && errorUpper <= upper) return "pass";
  if (errorLower > upper || errorUpper < lower) return "fail";
  return "indeterminate";
}

function getBasePoint(p: PointInput): PointCalc {
  const measured = finiteOrNull(p.measured_value) ?? finiteOrNull(p.indication_value);
  const reference = finiteOrNull(p.reference_value);
  const calculated = measured != null && reference != null ? round(measured - reference) : null;
  const certificateError = finiteOrNull(p.error);
  const used = certificateError ?? calculated;
  const source = certificateError != null ? "certificate" : calculated != null ? "calculated" : null;
  const errorUnit = cleanUnit(source === "certificate" ? p.error_unit : null) ?? cleanUnit(p.unit);
  const uncertainty = finiteOrNull(p.uncertainty);
  const uncertaintyUnit = cleanUnit(p.uncertainty_unit) ?? (uncertainty != null ? cleanUnit(p.unit) : null);
  const validU = uncertainty != null && uncertainty >= 0;

  return {
    point_index: p.point_index,
    formula: source === "certificate" ? "Error จาก Certificate" : "Error = Measured − Reference",
    calculated_error: calculated,
    error_used: used,
    error_source: source,
    error_unit: errorUnit,
    uncertainty,
    uncertainty_unit: uncertaintyUnit,
    uncertainty_source: cleanUnit(p.uncertainty_source),
    error_minus_uncertainty: used != null && validU ? round(used - (uncertainty ?? 0)) : null,
    error_plus_uncertainty: used != null && validU ? round(used + (uncertainty ?? 0)) : null,
    criterion: null,
    point_result: "not_evaluated",
    note: null,
  };
}

export function runEngine(points: PointInput[], profile: ProfileInput | null): EngineOutput {
  const ruleCode = isDecisionRuleCode(profile?.decision_rule_code) ? profile.decision_rule_code : null;
  const configured = profile !== null && profile.status === "active" && profile.criteria.length > 0 && ruleCode !== null;

  if (!configured || !profile || !ruleCode) {
    return {
      engine_version: ENGINE_VERSION, profile_status: "not_configured", profile_id: profile?.id ?? null,
      profile_name: profile?.name ?? null, profile_version: profile?.calculation_version ?? null,
      decision_rule_code: null, overall_result: "not_evaluated",
      points: points.map((point) => ({ ...getBasePoint(point), note: "NOT EVALUATED: ยังไม่มี Profile ที่เปิดใช้งานพร้อม Acceptance Criteria" })),
      reason: "NOT CONFIGURED: ยังไม่มี Calibration Profile ที่เปิดใช้งานพร้อม Acceptance Criteria ระบบจึงไม่ตัดสิน PASS/FAIL",
    };
  }

  const evaluated: PointCalc[] = points.map((point) => {
    const base = getBasePoint(point);
    const criterion = matchCriterion(point, profile.criteria);
    if (!criterion) return { ...base, point_result: "not_evaluated", note: "NOT EVALUATED: ไม่พบ Acceptance Criteria ที่ตรงกับจุดวัดนี้ หรือมีเกณฑ์ซ้ำ" };
    const criterionData = { lower: criterion.lower_limit, upper: criterion.upper_limit, unit: cleanUnit(criterion.unit), source: criterion.reference_source };
    const withCriterion = { ...base, criterion: criterionData };

    if (!Number.isFinite(criterion.lower_limit) || !Number.isFinite(criterion.upper_limit) || criterion.lower_limit > criterion.upper_limit || !criterionData.unit) {
      return { ...withCriterion, point_result: "not_evaluated", note: "NOT EVALUATED: Acceptance Criteria หรือหน่วยไม่ครบถ้วน" };
    }
    if (base.error_used == null) return { ...withCriterion, point_result: "not_evaluated", note: "NOT EVALUATED: ไม่มีค่า Error จาก Certificate หรือ Measured/Reference" };
    if (!base.error_unit) return { ...withCriterion, point_result: "not_evaluated", note: "NOT EVALUATED: ไม่มีหน่วยของ Error" };
    if (normUnit(base.error_unit) !== normUnit(criterionData.unit)) {
      return { ...withCriterion, point_result: "indeterminate", note: `หน่วย Error (${base.error_unit}) ไม่ตรงกับ Acceptance Criteria (${criterionData.unit})` };
    }

    if (ruleCode === "guard_band_u") {
      if (base.uncertainty == null || base.uncertainty < 0 || !Number.isFinite(base.uncertainty) || !base.uncertainty_unit) {
        return { ...withCriterion, point_result: "missing_uncertainty", note: "MISSING UNCERTAINTY: ไม่พบค่า U ที่ถูกต้องพร้อมหน่วย กรุณาตรวจเอกสารหรือกรอกค่า U" };
      }
      if (normUnit(base.uncertainty_unit) !== normUnit(base.error_unit)) {
        return { ...withCriterion, point_result: "indeterminate", note: `หน่วย U (${base.uncertainty_unit}) ไม่ตรงกับหน่วย Error (${base.error_unit})` };
      }
    }

    const result = decide(ruleCode, base.error_used, criterion.lower_limit, criterion.upper_limit, base.uncertainty);
    const note = result === "pass" ? "Error ± U อยู่ภายใน Acceptance Criteria"
      : result === "fail" ? "Error ± U อยู่นอก Acceptance Criteria ทั้งช่วง"
      : result === "indeterminate" ? "ช่วง Error ± U ทับซ้อนขอบเขต Acceptance Criteria บางส่วน"
      : result === "missing_uncertainty" ? "MISSING UNCERTAINTY: ไม่มีค่า U ที่ถูกต้อง"
      : result === "not_evaluated" ? "NOT EVALUATED: ข้อมูลไม่ครบ"
      : null;
    return { ...withCriterion, point_result: result, note };
  });

  const fails = evaluated.filter((point) => point.point_result === "fail");
  const missingU = evaluated.filter((point) => point.point_result === "missing_uncertainty");
  const indeterminate = evaluated.filter((point) => point.point_result === "indeterminate");
  const notEvaluated = evaluated.filter((point) => point.point_result === "not_evaluated");
  let overall: Result;
  let reason: string;
  const pointList = (list: PointCalc[]) => list.map((point) => point.point_index + 1).join(", ");

  if (fails.length > 0) {
    overall = "fail";
    reason = `ไม่ผ่านเกณฑ์ ${fails.length} จาก ${evaluated.length} จุด (จุดที่ ${pointList(fails)})`;
  } else if (notEvaluated.length > 0) {
    overall = "not_evaluated";
    reason = `ข้อมูล Error หรือ Acceptance Criteria ไม่ครบ ${notEvaluated.length} จาก ${evaluated.length} จุด (จุดที่ ${pointList(notEvaluated)})`;
  } else if (missingU.length > 0) {
    overall = "missing_uncertainty";
    reason = `MISSING UNCERTAINTY: ไม่มีค่า U ที่ถูกต้อง ${missingU.length} จาก ${evaluated.length} จุด (จุดที่ ${pointList(missingU)})`;
  } else if (indeterminate.length > 0) {
    overall = "indeterminate";
    reason = `หน่วยหรือช่วง Error ± U ไม่สามารถตัดสินได้ ${indeterminate.length} จาก ${evaluated.length} จุด (จุดที่ ${pointList(indeterminate)})`;
  } else if (evaluated.length === 0) {
    overall = "not_evaluated";
    reason = "NOT EVALUATED: ไม่มีจุดวัดให้ประเมิน";
  } else {
    overall = "pass";
    reason = `ผ่านเกณฑ์ครบทั้ง ${evaluated.length} จุด`;
  }

  return {
    engine_version: ENGINE_VERSION, profile_status: "active", profile_id: profile.id, profile_name: profile.name,
    profile_version: profile.calculation_version, decision_rule_code: ruleCode, overall_result: overall,
    points: evaluated, reason: `${reason} ตาม Decision Rule: ${DECISION_RULES[ruleCode].label}`,
  };
}