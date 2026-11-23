import { AdminActions } from "@/components/app/admin-actions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { categoriesQuery } from "@/lib/equipment-queries";
import { profilesQuery, profileStatusLabel } from "@/lib/profile-queries";
import { DECISION_RULES } from "@/lib/calibration-engine";
import { formatThaiDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/profiles/")({
  head: () => ({
    meta: [
      { title: "Calibration Profiles — LabCal" },
      { name: "description", content: "กำหนดสูตร เกณฑ์ยอมรับ และ Decision Rule แยกตามประเภทเครื่องมือ" },
      { property: "og:title", content: "Calibration Profiles — LabCal" },
      { property: "og:description", content: "Calibration Profiles และ Acceptance Criteria" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(profilesQuery), context.queryClient.ensureQueryData(categoriesQuery)]),
  component: Profiles,
});

function Profiles() {
  const { data: profiles } = useSuspenseQuery(profilesQuery);
  const { data: cats } = useSuspenseQuery(categoriesQuery);
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Record<string, string>>({ calculation_version: "1.0", decision_rule_code: "simple_acceptance", calculation_formula: "Error = Measured − Reference" });
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  async function create() {
    if (!me?.organizationId) return;
    const { data, error } = await supabase.from("calibration_profiles").insert({
      organization_id: me.organizationId, type_id: f["type_id"] ?? null, name: f["name"]?.trim() ?? "", parameter: f["parameter"] || null,
      calculation_formula: f["calculation_formula"] || null, unit: f["unit"] || null, decision_rule_code: f["decision_rule_code"] || null,
      decision_rule: f["decision_rule_code"] ? DECISION_RULES[f["decision_rule_code"] as keyof typeof DECISION_RULES].description : null,
      uncertainty_requirements: f["uncertainty_requirements"] || null, calculation_version: f["calculation_version"] || "1.0",
      effective_date: f["effective_date"] || null, approved_by_name: f["approved_by_name"] || null, status: "draft",
    }).select("id").single();
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["calibration_profiles"] });
    setOpen(false);
    navigate({ to: "/profiles/$id", params: { id: data.id } });
  }

  const typeName = (id: string | null) => cats.types.find((t) => t.id === id)?.name_en ?? "—";
  const configuredTypes = new Set(profiles.filter((p) => p.status === "active").map((p) => p.type_id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold">Calibration Profiles</h1><p className="text-sm text-muted-foreground">สูตร เกณฑ์ยอมรับ และ Decision Rule แยกตามประเภทเครื่องมือ · AI ไม่สามารถสร้างหรือแก้ไขเกณฑ์ได้</p></div>
        {me?.isAdmin && <Button onClick={() => setOpen(true)}><Plus className="mr-1 h-4 w-4" />สร้าง Profile</Button>}
      </div>
      <Card className="overflow-x-auto"><Table>
        <TableHeader><TableRow><TableHead>ประเภทเครื่องมือ</TableHead><TableHead>ชื่อ Profile</TableHead><TableHead>เวอร์ชัน</TableHead><TableHead>Decision Rule</TableHead><TableHead>เกณฑ์</TableHead><TableHead>มีผล</TableHead><TableHead>สถานะ</TableHead>{me?.isAdmin && <TableHead>จัดการ</TableHead>}</TableRow></TableHeader>
        <TableBody>
          {profiles.length === 0 && <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">ยังไม่มี Calibration Profile — ทุกประเภทเครื่องมือจึงอยู่ในสถานะ NOT CONFIGURED</TableCell></TableRow>}
          {profiles.map((p) => (
            <TableRow key={p.id}>
              <TableCell>{typeName(p.type_id)}</TableCell>
              <TableCell><Link to="/profiles/$id" params={{ id: p.id }} className="font-medium text-primary hover:underline">{p.name}</Link></TableCell>
              <TableCell className="font-mono text-xs">v{p.calculation_version}</TableCell>
              <TableCell className="text-xs">{p.decision_rule_code ? DECISION_RULES[p.decision_rule_code as keyof typeof DECISION_RULES]?.label : "—"}</TableCell>
              <TableCell className="font-mono">{(p.acceptance_criteria as unknown as { count: number }[])[0]?.count ?? 0}</TableCell>
              <TableCell>{formatThaiDate(p.effective_date)}</TableCell>
              <TableCell><span className={cn("rounded border px-2 py-0.5 text-xs", p.status === "active" ? "border-pass/40 bg-pass/10 text-pass" : "bg-muted text-muted-foreground")}>{profileStatusLabel[p.status]}</span></TableCell>
              {me?.isAdmin && <TableCell><AdminActions entity="profile" id={p.id} name={p.name} onEdit={() => navigate({ to: "/profiles/$id", params: { id: p.id } })} /></TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table></Card>
      <Card className="p-4">
        <div className="mb-2 text-sm font-semibold">สถานะการตั้งค่าตามประเภทเครื่องมือ</div>
        <div className="flex flex-wrap gap-2">
          {cats.types.map((t) => (
            <span key={t.id} className={cn("rounded border px-2 py-1 text-xs", configuredTypes.has(t.id) ? "border-pass/40 bg-pass/10 text-pass" : "bg-muted text-muted-foreground")}>
              {t.name_en}: {configuredTypes.has(t.id) ? "ACTIVE" : "NOT CONFIGURED"}
            </span>
          ))}
        </div>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>สร้าง Calibration Profile (ร่าง)</DialogTitle></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2"><Label>ประเภทเครื่องมือ *</Label>
              <Select value={f["type_id"] ?? ""} onValueChange={(v) => set("type_id", v)}><SelectTrigger><SelectValue placeholder="เลือกประเภท" /></SelectTrigger>
                <SelectContent>{cats.categories.flatMap((c) => cats.types.filter((t) => t.category_id === c.id).map((t) => <SelectItem key={t.id} value={t.id}>{c.name_th} · {t.name_en}</SelectItem>))}</SelectContent></Select></div>
            <div className="space-y-1.5"><Label>ชื่อ Profile *</Label><Input value={f["name"] ?? ""} onChange={(e) => set("name", e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Calculation Version *</Label><Input value={f["calculation_version"] ?? ""} onChange={(e) => set("calculation_version", e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Parameter</Label><Input value={f["parameter"] ?? ""} onChange={(e) => set("parameter", e.target.value)} placeholder="เช่น Volume, Temperature" /></div>
            <div className="space-y-1.5"><Label>หน่วย (Unit)</Label><Input value={f["unit"] ?? ""} onChange={(e) => set("unit", e.target.value)} /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>สูตรคำนวณ</Label><Input value={f["calculation_formula"] ?? ""} disabled /><p className="text-xs text-muted-foreground">Engine เวอร์ชันปัจจุบันรองรับ Error = Measured − Reference (หรือใช้ Error ตาม Certificate เมื่อคำนวณไม่ได้)</p></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>Decision Rule *</Label>
              <Select value={f["decision_rule_code"] ?? ""} onValueChange={(v) => set("decision_rule_code", v)}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(DECISION_RULES).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent></Select>
              <p className="text-xs text-muted-foreground">{DECISION_RULES[(f["decision_rule_code"] ?? "simple_acceptance") as keyof typeof DECISION_RULES]?.description}</p></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>ข้อกำหนด Measurement Uncertainty</Label><Textarea value={f["uncertainty_requirements"] ?? ""} onChange={(e) => set("uncertainty_requirements", e.target.value)} /></div>
            <div className="space-y-1.5"><Label>วันที่มีผล (Effective Date)</Label><Input type="date" value={f["effective_date"] ?? ""} onChange={(e) => set("effective_date", e.target.value)} /></div>
            <div className="space-y-1.5"><Label>ผู้ตรวจสอบ/รับรองเกณฑ์</Label><Input value={f["approved_by_name"] ?? ""} onChange={(e) => set("approved_by_name", e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button disabled={!f["type_id"] || !f["name"]?.trim()} onClick={create}>สร้างร่าง</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
