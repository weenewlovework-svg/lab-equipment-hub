import { useServerFn } from "@tanstack/react-start";
import { changeProfileFn } from "@/lib/admin-management.functions";
import { AdminActions } from "@/components/app/admin-actions";
import { managementMode } from "@/lib/admin-management";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Copy, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { categoriesQuery } from "@/lib/equipment-queries";
import { profileDetailQuery, profileStatusLabel } from "@/lib/profile-queries";
import { DECISION_RULES } from "@/lib/calibration-engine";
import { formatThaiDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";

export const Route = createFileRoute("/_authenticated/profiles/$id")({
  head: () => ({
    meta: [
      { title: "รายละเอียด Calibration Profile — LabCal" },
      { name: "description", content: "Acceptance Criteria และ Decision Rule ของ Calibration Profile" },
      { property: "og:title", content: "Calibration Profile — LabCal" },
      { property: "og:description", content: "Acceptance Criteria และ Decision Rule" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => Promise.all([context.queryClient.ensureQueryData(profileDetailQuery(params.id)), context.queryClient.ensureQueryData(categoriesQuery)]),
  component: ProfileDetail,
});

function ProfileDetail() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(profileDetailQuery(id));
  const { data: cats } = useSuspenseQuery(categoriesQuery);
  const { data: me } = useMe();
  const qc = useQueryClient();
  const change = useServerFn(changeProfileFn);
  const [reason, setReason] = useState("");
  const navigate = useNavigate();
  const [c, setC] = useState<Record<string, string>>({});
  const [activate, setActivate] = useState(false);
  const [ack, setAck] = useState(false);
  const [newVer, setNewVer] = useState<string | null>(null);
  const p = data.profile;
  if (!p) return <div className="py-20 text-center text-muted-foreground">ไม่พบ Profile</div>;
  const draft = p.status === "draft" && !!me?.isAdmin;
  const refresh = () => qc.invalidateQueries({ queryKey: ["calibration_profiles"] });

  async function addCriterion() {
    if (!me?.organizationId || !p) return;
    const num = (k: string) => (c[k]?.trim() ? Number(c[k]) : null);
    const lo = num("lower_limit"), hi = num("upper_limit");
    if (lo == null || hi == null || Number.isNaN(lo) || Number.isNaN(hi)) return void toast.error("กรุณาระบุขีดจำกัดล่างและบนเป็นตัวเลข");
    try {
      await change({ data: { action: "add", id: p.id, reason, version: "", values: {
        parameter: c["parameter"]?.trim() || "", nominal_value: num("nominal_value"), lower_limit: lo, upper_limit: hi,
        unit: c["unit"]?.trim() || null, reference_source: c["reference_source"]?.trim() || "",
      } } });
      setC({}); setReason(""); refresh();
    } catch (e) { toast.error((e as Error).message); }
  }
  async function doActivate() {
    if (!p) return;
    const { error } = await supabase.rpc("activate_calibration_profile", { _profile_id: p.id });
    if (error) return void toast.error(error.message);
    toast.success("เปิดใช้งาน Profile แล้ว"); setActivate(false); refresh();
  }
  async function newVersion() {
    if (!me?.organizationId || !p || !newVer?.trim()) return;
    try {
      const result = await change({ data: { action: "version", id: p.id, version: newVer.trim(), reason, values: {} } });
      if (!result.id) throw new Error("สร้างเวอร์ชันไม่สำเร็จ");
      setNewVer(null); refresh();
      navigate({ to: "/profiles/$id", params: { id: result.id } });
    } catch (e) { toast.error((e as Error).message); }
  }

  const type = cats.types.find((t) => t.id === p.type_id);
  const activeCriteria = data.criteria.filter((x) => x.is_active);
  return (
    <div className="space-y-6">
      <Link to="/profiles" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="mr-1 h-4 w-4" />Calibration Profiles</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="font-mono text-xs text-secondary">{type?.name_en} · v{p.calculation_version}</div>
          <h1 className="text-2xl font-bold">{p.name}</h1>
          <span className="mt-2 inline-block rounded border bg-muted px-2 py-0.5 text-xs">{profileStatusLabel[p.status]}</span>
        </div>
        {me?.isAdmin && <div className="flex gap-2">
          <AdminActions entity="profile" id={p.id} name={p.name} values={p} fields={managementMode("profile", p.status) === "update" ? [
            { key: "name", label: "ชื่อ Profile", required: true },
            { key: "type_id", label: "ประเภทเครื่องมือ", options: Object.fromEntries(cats.types.map((t) => [t.id, t.name_en])) },
            { key: "parameter", label: "Parameter" }, { key: "unit", label: "หน่วย" },
            { key: "calculation_version", label: "Calculation Version", required: true },
            { key: "decision_rule_code", label: "Decision Rule", options: Object.fromEntries(Object.entries(DECISION_RULES).map(([k, v]) => [k, v.label])) },
            { key: "uncertainty_requirements", label: "ข้อกำหนด Uncertainty" },
            { key: "effective_date", label: "วันที่มีผล", type: "date" }, { key: "approved_by_name", label: "ผู้รับรองเกณฑ์" },
          ] : []} />
          {draft && <Button onClick={() => { setAck(false); setActivate(true); }}><CheckCircle2 className="mr-1 h-4 w-4" />เปิดใช้งาน</Button>}
          {p.status !== "draft" && <Button variant="outline" onClick={() => { setReason(""); setNewVer(""); }}><Copy className="mr-1 h-4 w-4" />สร้างเวอร์ชันใหม่</Button>}
        </div>}
      </div>
      <Card><CardContent className="grid gap-4 p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div><div className="text-xs text-muted-foreground">Parameter / Unit</div>{p.parameter ?? "—"} {p.unit ? `(${p.unit})` : ""}</div>
        <div><div className="text-xs text-muted-foreground">สูตรคำนวณ</div><span className="font-mono text-xs">{p.calculation_formula ?? "—"}</span></div>
        <div><div className="text-xs text-muted-foreground">Decision Rule</div>{p.decision_rule_code ? DECISION_RULES[p.decision_rule_code as keyof typeof DECISION_RULES]?.label : "—"}<div className="text-xs text-muted-foreground">{p.decision_rule}</div></div>
        <div><div className="text-xs text-muted-foreground">ข้อกำหนด Uncertainty</div>{p.uncertainty_requirements ?? "—"}</div>
        <div><div className="text-xs text-muted-foreground">วันที่มีผล</div>{formatThaiDate(p.effective_date)}</div>
        <div><div className="text-xs text-muted-foreground">ผู้ตรวจสอบ/รับรองเกณฑ์</div>{p.approved_by_name ?? "—"}</div>
      </CardContent></Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Acceptance Criteria (ขีดจำกัดค่า Error ที่ยอมรับ)</CardTitle>
          <p className="text-xs text-muted-foreground">ระบบจับคู่เกณฑ์กับจุดวัดตามค่า Nominal (เว้นว่าง = ใช้กับทุกจุด) และตรวจหน่วยให้ตรงกัน · ต้องระบุแหล่งอ้างอิงทุกเกณฑ์ · แก้ไขได้เฉพาะสถานะร่าง</p></CardHeader>
        <Table>
          <TableHeader><TableRow><TableHead>Parameter</TableHead><TableHead>Nominal</TableHead><TableHead>Lower</TableHead><TableHead>Upper</TableHead><TableHead>Unit</TableHead><TableHead>แหล่งอ้างอิง</TableHead><TableHead>ใช้งาน</TableHead>{draft && <TableHead>จัดการ</TableHead>}</TableRow></TableHeader>
          <TableBody>
            {data.criteria.length === 0 && <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">ยังไม่มีเกณฑ์</TableCell></TableRow>}
            {data.criteria.map((x) => (
              <TableRow key={x.id} className={x.is_active ? "" : "opacity-50"}>
                <TableCell>{x.parameter || "ทุก Parameter"}</TableCell><TableCell className="font-mono">{x.nominal_value ?? "ทุกจุด"}</TableCell>
                <TableCell className="font-mono">{x.lower_limit}</TableCell><TableCell className="font-mono">{x.upper_limit}</TableCell>
                <TableCell>{x.unit ?? "—"}</TableCell><TableCell className="text-xs">{x.reference_source}</TableCell>
                <TableCell>{x.is_active ? "✓" : "—"}</TableCell>
                {draft && <TableCell><AdminActions entity="criterion" id={x.id} name={x.parameter || "เกณฑ์ยอมรับ"} values={x} fields={[
                  { key: "parameter", label: "Parameter" }, { key: "nominal_value", label: "Nominal", type: "number" },
                  { key: "lower_limit", label: "Lower", type: "number", required: true }, { key: "upper_limit", label: "Upper", type: "number", required: true },
                  { key: "unit", label: "Unit" }, { key: "reference_source", label: "แหล่งอ้างอิง", required: true },
                ]} /></TableCell>}
              </TableRow>
            ))}
            {draft && (
              <TableRow>
                {(["parameter", "nominal_value", "lower_limit", "upper_limit", "unit", "reference_source"] as const).map((k) => (
                  <TableCell key={k} className="p-1"><Input className="h-8 text-xs" value={c[k] ?? ""} onChange={(e) => setC((p) => ({ ...p, [k]: e.target.value }))}
                    placeholder={{ parameter: "เช่น Volume", nominal_value: "เช่น 100", lower_limit: "เช่น -0.8", upper_limit: "เช่น 0.8", unit: "เช่น µL", reference_source: "แหล่งอ้างอิง *" }[k]} /></TableCell>
                ))}
                <TableCell><Button size="sm" aria-label="เพิ่มเกณฑ์" disabled={!reason.trim()} onClick={addCriterion}><Plus className="h-3 w-3" /></Button></TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {draft && <div className="space-y-1.5 p-3"><Label>เหตุผลเพิ่มเกณฑ์ *</Label><Textarea aria-label="เหตุผลเพิ่มเกณฑ์" value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
      </Card>
      <Dialog open={activate} onOpenChange={setActivate}>
        <DialogContent>
          <DialogHeader><DialogTitle>เปิดใช้งาน Profile นี้?</DialogTitle>
            <DialogDescription>ระบบจะใช้เกณฑ์ {activeCriteria.length} รายการตัดสิน PASS / FAIL / INDETERMINATE สำหรับ {type?.name_en} ทั้งหมด Profile เวอร์ชันเดิม (ถ้ามี) จะถูกปลดระวาง และหลังเปิดใช้งานจะแก้ไขไม่ได้</DialogDescription></DialogHeader>
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={ack} onCheckedChange={(v) => setAck(!!v)} />ข้าพเจ้ายืนยันว่าเกณฑ์ยอมรับและ Decision Rule ได้ผ่านการตรวจสอบจากผู้เชี่ยวชาญ/ผู้รับผิดชอบคุณภาพแล้ว</label>
          <DialogFooter><Button variant="outline" onClick={() => setActivate(false)}>ยกเลิก</Button><Button disabled={!ack} onClick={doActivate}>ยืนยันเปิดใช้งาน</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={newVer !== null} onOpenChange={(o) => !o && setNewVer(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>สร้างเวอร์ชันใหม่</DialogTitle><DialogDescription>คัดลอก Profile และเกณฑ์ปัจจุบันเป็นร่างใหม่ เวอร์ชันเดิมยังคงอยู่และถูกอ้างอิงใน Record ที่ยืนยันแล้ว</DialogDescription></DialogHeader>
          <div className="space-y-1.5"><Label>Calculation Version ใหม่ *</Label><Input value={newVer ?? ""} onChange={(e) => setNewVer(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>เหตุผล *</Label><Textarea aria-label="เหตุผล" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          <DialogFooter><Button variant="outline" onClick={() => setNewVer(null)}>ยกเลิก</Button><Button disabled={!newVer?.trim() || !reason.trim()} onClick={newVersion}>สร้าง</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
