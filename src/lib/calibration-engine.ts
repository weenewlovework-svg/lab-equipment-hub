/**
 * Deterministic Calibration Calculation & Decision Engine.
 * - The AI never decides results; this module is pure arithmetic + explicit rules.
 * - Without an ACTIVE profile with admin-entered, source-referenced acceptance criteria,
 *   the result is NOT EVALUATED (profile NOT CONFIGURED).
 * - Missing data, unit mismatch, or no matching criterion => INDETERMINATE, never PASS.
 */
export const ENGINE_VERSION = "1.0.0";

export type Result = "pass" | "fail" | "indeterminate" | "not_evaluated";
export type DecisionRuleCode = "simple_acceptance" | "guard_band_u";

export const DECISION_RULES: Record<DecisionRuleCode, { label: string; description: string }> = {
  simple_acceptance: {
    label: "Simple Acceptance (ไม่นำความไม่แน่นอนมาพิจารณา)",
    description: "PASS เมื่อ Lower ≤ Error ≤ Upper; FAIL เมื่ออยู่นอกช่วง",
  },
  guard_band_u: {
    label: "Guard band ด้วย Uncertainty (U)",
    description: "PASS เมื่อ Error−U ≥ Lower และ Error+U ≤ Upper; FAIL เมื่อ Error−U > Upper หรือ Error+U < Lower; นอกนั้น INDETERMINATE (ต้องมีค่า U)",
  },
};

export type PointInput = {
  point_index: number; parameter: string | null; nominal_value: number | null; reference_value: number | null;
  measured_value: number | null; indication_value: number | null; error: number | null; uncertainty: number | null; unit: string | null;
};
export type Criterion = { id: string; parameter: string; nominal_value: number | null; lower_limit: number; upper_limit: number; unit: string | null; criteria_version: string; reference_source: string | null };
export type ProfileInput = { id: string; name: string; status: string; decision_rule_code: string | null; calculation_version: string; criteria: Criterion[] };

export type PointCalc = {
  point_index: number; formula: string; calculated_error: number | null; error_used: number | null; error_source: "calculated" | "certificate" | null;
  uncertainty: number | null; criterion: { lower: number; upper: number; unit: string | null; source: string | null } | null;
  point_result: Result; note: string | null;
};
export type EngineOutput = {
  engine_version: string; profile_status: "not_configured" | "active"; profile_id: string | null; profile_name: string | null;
  profile_version: string | null; decision_rule_code: string | null; overall_result: Result; reason: string; points: PointCalc[];
};

export function parseNumber(s: string | null | undefined): number | null {
  if (s == null) return null;
  const cleaned = s.replace(/[,\s]/g, "").replace(/^\+/, "").replace(/−/g, "-");
  if (!/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(cleaned)) return null;
  return Number(cleaned);
}

const round = (n: number) => Math.round(n * 1e9) / 1e9;
export const normUnit = (u: string | null | undefined) =>
  (u ?? "").trim().toLowerCase().replace(/µ|μ/g, "u").replace(/°/g, "").replace(/\s+/g, "");
const normParam = (p: string | null | undefined) => (p ?? "").trim().toLowerCase();

function matchCriterion(p: PointInput, criteria: Criterion[]): Criterion | null {
  const sameParam = (c: Criterion) => !c.parameter || !p.parameter || normParam(c.parameter) === normParam(p.parameter) || c.parameter === "*";
  const byNominal = criteria.filter((c) => c.nominal_value != null && p.nominal_value != null && c.nominal_value === p.nominal_value && sameParam(c));
  if (byNominal.length === 1) return byNominal[0]!;
  if (byNominal.length > 1) return null; // ambiguous => indeterminate
  const general = criteria.filter((c) => c.nominal_value == null && sameParam(c));
  return general.length === 1 ? general[0]! : null;
}

export function decide(rule: DecisionRuleCode, error: number, lower: number, upper: number, u: number | null): Result {
  if (rule === "simple_acceptance") return error >= lower && error <= upper ? "pass" : "fail";
  if (u == null || u < 0) return "indeterminate";
  if (round(error - u) >= lower && round(error + u) <= upper) return "pass";
  if (round(error - u) > upper || round(error + u) < lower) return "fail";
  return "indeterminate";
}

