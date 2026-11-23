import { AdminActions } from "@/components/app/admin-actions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Calculator, CheckCircle2, GitBranch, Loader2, Plus, Sparkles, Undo2, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { categoriesQuery, equipmentListQuery } from "@/lib/equipment-queries";
import { extractCertificateFn, reanalyzeFn, saveCorrectionsFn, type MeasurementEdit } from "@/lib/calibration.functions";
import { formatThaiDate } from "@/lib/format";
import type { EngineOutput } from "@/lib/calibration-engine";
import { certFieldLabels, reviewActionLabel, workflowLabel } from "@/lib/workflow";
import { ResultBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const recordQuery = (id: string) => queryOptions({
  queryKey: ["calibration_records", id],
  queryFn: async () => {
    const [r, m, a, rv, it] = await Promise.all([
      supabase.from("calibration_records").select("*").eq("id", id).maybeSingle(),
      supabase.from("calibration_measurements").select("*").eq("record_id", id).order("point_index"),
      supabase.from("calibration_attachments").select("*").eq("record_id", id).order("created_at"),
      supabase.from("calibration_reviews").select("*").eq("record_id", id).order("created_at", { ascending: false }),
      supabase.from("calibration_interpretations").select("*").eq("record_id", id).order("created_at", { ascending: false }).limit(1),
    ]);
    if (r.error) throw r.error;
    return { record: r.data, measurements: m.data ?? [], attachments: a.data ?? [], reviews: rv.data ?? [], interpretation: it.data?.[0] ?? null };
  },
});

export const Route = createFileRoute("/_authenticated/calibrations/$id")({
  head: () => ({
    meta: [
      { title: "ตรวจสอบผลสอบเทียบ — LabCal" },
      { name: "description", content: "ตรวจสอบข้อมูลที่ AI อ่านจาก Certificate แก้ไข คำนวณใหม่ และยืนยันผล" },
      { property: "og:title", content: "ตรวจสอบผลสอบเทียบ — LabCal" },
      { property: "og:description", content: "Admin Review & Confirmation" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => Promise.all([
    context.queryClient.ensureQueryData(recordQuery(params.id)),
    context.queryClient.ensureQueryData(equipmentListQuery),
    context.queryClient.ensureQueryData(categoriesQuery),
  ]),
  component: Review,
});

type Extracted = { certificate?: Record<string, { value: string | null; status: string; source_text: string | null }>; measurements?: Array<Record<string, string | null>>; classification?: { suggested_type_code: string | null; confidence: string; reason: string | null }; document_notes?: string | null };
type Calc = EngineOutput;
const numKeys = ["nominal_value", "reference_value", "measured_value", "indication_value", "error", "correction", "uncertainty", "coverage_factor"] as const;
const EDITABLE = ["draft", "uploaded", "extraction_completed", "pending_review", "revision_required", "re_analysis", "extraction_failed"];

function Review() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(recordQuery(id));
  const { data: equipment } = useSuspenseQuery(equipmentListQuery);
  const { data: cats } = useSuspenseQuery(categoriesQuery);
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const saveFn = useServerFn(saveCorrectionsFn);
  const extractFn = useServerFn(extractCertificateFn);
  const reanalyze = useServerFn(reanalyzeFn);
  const r = data.record;
  const ext = (r?.extracted_data ?? {}) as Extracted;
  const calc = r?.calculated_data as Calc | null;

  const [cert, setCert] = useState<Record<string, string>>({});
  const [calDate, setCalDate] = useState("");
  const [repDate, setRepDate] = useState("");
  const [eqId, setEqId] = useState("");
  const [meas, setMeas] = useState<MeasurementEdit[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState<null | "confirm" | "return" | "reject" | "revision">(null);
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (!r) return;
    const cd = (r.corrected_data ?? {}) as Record<string, string | null>;
    setCert(Object.fromEntries(certFieldLabels.map(([k]) => [k, cd[k] ?? ""])));
    setCalDate(r.calibration_date ?? "");
    setRepDate(r.report_date ?? "");
    setEqId(r.equipment_id ?? "");
    setMeas(data.measurements.map((m) => ({
      id: m.id, point_index: m.point_index, parameter: m.parameter, nominal_value: m.nominal_value, reference_value: m.reference_value,
      measured_value: m.measured_value, indication_value: m.indication_value, error: m.error, correction: m.correction, uncertainty: m.uncertainty,
      coverage_factor: m.coverage_factor, unit: m.unit, tolerance: m.tolerance, reported_result: m.reported_result,
    })));
    setDirty(false);
  }, [r, data.measurements]);

  const path = data.attachments[0]?.storage_path;
  const { data: signedUrl } = useQuery({
    queryKey: ["signed", path],
    enabled: !!path,
    staleTime: 8 * 60_000,
    queryFn: async () => (await supabase.storage.from("certificates").createSignedUrl(path!, 600)).data?.signedUrl ?? null,
  });

  const selectedEq = equipment.find((e) => e.id === eqId);
  const suggested = ext.classification?.suggested_type_code ? cats.types.find((t) => t.code === ext.classification!.suggested_type_code) : null;
  const eqType = selectedEq?.type_id ? cats.types.find((t) => t.id === selectedEq.type_id) : null;
  const typeMismatch = !!(suggested && eqType && suggested.id !== eqType.id);
  const matchingEq = useMemo(() => (suggested ? equipment.filter((e) => e.type_id === suggested.id) : []), [suggested, equipment]);

  if (!r) return <div className="py-20 text-center text-muted-foreground">ไม่พบรายการ</div>;
  const canEdit = !!me?.isAdmin && EDITABLE.includes(r.workflow_status);
  const userName = (uid: string | null) => (uid === me?.id ? (me?.fullName ?? "คุณ") : "Admin");

  const refresh = () => { qc.invalidateQueries({ queryKey: ["calibration_records"] }); qc.invalidateQueries({ queryKey: ["equipment"] }); };

  async function save() {
    if (!comment.trim()) { toast.error("กรุณาระบุเหตุผลการแก้ไข"); return; }
    setBusy(true);
    try {
      await saveFn({ data: {
        recordId: id, equipmentId: eqId || null, comment: comment || null,
        certificate: Object.fromEntries(Object.entries(cert).map(([k, v]) => [k, v.trim() || null])),
        calibrationDate: calDate || null, reportDate: repDate || null, measurements: meas,
      } });
      toast.success("บันทึกการแก้ไขและคำนวณใหม่แล้ว");
      refresh();
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  async function rerun() {
    setBusy(true);
    try { await reanalyze({ data: { recordId: id } }); toast.success("คำนวณใหม่แล้ว"); refresh(); } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  async function reExtract() {
    setBusy(true);
    try { const res = await extractFn({ data: { recordId: id } }); res.ok ? toast.success("AI อ่านเอกสารเสร็จแล้ว") : toast.error(res.message); }
    catch (e) { toast.error((e as Error).message); }
    refresh(); setBusy(false);
  }
  async function act() {
    if (!dlg || !me?.organizationId) return;
    setBusy(true);
    try {
      if (dlg === "confirm") {
        const { error } = await supabase.rpc("confirm_calibration", { _record_id: id, _comment: comment });
        if (error) throw error;
        toast.success("ยืนยันและบันทึกเป็น Final Calibration Record แล้ว");
      } else if (dlg === "revision") {
        const { data: newId, error } = await supabase.rpc("create_calibration_revision", { _record_id: id, _reason: comment });
        if (error) throw error;
        toast.success("สร้าง Revision ใหม่แล้ว");
        refresh(); setDlg(null); setComment(""); setBusy(false);
        navigate({ to: "/calibrations/$id", params: { id: newId as string } });
        return;
      } else {
        const status = dlg === "return" ? "revision_required" : "rejected";
        const { error } = await supabase.from("calibration_records").update({ workflow_status: status }).eq("id", id);
        if (error) throw error;
        await supabase.from("calibration_reviews").insert({ organization_id: me.organizationId, record_id: id, action: dlg, comment });
        toast.success(dlg === "return" ? "ส่งกลับแก้ไขแล้ว" : "ปฏิเสธรายการแล้ว");
      }
      refresh(); setDlg(null); setComment("");
    } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }

  const setM = (i: number, k: keyof MeasurementEdit, v: string) => {
    setDirty(true);
    setMeas((p) => p.map((m, j) => (j !== i ? m : { ...m, [k]: (numKeys as readonly string[]).includes(k) ? (v.trim() === "" ? null : Number.isFinite(Number(v)) ? Number(v) : m[k]) : v || null })));
  };

  return (
    <div className="space-y-5">
      <Link to="/calibrations" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="mr-1 h-4 w-4" />การสอบเทียบ</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="font-mono text-xs text-secondary">{r.certificate_number ?? "ยังไม่มีเลขที่ Certificate"}{r.revision_number > 1 ? ` · Revision ${r.revision_number}` : ""}</div>
          <h1 className="text-2xl font-bold">{selectedEq ? `${selectedEq.equipment_code} · ${selectedEq.name}` : "ตรวจสอบผลสอบเทียบ"}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded border bg-muted px-2 py-0.5 text-xs">{workflowLabel[r.workflow_status]}</span>
            <ResultBadge result={r.result} />
            {r.confirmed_at && <span className="text-xs text-muted-foreground">ยืนยันเมื่อ {new Date(r.confirmed_at).toLocaleString("th-TH")} โดย {userName(r.confirmed_by)}</span>}
            {r.revision_of && <Link to="/calibrations/$id" params={{ id: r.revision_of }} className="text-xs text-primary underline">ดูฉบับก่อนหน้า</Link>}
          </div>
        </div>
        {me?.isAdmin && (
          <div className="flex flex-wrap gap-2">
            <AdminActions entity="calibration" id={id} name={r.certificate_number ?? "รายการสอบเทียบ"} archive={!["confirmed", "superseded", "processing"].includes(r.workflow_status)} />
            {(r.workflow_status === "extraction_failed" || r.workflow_status === "uploaded") && <Button variant="outline" disabled={busy} onClick={reExtract}><Sparkles className="mr-1 h-4 w-4" />สั่ง AI อ่านอีกครั้ง</Button>}
            {canEdit && <Button variant="outline" disabled={busy} onClick={save}>{busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Calculator className="mr-1 h-4 w-4" />}บันทึกการแก้ไขและคำนวณใหม่</Button>}
            {canEdit && !dirty && r.workflow_status !== "extraction_failed" && <Button variant="outline" disabled={busy} onClick={rerun}><Calculator className="mr-1 h-4 w-4" />คำนวณใหม่ (Re-analysis)</Button>}
            {canEdit && r.workflow_status !== "extraction_failed" && <>
              <Button variant="outline" disabled={busy} onClick={() => setDlg("return")}><Undo2 className="mr-1 h-4 w-4" />ส่งกลับแก้ไข</Button>
              <Button variant="outline" disabled={busy} onClick={() => setDlg("reject")}><XCircle className="mr-1 h-4 w-4" />ปฏิเสธ</Button>
              <Button disabled={busy || dirty || !["pending_review", "re_analysis"].includes(r.workflow_status)} onClick={() => setDlg("confirm")} title={dirty ? "กรุณาบันทึกและคำนวณใหม่ก่อนยืนยัน" : ""}><CheckCircle2 className="mr-1 h-4 w-4" />ยืนยันผล</Button>
            </>}
            {r.workflow_status === "confirmed" && <Button variant="outline" onClick={() => setDlg("revision")}><GitBranch className="mr-1 h-4 w-4" />สร้าง Revision</Button>}
          </div>
        )}
      </div>
      {canEdit && <div className="space-y-1.5"><Label>เหตุผลการแก้ไข *</Label><Textarea aria-label="เหตุผลการแก้ไข" value={comment} onChange={(e) => setComment(e.target.value)} /></div>}
      {dirty && <div className="rounded-md border border-indeterminate/50 bg-indeterminate/15 px-4 py-2 text-sm">มีการแก้ไขที่ยังไม่บันทึก — ต้องบันทึกและคำนวณใหม่ก่อนจึงจะยืนยันผลได้</div>}
      {r.workflow_status === "extraction_failed" && <div className="rounded-md border border-fail/40 bg-fail/10 px-4 py-2 text-sm">AI อ่านเอกสารไม่สำเร็จ{data.interpretation?.error_message ? `: ${data.interpretation.error_message}` : ""} — สามารถสั่งอ่านอีกครั้ง หรือกรอกข้อมูลเองแล้วบันทึก</div>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card className="overflow-hidden xl:sticky xl:top-20 xl:h-[calc(100vh-7rem)]">
          <CardHeader className="py-3"><CardTitle className="text-sm">เอกสารต้นฉบับ · {data.attachments[0]?.file_name ?? "—"}</CardTitle></CardHeader>
          <div className="h-[70vh] bg-muted xl:h-[calc(100%-3rem)]">
            {!signedUrl ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">{path ? "กำลังโหลด..." : "ไม่มีไฟล์"}</div>
              : data.attachments[0]?.mime_type === "application/pdf" ? <iframe src={signedUrl} title="Certificate" className="h-full w-full" />
              : <div className="h-full overflow-auto"><img src={signedUrl} alt="Certificate" className="w-full" /></div>}
          </div>
        </Card>

        <Tabs defaultValue="cert">
          <TabsList className="flex-wrap">
            <TabsTrigger value="cert">ข้อมูล Certificate</TabsTrigger>
            <TabsTrigger value="meas">Measurement ({meas.length})</TabsTrigger>
            <TabsTrigger value="calc">ผลคำนวณ</TabsTrigger>
            <TabsTrigger value="hist">ประวัติ ({data.reviews.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="cert" className="space-y-4">
            <Card><CardContent className="space-y-3 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-secondary" />การจำแนกประเภทโดย AI</div>
              <div className="text-sm">{suggested ? <>AI แนะนำ: <b>{suggested.name_en}</b> <span className="text-muted-foreground">(ความมั่นใจ: {ext.classification?.confidence})</span></> : <span className="text-muted-foreground">AI จำแนกประเภทไม่ได้ — กรุณาเลือกเครื่องมือเอง</span>}</div>
              {ext.classification?.reason && <div className="text-xs text-muted-foreground">{ext.classification.reason}</div>}
              <div className="space-y-1.5">
                <Label>เครื่องมือที่สอบเทียบ (ต้องระบุก่อนยืนยัน)</Label>
                <Select value={eqId} onValueChange={(v) => { setEqId(v); setDirty(true); }} disabled={!canEdit}>
                  <SelectTrigger><SelectValue placeholder="เลือกเครื่องมือ" /></SelectTrigger>
                  <SelectContent>
                    {matchingEq.length > 0 && matchingEq.map((e) => <SelectItem key={"s" + e.id} value={e.id}>★ {e.equipment_code} · {e.name}</SelectItem>)}
                    {equipment.filter((e) => !matchingEq.includes(e)).map((e) => <SelectItem key={e.id} value={e.id}>{e.equipment_code} · {e.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {selectedEq && <div className="text-xs text-muted-foreground">ประเภทในทะเบียน: {eqType?.name_en ?? "ยังไม่กำหนดประเภท"}</div>}
                {typeMismatch && <div className="text-xs text-fail">ประเภทที่ AI แนะนำไม่ตรงกับประเภทในทะเบียน — โปรดตรวจสอบว่าเลือกเครื่องมือถูกต้อง</div>}
              </div>
            </CardContent></Card>
            <Card><CardContent className="space-y-4 p-4">
              {certFieldLabels.map(([k, label]) => {
                const x = ext.certificate?.[k];
                const isDate = k === "calibration_date" || k === "report_date";
                return (
                  <div key={k} className="grid gap-2 border-b pb-3 last:border-0 md:grid-cols-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-medium">{label}<FieldStatus status={x?.status} /></div>
                      <div className="mt-1 text-xs text-muted-foreground">AI อ่านได้: <span className="font-mono text-foreground">{x?.value ?? "—"}</span></div>
                      {x?.source_text && <div className="mt-0.5 line-clamp-2 text-[11px] italic text-muted-foreground">“{x.source_text}”</div>}
                    </div>
                    <div className="space-y-1">
                      <Input disabled={!canEdit} value={cert[k] ?? ""} onChange={(e) => { setCert((p) => ({ ...p, [k]: e.target.value })); setDirty(true); }} />
                      {isDate && <Input type="date" disabled={!canEdit} value={k === "calibration_date" ? calDate : repDate}
                        onChange={(e) => { (k === "calibration_date" ? setCalDate : setRepDate)(e.target.value); setDirty(true); }} />}
                    </div>
                  </div>
                );
              })}
              {ext.document_notes && <div className="text-xs text-muted-foreground">หมายเหตุจาก AI: {ext.document_notes}</div>}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="meas">
            <Card className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>#</TableHead><TableHead>Parameter</TableHead><TableHead>Nominal</TableHead><TableHead>Reference</TableHead><TableHead>Measured</TableHead>
                  <TableHead>Indication</TableHead><TableHead>Error (cert)</TableHead><TableHead>Correction</TableHead><TableHead>U</TableHead><TableHead>k</TableHead>
                  <TableHead>Unit</TableHead><TableHead>Tolerance</TableHead><TableHead>Result (cert)</TableHead><TableHead>แหล่งข้อมูล</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {meas.length === 0 && <TableRow><TableCell colSpan={14} className="py-8 text-center text-muted-foreground">ไม่พบ Measurement Point</TableCell></TableRow>}
                  {meas.map((m, i) => (
                    <TableRow key={m.id ?? `n${i}`}>
                      <TableCell className="font-mono text-xs">{m.point_index + 1}</TableCell>
                      {(["parameter", ...numKeys, "unit", "tolerance", "reported_result"] as const).map((k) => (
                        <TableCell key={k} className="p-1"><Input className="h-8 min-w-[84px] font-mono text-xs" disabled={!canEdit}
                          defaultValue={m[k] == null ? "" : String(m[k])} onBlur={(e) => setM(i, k, e.target.value)} /></TableCell>
                      ))}
                      <TableCell className="text-xs text-muted-foreground">{data.measurements.find((x) => x.id === m.id)?.source ?? "manual"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {canEdit && <div className="p-3"><Button size="sm" variant="outline" onClick={() => { setDirty(true); setMeas((p) => [...p, { id: null, point_index: p.length ? Math.max(...p.map((x) => x.point_index)) + 1 : 0, parameter: null, nominal_value: null, reference_value: null, measured_value: null, indication_value: null, error: null, correction: null, uncertainty: null, coverage_factor: null, unit: null, tolerance: null, reported_result: null }]); }}><Plus className="mr-1 h-3 w-3" />เพิ่มจุดวัด</Button></div>}
              <p className="px-3 pb-3 text-xs text-muted-foreground">ค่าตัวเลขแก้ไขในช่องแล้วคลิกออกจากช่อง ค่าที่ไม่ใช่ตัวเลขจะไม่ถูกบันทึก ค่าต้นฉบับจาก AI ถูกเก็บแยกไว้เสมอ</p>
            </Card>
          </TabsContent>

          <TabsContent value="calc" className="space-y-4">
            {!calc ? <Card className="p-8 text-center text-sm text-muted-foreground">ยังไม่ได้คำนวณ (NOT EVALUATED)</Card> : <>
              <Card><CardContent className="grid gap-3 p-4 text-sm sm:grid-cols-2">
                <div><div className="text-xs text-muted-foreground">Overall Result</div><ResultBadge result={r.result} /></div>
                <div><div className="text-xs text-muted-foreground">Calculation Engine Version</div><div className="font-mono">{calc.engine_version}</div></div>
                <div><div className="text-xs text-muted-foreground">Calibration Profile</div><div className={cn("font-mono", calc.profile_status === "not_configured" && "text-indeterminate")}>{calc.profile_status === "not_configured" ? "NOT CONFIGURED" : `${calc.profile_name} · v${calc.profile_version}`}</div></div>
                <div><div className="text-xs text-muted-foreground">Decision Rule</div><div>{r.decision_rule_snapshot ?? "ยังไม่ได้กำหนด"}</div></div>
                <div className="sm:col-span-2 rounded-md bg-muted p-3"><div className="text-xs text-muted-foreground">เหตุผลประกอบผลประเมิน (จาก Decision Engine ไม่ใช่ AI)</div>{calc.reason}</div>
              </CardContent></Card>
              <Card className="overflow-x-auto"><Table>
                <TableHeader><TableRow><TableHead>จุดวัด</TableHead><TableHead>สูตร</TableHead><TableHead>Error ที่ระบบคำนวณ</TableHead><TableHead>Error ตาม Cert</TableHead><TableHead>Error ที่ใช้ประเมิน</TableHead><TableHead>U</TableHead><TableHead>Acceptance Criteria</TableHead><TableHead>ผลจุดนี้</TableHead><TableHead>หมายเหตุ</TableHead></TableRow></TableHeader>
                <TableBody>{calc.points.map((p) => {
                  const m = data.measurements.find((x) => x.point_index === p.point_index);
                  return (<TableRow key={p.point_index}>
                    <TableCell className="font-mono text-xs">{p.point_index + 1}{m?.parameter ? ` · ${m.parameter}` : ""}{m?.nominal_value != null ? ` @ ${m.nominal_value}` : ""}</TableCell>
                    <TableCell className="font-mono text-xs">{p.formula}</TableCell>
                    <TableCell className="font-mono">{p.calculated_error ?? "—"}</TableCell>
                    <TableCell className="font-mono">{m?.error ?? "—"}</TableCell>
                    <TableCell className="font-mono">{p.error_used ?? "—"}<div className="text-[10px] text-muted-foreground">{p.error_source === "calculated" ? "ระบบคำนวณ" : p.error_source === "certificate" ? "จาก Certificate" : ""}</div></TableCell>
                    <TableCell className="font-mono">{p.uncertainty ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{p.criterion ? `${p.criterion.lower} ถึง ${p.criterion.upper} ${p.criterion.unit ?? ""}` : "—"}{p.criterion?.source && <div className="font-sans text-[10px] text-muted-foreground">{p.criterion.source}</div>}</TableCell>
                    <TableCell><ResultBadge result={p.point_result ?? "not_evaluated"} /></TableCell>
                    <TableCell className="text-xs">{p.note ?? "—"}</TableCell>
                  </TableRow>);
                })}</TableBody>
              </Table></Card>
            </>}
          </TabsContent>

          <TabsContent value="hist">
            <Card><Table>
              <TableHeader><TableRow><TableHead>เวลา</TableHead><TableHead>การดำเนินการ</TableHead><TableHead>ความเห็น / เหตุผล</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.reviews.length === 0 && <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">ยังไม่มีประวัติ</TableCell></TableRow>}
                {data.reviews.map((v) => (<TableRow key={v.id}>
                  <TableCell className="text-sm">{new Date(v.created_at).toLocaleString("th-TH")}</TableCell>
                  <TableCell>{reviewActionLabel[v.action] ?? v.action}</TableCell>
                  <TableCell className="text-sm">{v.comment ?? "—"}</TableCell>
                </TableRow>))}
              </TableBody>
            </Table></Card>
            <p className="mt-2 text-xs text-muted-foreground">ข้อมูลต้นฉบับจาก AI, ข้อมูลที่แก้ไข, ข้อมูลที่ระบบคำนวณ และข้อมูลฉบับยืนยัน ถูกจัดเก็บแยกกัน · AI: {r.ai_model ?? "—"} / {r.ai_prompt_version ?? "—"} · อัปโหลด {formatThaiDate(r.created_at)}</p>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!dlg} onOpenChange={(o) => { if (!o) { setDlg(null); setComment(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dlg === "confirm" ? "ยืนยันผลและบันทึกเป็น Final Record" : dlg === "return" ? "ส่งกลับแก้ไข" : dlg === "reject" ? "ปฏิเสธรายการ" : "สร้าง Revision ใหม่"}</DialogTitle>
            <DialogDescription>
              {dlg === "confirm" ? `ผลประเมิน: ${r.result.toUpperCase().replace("_", " ")} — หลังยืนยันจะแก้ไขทับไม่ได้ ต้องสร้าง Revision เท่านั้น`
                : dlg === "revision" ? "ระบบจะคัดลอกข้อมูลฉบับยืนยันเป็นฉบับใหม่ให้ตรวจสอบ เมื่อยืนยันฉบับใหม่ ฉบับเดิมจะเป็น Superseded"
                : "กรุณาระบุเหตุผล ระบบจะบันทึกในประวัติ"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5"><Label>{dlg === "confirm" ? "ความเห็น (ถ้ามี)" : "เหตุผล *"}</Label><Textarea value={comment} onChange={(e) => setComment(e.target.value)} /></div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDlg(null); setComment(""); }}>ยกเลิก</Button>
            <Button disabled={busy || (dlg !== "confirm" && !comment.trim())} onClick={act}>{busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}ยืนยัน</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FieldStatus({ status }: { status: string | undefined }) {
  if (!status) return null;
  const map: Record<string, [string, string]> = {
    found: ["อ่านได้", "bg-pass/15 text-pass"], unclear: ["ไม่ชัดเจน", "bg-indeterminate/25 text-foreground"], missing: ["ไม่พบ", "bg-muted text-muted-foreground"],
  };
  const [l, c] = map[status] ?? [status, ""];
  return <span className={cn("rounded px-1.5 py-0.5 text-[10px]", c)}>{l}</span>;
}
