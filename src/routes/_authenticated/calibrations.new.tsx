import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { FileUp, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { equipmentListQuery } from "@/lib/equipment-queries";
import { aiStatusFn, extractCertificateFn } from "@/lib/calibration.functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/calibrations/new")({
  head: () => ({
    meta: [
      { title: "AI Certificate Analysis — LabCal" },
      { name: "description", content: "อัปโหลด Calibration Certificate ให้ AI อ่านข้อมูล แล้วตรวจสอบก่อนบันทึก" },
      { property: "og:title", content: "AI Certificate Analysis — LabCal" },
      { property: "og:description", content: "อัปโหลดและอ่าน Calibration Certificate" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(equipmentListQuery),
  component: NewCal,
});

const ALLOWED = ["application/pdf", "image/jpeg", "image/png"];

function NewCal() {
  const { data: equipment } = useSuspenseQuery(equipmentListQuery);
  const { data: me } = useMe();
  const navigate = useNavigate();
  const aiStatus = useServerFn(aiStatusFn);
  const extract = useServerFn(extractCertificateFn);
  const { data: ai } = useQuery({ queryKey: ["ai-status"], queryFn: () => aiStatus() });
  const [eq, setEq] = useState("auto");
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<"idle" | "uploading" | "reading">("idle");

  if (me && !me.isAdmin) return <div className="py-20 text-center text-muted-foreground">หน้านี้สำหรับ Admin เท่านั้น</div>;

  async function start() {
    if (!file || !me?.organizationId) return;
    if (!ALLOWED.includes(file.type)) return void toast.error("รองรับเฉพาะ PDF, JPG, JPEG, PNG");
    if (file.size > 20 * 1024 * 1024) return void toast.error("ไฟล์ใหญ่เกิน 20 MB");
    setStep("uploading");
    const { data: rec, error } = await supabase.from("calibration_records")
      .insert({ organization_id: me.organizationId, equipment_id: eq === "auto" ? null : eq, workflow_status: "draft" }).select("id").single();
    if (error || !rec) { setStep("idle"); return void toast.error(error?.message ?? "สร้างรายการไม่สำเร็จ"); }
    const safe = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `${me.organizationId}/${rec.id}/${Date.now()}_${safe}`;
    const up = await supabase.storage.from("certificates").upload(path, file, { contentType: file.type });
    if (up.error) { setStep("idle"); return void toast.error("อัปโหลดไม่สำเร็จ: " + up.error.message); }
    await supabase.from("calibration_attachments").insert({ organization_id: me.organizationId, record_id: rec.id, storage_path: path, file_name: file.name, mime_type: file.type, size_bytes: file.size });
    await supabase.from("calibration_records").update({ workflow_status: "uploaded" }).eq("id", rec.id);
    setStep("reading");
    try {
      const res = await extract({ data: { recordId: rec.id } });
      if (res.ok) toast.success("AI อ่านเอกสารเสร็จแล้ว กรุณาตรวจสอบข้อมูล");
      else toast.error(res.message);
    } catch (e) {
      toast.error((e as Error).message);
    }
    navigate({ to: "/calibrations/$id", params: { id: rec.id } });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div><h1 className="text-2xl font-bold">AI Certificate Analysis</h1><p className="text-sm text-muted-foreground">อัปโหลด Calibration Certificate ให้ AI อ่านข้อมูล — ผลทุกอย่างต้องผ่านการตรวจสอบโดย Admin</p></div>
      <Card className="flex items-center gap-3 p-4 text-sm">
        <Sparkles className="h-4 w-4 text-secondary" />
        สถานะ AI: {ai ? (ai.connected ? <span className="font-medium text-pass">เชื่อมต่อแล้ว (Lovable AI)</span> : <span className="font-medium text-fail">ยังไม่ได้เชื่อมต่อ</span>) : "กำลังตรวจสอบ..."}
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">1. เลือกเครื่องมือ</CardTitle><CardDescription>หรือให้ AI ช่วยจำแนกประเภท แล้วเลือกเครื่องมือในหน้าตรวจสอบ</CardDescription></CardHeader>
        <CardContent>
          <Select value={eq} onValueChange={setEq}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">ให้ AI ช่วยจำแนก / เลือกภายหลัง</SelectItem>
              {equipment.map((e) => <SelectItem key={e.id} value={e.id}>{e.equipment_code} · {e.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">2. อัปโหลด Certificate</CardTitle><CardDescription>PDF, JPG, JPEG, PNG ขนาดไม่เกิน 20 MB — จัดเก็บแบบส่วนตัว</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5"><Label>ไฟล์</Label><Input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
          <Button className="w-full" disabled={!file || step !== "idle" || !ai?.connected} onClick={start}>
            {step === "idle" ? <><FileUp className="mr-2 h-4 w-4" />อัปโหลดและให้ AI อ่าน</> : <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{step === "uploading" ? "กำลังอัปโหลด..." : "AI กำลังอ่านเอกสาร (อาจใช้เวลา 1–2 นาที)..."}</>}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
