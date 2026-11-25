import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Pencil, Trash2, GitBranch } from "lucide-react";
import { useMe } from "@/hooks/use-auth";
import { manageDataFn } from "@/lib/admin-management.functions";
import { DECISION_RULES } from "@/lib/calibration-engine";
import { isReasonOptional } from "@/lib/admin-management";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Json } from "@/integrations/supabase/types";

export type EditField = { key: string; label: string; type?: "number" | "date"; options?: Record<string, string>; required?: boolean };
export function AdminActions({ entity, id, name, values = {}, fields = [], onEdit, revision = false, archive = true }: {
  entity: string; id: string; name: string; values?: Record<string, Json>; fields?: EditField[];
  onEdit?: () => void; revision?: boolean; archive?: boolean;
}) {
  const { data: me } = useMe();
  const call = useServerFn(manageDataFn);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [action, setAction] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const optionalReason = action !== null && isReasonOptional(entity, action);
  if (!me?.isAdmin) return null;
  function open(a: string) { setReason(""); setForm(Object.fromEntries(fields.map((f) => [f.key, String(values[f.key] ?? "")]))); setAction(a); }
  async function save() {
    if (!action) return;
    setBusy(true);
    try {
      const patch: Record<string, Json> = {};
      if (action === "update") for (const field of fields) {
        const v = form[field.key]?.trim() ?? "";
        if (field.required && !v) throw new Error(`กรุณาระบุ ${field.label}`);
        if (field.type === "number" && v && !Number.isFinite(Number(v))) throw new Error("กรุณาระบุตัวเลข");
        patch[field.key] = v ? field.type === "number" ? Number(v) : v : null;
      }
      if (entity === "profile" && typeof patch["decision_rule_code"] === "string") {
        const rule = Object.entries(DECISION_RULES).find(([key]) => key === patch["decision_rule_code"]);
        if (!rule) throw new Error("Decision Rule ไม่ถูกต้อง");
        patch["decision_rule"] = rule[1].description;
      }
      const result = await call({ data: { entity, id, action, patch, reason } });
      await qc.invalidateQueries();
      toast.success(action === "revision" ? "สร้าง Revision แล้ว" : "บันทึกพร้อมประวัติแล้ว");
      setAction(null);
      if (action === "revision" && result.id) await navigate({ to: "/calibrations/$id", params: { id: result.id } });
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return <>
    <div className="flex items-center gap-1">
      {(onEdit || fields.length > 0 || revision) && <Button size="sm" variant="outline" title={revision ? "สร้าง Revision" : "แก้ไข"} aria-label={revision ? "สร้าง Revision" : "แก้ไข"} onClick={() => revision ? open("revision") : onEdit ? onEdit() : open("update")}>{revision ? <GitBranch className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}</Button>}
      {archive && <Button size="sm" variant="outline" title="ลบ/ยกเลิก (Soft Delete)" aria-label="ลบ/ยกเลิก" onClick={() => open("archive")}><Trash2 className="h-4 w-4" /></Button>}
    </div>
    <Dialog open={action !== null} onOpenChange={(o) => { if (!o && !busy) setAction(null); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{action === "archive" ? "ลบ/ยกเลิก" : action === "revision" ? "สร้าง Revision" : "แก้ไข"} · {name}</DialogTitle>
          <DialogDescription>{action === "archive" ? "เก็บข้อมูลและประวัติเดิมไว้ ไม่ลบถาวร" : action === "revision" ? "ฉบับยืนยันเดิมไม่เปลี่ยนแปลง ระบบสร้างฉบับใหม่ที่เชื่อมโยงกัน" : "บันทึกการเปลี่ยนแปลงพร้อมเหตุผลใน Audit Trail"}</DialogDescription></DialogHeader>
        {action === "update" && fields.map((f) => <div key={f.key} className="space-y-1.5"><Label>{f.label}{f.required ? " *" : ""}</Label>{f.options ? <Select value={form[f.key] ?? ""} onValueChange={(v) => setForm((s) => ({ ...s, [f.key]: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(f.options).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select> : <Input aria-label={f.label} type={f.type ?? "text"} value={form[f.key] ?? ""} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} />}</div>)}
        <div className="space-y-1.5"><Label>{optionalReason ? "เหตุผล (ไม่บังคับ)" : "เหตุผล *"}</Label><Textarea aria-label="เหตุผล" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setAction(null)}>ยกเลิก</Button><Button disabled={busy || (!optionalReason && !reason.trim())} onClick={save}>ยืนยัน</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}