export function runEngine(points: PointInput[], profile: ProfileInput | null): EngineOutput {
  const base = (p: PointInput) => {
    const measured = p.measured_value ?? p.indication_value;
    const calc = measured != null && p.reference_value != null ? round(measured - p.reference_value) : null;
    return { calc, used: calc ?? p.error, source: calc != null ? ("calculated" as const) : p.error != null ? ("certificate" as const) : null };
  };
  const ruleCode = profile?.decision_rule_code as DecisionRuleCode | null;
  const configured = !!profile && profile.status === "active" && profile.criteria.length > 0 && !!ruleCode && ruleCode in DECISION_RULES;

  const pts: PointCalc[] = points.map((p) => {
    const b = base(p);
    const out: PointCalc = {
      point_index: p.point_index, formula: "Error = Measured − Reference", calculated_error: b.calc, error_used: b.used, error_source: b.source,
      uncertainty: p.uncertainty, criterion: null, point_result: "not_evaluated",
      note: b.calc == null ? (p.error != null ? "ใช้ค่า Error ตาม Certificate (ไม่มี Measured/Reference ให้คำนวณ)" : "ข้อมูลไม่ครบ") : null,
    };
    if (!configured) return out;
    const c = matchCriterion(p, profile!.criteria);
    if (!c) return { ...out, point_result: "indeterminate", note: "ไม่พบเกณฑ์ที่ตรงกับจุดวัดนี้ (หรือพบมากกว่า 1 เกณฑ์)" };
    out.criterion = { lower: c.lower_limit, upper: c.upper_limit, unit: c.unit, source: c.reference_source };
    if (c.unit && normUnit(c.unit) !== normUnit(p.unit)) return { ...out, point_result: "indeterminate", note: `หน่วยไม่ตรงกัน (จุดวัด: ${p.unit ?? "ไม่ระบุ"}, เกณฑ์: ${c.unit})` };
    if (b.used == null) return { ...out, point_result: "indeterminate", note: "ไม่มีค่า Error ให้ประเมิน" };
    const r = decide(ruleCode!, b.used, c.lower_limit, c.upper_limit, p.uncertainty);
    return { ...out, point_result: r, note: r === "indeterminate" && ruleCode === "guard_band_u" && p.uncertainty == null ? "ไม่มีค่า Uncertainty (U) ตามที่ Decision Rule กำหนด" : out.note };
  });

  if (!configured) {
    return {
      engine_version: ENGINE_VERSION, profile_status: "not_configured", profile_id: profile?.id ?? null, profile_name: profile?.name ?? null,
      profile_version: profile?.calculation_version ?? null, decision_rule_code: null, overall_result: "not_evaluated", points: pts,
      reason: "NOT CONFIGURED: ยังไม่มี Calibration Profile ที่เปิดใช้งานพร้อม Acceptance Criteria สำหรับประเภทเครื่องมือนี้ ระบบจึงไม่ตัดสิน PASS/FAIL",
    };
  }
  let overall: Result; let reason: string;
  const fails = pts.filter((p) => p.point_result === "fail");
  const ind = pts.filter((p) => p.point_result !== "pass" && p.point_result !== "fail");
  if (pts.length === 0) { overall = "indeterminate"; reason = "ไม่มีจุดวัดให้ประเมิน"; }
  else if (fails.length) { overall = "fail"; reason = `ไม่ผ่านเกณฑ์ ${fails.length} จาก ${pts.length} จุด (จุดที่ ${fails.map((p) => p.point_index + 1).join(", ")})`; }
  else if (ind.length) { overall = "indeterminate"; reason = `ข้อมูลหรือเงื่อนไขไม่เพียงพอ ${ind.length} จาก ${pts.length} จุด (จุดที่ ${ind.map((p) => p.point_index + 1).join(", ")})`; }
  else { overall = "pass"; reason = `ผ่านเกณฑ์ครบทั้ง ${pts.length} จุด`; }
  return {
    engine_version: ENGINE_VERSION, profile_status: "active", profile_id: profile!.id, profile_name: profile!.name,
    profile_version: profile!.calculation_version, decision_rule_code: ruleCode, overall_result: overall, points: pts,
    reason: `${reason} ตาม Decision Rule: ${DECISION_RULES[ruleCode!].label}`,
  };
}
