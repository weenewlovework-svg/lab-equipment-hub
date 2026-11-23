import { useServerFn } from "@tanstack/react-start";
import { manageDataFn } from "@/lib/admin-management.functions";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { categoriesQuery, type Equipment, type EquipmentInsert } from "@/lib/equipment-queries";
import { equipmentStatusLabel } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type FormState = Record<string, string>;
const textFields: [keyof EquipmentInsert, string][] = [
  ["brand", "ยี่ห้อ (Brand)"], ["model", "รุ่น (Model)"], ["serial_number", "Serial Number"], ["asset_number", "เลขครุภัณฑ์ (Asset No.)"],
  ["measurement_range", "ช่วงการวัด (Range)"], ["resolution", "ความละเอียด (Resolution)"], ["unit", "หน่วย (Unit)"],
  ["location", "สถานที่ตั้ง (Location)"], ["department", "หน่วยงาน (Department)"], ["responsible_person", "ผู้รับผิดชอบ"],
];
const dateFields: [keyof EquipmentInsert, string][] = [
  ["purchase_date", "วันที่จัดซื้อ"], ["installation_date", "วันที่ติดตั้ง"], ["last_calibration_date", "สอบเทียบล่าสุด"],
];

function toState(e?: Equipment | null): FormState {
  const s: FormState = {};
  if (!e) return { status: "active" };
  for (const [k, v] of Object.entries(e)) s[k] = v == null ? "" : String(v);
  return s;
}

export function EquipmentFormDialog({ open, onOpenChange, equipment }: { open: boolean; onOpenChange: (o: boolean) => void; equipment?: Equipment | null }) {
  const qc = useQueryClient();
  const manage = useServerFn(manageDataFn);
  const [reason, setReason] = useState("");
  const { data: me } = useMe();
  const { data: cats } = useQuery(categoriesQuery);
  const [f, setF] = useState<FormState>(() => toState(equipment));
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  const types = (cats?.types ?? []).filter((t) => t.category_id === f["category_id"]);

  const save = useMutation({
    mutationFn: async () => {
      if (!me?.organizationId) throw new Error("ไม่พบหน่วยงานของผู้ใช้");
      const nz = (k: string) => (f[k]?.trim() ? f[k]?.trim() ?? null : null);
      const payload: EquipmentInsert = {
        organization_id: me.organizationId,
        equipment_code: nz("equipment_code") ?? "",
        name: f["name"]?.trim() ?? "",
        category_id: nz("category_id"),
        type_id: nz("type_id"),
        status: (f["status"] || "active") as NonNullable<EquipmentInsert["status"]>,
        remarks: nz("remarks"),
        calibration_interval_months: nz("calibration_interval_months") ? Number(f["calibration_interval_months"]) : null,
      };
      for (const [k] of [...textFields, ...dateFields]) (payload as Record<string, unknown>)[k] = nz(k as string);
      if (!payload.last_calibration_date || !payload.calibration_interval_months) payload.next_calibration_due = nz("next_calibration_due");
      if (equipment) {
        const { organization_id: _org, ...patch } = payload;
        await manage({ data: { entity: "equipment", id: equipment.id, action: "update", patch, reason } });
      } else {
        const { error } = await supabase.from("equipment").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(equipment ? "บันทึกการแก้ไขแล้ว" : "เพิ่มเครื่องมือแล้ว");
      qc.invalidateQueries({ queryKey: ["equipment"] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message.includes("duplicate") ? "รหัสเครื่องมือซ้ำในหน่วยงาน" : e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle>{equipment ? "แก้ไขข้อมูลเครื่องมือ" : "เพิ่มเครื่องมือ"}</DialogTitle></DialogHeader>
        <form id="eqform" onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>รหัสเครื่องมือ (Equipment ID)</Label>
            <Input value={f["equipment_code"] ?? ""} onChange={(e) => set("equipment_code", e.target.value)} placeholder="เว้นว่างเพื่อสร้างอัตโนมัติ" />
          </div>
          <div className="space-y-1.5">
            <Label>ชื่อเครื่องมือ (Equipment Name) *</Label>
            <Input required value={f["name"] ?? ""} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>หมวดหมู่ (Category)</Label>
            <Select value={f["category_id"] ?? ""} onValueChange={(v) => setF((p) => ({ ...p, category_id: v, type_id: "" }))}>
              <SelectTrigger><SelectValue placeholder="เลือกหมวดหมู่" /></SelectTrigger>
              <SelectContent>{cats?.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name_th} · {c.name_en}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>ประเภท (Equipment Type)</Label>
            <Select value={f["type_id"] ?? ""} onValueChange={(v) => set("type_id", v)} disabled={!types.length}>
              <SelectTrigger><SelectValue placeholder="เลือกประเภท" /></SelectTrigger>
              <SelectContent>{types.map((t) => <SelectItem key={t.id} value={t.id}>{t.name_en}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {textFields.map(([k, l]) => (
            <div key={k} className="space-y-1.5"><Label>{l}</Label><Input value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)} /></div>
          ))}
          {dateFields.map(([k, l]) => (
            <div key={k} className="space-y-1.5"><Label>{l}</Label><Input type="date" value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)} /></div>
          ))}
          <div className="space-y-1.5">
            <Label>รอบสอบเทียบ (เดือน)</Label>
            <Input type="number" min={1} value={f["calibration_interval_months"] ?? ""} onChange={(e) => set("calibration_interval_months", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>ครบกำหนดสอบเทียบถัดไป</Label>
            <Input type="date" value={f["next_calibration_due"] ?? ""} onChange={(e) => set("next_calibration_due", e.target.value)}
              disabled={!!(f["last_calibration_date"] && f["calibration_interval_months"])} />
            {f["last_calibration_date"] && f["calibration_interval_months"] && <p className="text-xs text-muted-foreground">คำนวณอัตโนมัติจากวันสอบเทียบล่าสุด + รอบสอบเทียบ</p>}
          </div>
          <div className="space-y-1.5">
            <Label>สถานะ (Status)</Label>
            <Select value={f["status"] ?? "active"} onValueChange={(v) => set("status", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(equipmentStatusLabel).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2"><Label>หมายเหตุ (Remarks)</Label><Textarea value={f["remarks"] ?? ""} onChange={(e) => set("remarks", e.target.value)} /></div>
          {equipment && <div className="space-y-1.5 sm:col-span-2"><Label>เหตุผล *</Label><Textarea required aria-label="เหตุผล" value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>ยกเลิก</Button>
          <Button type="submit" form="eqform" disabled={save.isPending}>บันทึก</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
