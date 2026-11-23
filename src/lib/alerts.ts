import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { daysUntil, dueState } from "@/lib/format";

export const DEFAULT_WARN_DAYS = 30;

export const settingsQuery = queryOptions({
  queryKey: ["system_settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("system_settings").select("key, value");
    if (error) throw error;
    const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    const w = Number(map["calibration_warning_days"]);
    return { warnDays: Number.isFinite(w) && w >= 0 ? w : DEFAULT_WARN_DAYS };
  },
});

export type AlertKind = "overdue" | "due_today" | "due_soon" | "fail" | "indeterminate" | "pending_review";
export type Alert = { key: string; kind: AlertKind; title: string; detail: string; equipmentId: string | null; recordId: string | null; severity: 0 | 1 | 2 };

type Eq = { id: string; equipment_code: string; name: string; status: string; next_calibration_due: string | null; deleted_at?: string | null };
type Rec = { id: string; equipment_id: string | null; workflow_status: string; result: string; certificate_number: string | null; confirmed_at: string | null; calibration_date: string | null };

export const alertKindLabel: Record<AlertKind, string> = {
  overdue: "เกินกำหนดสอบเทียบ", due_today: "ถึงกำหนดสอบเทียบ", due_soon: "ใกล้ครบกำหนดสอบเทียบ",
  fail: "ผลสอบเทียบ FAIL", indeterminate: "ผลสอบเทียบ INDETERMINATE", pending_review: "รอ Admin ตรวจสอบ",
};

/** Alerts are derived from current data, so they always reflect the real state. */
export function buildAlerts(equipment: Eq[], records: Rec[], warnDays: number, today = new Date()): Alert[] {
  const out: Alert[] = [];
  const name = new Map(equipment.map((e) => [e.id, `${e.equipment_code} · ${e.name}`]));
  for (const e of equipment) {
    if (e.deleted_at || e.status === "retired" || e.status === "inactive") continue;
    const n = daysUntil(e.next_calibration_due, today);
    if (n === null) continue;
    const s = dueState(e.next_calibration_due, warnDays, today);
    if (n === 0) out.push({ key: `due0-${e.id}`, kind: "due_today", title: name.get(e.id)!, detail: "ครบกำหนดสอบเทียบวันนี้", equipmentId: e.id, recordId: null, severity: 2 });
    else if (s === "overdue") out.push({ key: `over-${e.id}`, kind: "overdue", title: name.get(e.id)!, detail: `เกินกำหนด ${-n} วัน`, equipmentId: e.id, recordId: null, severity: 2 });
    else if (s === "due_soon") out.push({ key: `soon-${e.id}`, kind: "due_soon", title: name.get(e.id)!, detail: `อีก ${n} วัน`, equipmentId: e.id, recordId: null, severity: 1 });
  }
  // latest confirmed result per equipment
  const latest = new Map<string, Rec>();
  for (const r of records) {
    if (r.workflow_status !== "confirmed" || !r.equipment_id) continue;
    const cur = latest.get(r.equipment_id);
    if (!cur || (r.calibration_date ?? "") > (cur.calibration_date ?? "")) latest.set(r.equipment_id, r);
  }
  for (const r of latest.values()) {
    if (r.result === "fail" || r.result === "indeterminate") {
      out.push({ key: `res-${r.id}`, kind: r.result, title: name.get(r.equipment_id!) ?? "—", detail: `Certificate ${r.certificate_number ?? "—"}`, equipmentId: r.equipment_id, recordId: r.id, severity: r.result === "fail" ? 2 : 1 });
    }
  }
  for (const r of records) {
    if (["pending_review", "extraction_completed", "revision_required", "re_analysis"].includes(r.workflow_status)) {
      out.push({ key: `rev-${r.id}`, kind: "pending_review", title: r.equipment_id ? name.get(r.equipment_id) ?? "—" : "ยังไม่ระบุเครื่องมือ", detail: `Certificate ${r.certificate_number ?? "—"}`, equipmentId: r.equipment_id, recordId: r.id, severity: 1 });
    }
  }
  return out.sort((a, b) => b.severity - a.severity);
}

export const alertRecordsQuery = queryOptions({
  queryKey: ["calibration_records", "alerts"],
  queryFn: async () => {
    const { data, error } = await supabase.from("calibration_records")
      .select("id, equipment_id, workflow_status, result, certificate_number, confirmed_at, calibration_date").is("deleted_at", null);
    if (error) throw error;
    return data;
  },
});
