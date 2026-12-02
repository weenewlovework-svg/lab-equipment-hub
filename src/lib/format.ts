export function formatThaiDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("th-TH", { year: "numeric", month: "short", day: "numeric" });
}

/** Days from today (local) until the given ISO date. Negative = overdue. */
export function daysUntil(iso: string | null | undefined, today: Date = new Date()): number | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86400000);
}

export type DueState = "overdue" | "due_soon" | "ok" | "unscheduled";

export function dueState(iso: string | null | undefined, warnDays = 30, today: Date = new Date()): DueState {
  const n = daysUntil(iso, today);
  if (n === null) return "unscheduled";
  if (n < 0) return "overdue";
  if (n <= warnDays) return "due_soon";
  return "ok";
}

export const equipmentStatusLabel: Record<string, string> = {
  active: "ใช้งาน (Active)",
  inactive: "ปิดใช้งาน (Inactive)",
  under_maintenance: "ซ่อมบำรุง (Maintenance)",
  out_of_service: "งดใช้งาน (Out of service)",
  retired: "ปลดระวาง (Retired)",
};

export const resultLabel: Record<string, string> = {
  pass: "PASS",
  fail: "FAIL",
  indeterminate: "INDETERMINATE",
  missing_uncertainty: "MISSING UNCERTAINTY",
  not_evaluated: "NOT EVALUATED",
};
