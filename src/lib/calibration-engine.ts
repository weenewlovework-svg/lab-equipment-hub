/**
 * Deterministic Calibration Calculation Engine.
 * The AI never decides results. Without an ACTIVE, expert-verified Calibration Profile
 * and acceptance criteria, the overall result is NOT EVALUATED (profile NOT CONFIGURED).
 */
export const ENGINE_VERSION = "0.1.0";

export type PointInput = { point_index: number; reference_value: number | null; measured_value: number | null; indication_value: number | null };
export type PointCalc = { point_index: number; formula: string; calculated_error: number | null; note: string | null };
export type EngineOutput = {
  engine_version: string;
  profile_status: "not_configured" | "active";
  overall_result: "not_evaluated";
  reason: string;
  points: PointCalc[];
};

export function parseNumber(s: string | null | undefined): number | null {
  if (s == null) return null;
  const cleaned = s.replace(/[,\s]/g, "").replace(/^\+/, "").replace(/−/g, "-");
  if (!/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(cleaned)) return null;
  return Number(cleaned);
}

/** Round to avoid binary float noise in displayed subtraction results. */
const round = (n: number) => Math.round(n * 1e9) / 1e9;

export function runEngine(points: PointInput[], profile: { status: string } | null): EngineOutput {
  const calcs = points.map((p) => {
    const measured = p.measured_value ?? p.indication_value;
    if (measured == null || p.reference_value == null)
      return { point_index: p.point_index, formula: "Error = Measured − Reference", calculated_error: null, note: "ข้อมูลไม่ครบ (ไม่มีค่า Measured หรือ Reference)" };
    return { point_index: p.point_index, formula: "Error = Measured − Reference", calculated_error: round(measured - p.reference_value), note: null };
  });
  const active = profile?.status === "active";
  return {
    engine_version: ENGINE_VERSION,
    profile_status: active ? "active" : "not_configured",
    overall_result: "not_evaluated",
    reason: active
      ? "Decision Engine สำหรับ Profile นี้ยังไม่เปิดใช้งาน (Phase 2) จึงยังไม่ตัดสินผล"
      : "NOT CONFIGURED: ยังไม่มี Calibration Profile และ Acceptance Criteria ที่ผ่านการตรวจสอบสำหรับประเภทเครื่องมือนี้ ระบบจึงไม่ตัดสิน PASS/FAIL",
    points: calcs,
  };
}
