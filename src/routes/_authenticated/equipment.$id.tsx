import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Power } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { categoriesQuery, equipmentDetailQuery } from "@/lib/equipment-queries";
import { useMe } from "@/hooks/use-auth";
import { dueState, formatThaiDate } from "@/lib/format";
import { EquipmentFormDialog } from "@/components/app/equipment-form";
import { DueBadge, EquipmentStatusBadge, ResultBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/equipment/$id")({
  head: () => ({
    meta: [
      { title: "รายละเอียดเครื่องมือ — LabCal" },
      { name: "description", content: "ข้อมูล ประวัติสอบเทียบ และประวัติซ่อมบำรุงของเครื่องมือ" },
      { property: "og:title", content: "รายละเอียดเครื่องมือ — LabCal" },
      { property: "og:description", content: "ข้อมูลและประวัติของเครื่องมือ" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => Promise.all([
    context.queryClient.ensureQueryData(equipmentDetailQuery(params.id)),
    context.queryClient.ensureQueryData(categoriesQuery),
  ]),
  component: Detail,
});

const actionLabel: Record<string, string> = { insert: "สร้าง", update: "แก้ไข", delete: "ลบ" };

function Detail() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(equipmentDetailQuery(id));
  const { data: cats } = useSuspenseQuery(categoriesQuery);
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [edit, setEdit] = useState(false);
  const [deact, setDeact] = useState(false);
  const [reason, setReason] = useState("");
  const e = data.equipment;

  const userIds = [...new Set(data.audit.map((a) => a.user_id).filter(Boolean))] as string[];
  const { data: users } = useQuery({
    queryKey: ["profiles-names", userIds],
    queryFn: async () => (await supabase.from("profiles").select("id, full_name, email").in("id", userIds)).data ?? [],
    enabled: userIds.length > 0,
  });
  const userName = (uid: string | null) => users?.find((u) => u.id === uid)?.full_name ?? "—";

  const deactivate = useMutation({
    mutationFn: async () => {
      if (!e || !me?.organizationId) return;
      const { error } = await supabase.from("equipment").update({ status: "inactive" }).eq("id", e.id);
      if (error) throw error;
      await supabase.from("audit_logs").insert({ organization_id: me.organizationId, user_id: me.id, action: "deactivate", table_name: "equipment", record_id: e.id, reason });
    },
    onSuccess: () => { toast.success("ปิดใช้งานเครื่องมือแล้ว"); qc.invalidateQueries({ queryKey: ["equipment"] }); setDeact(false); setReason(""); },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!e) return <div className="py-20 text-center text-muted-foreground">ไม่พบเครื่องมือนี้ <Link to="/equipment" className="text-primary underline">กลับไปทะเบียน</Link></div>;

  const cat = cats.categories.find((c) => c.id === e.category_id);
  const type = cats.types.find((t) => t.id === e.type_id);
  const info: [string, string | number | null][] = [
    ["หมวดหมู่ (Category)", cat ? `${cat.name_th} · ${cat.name_en}` : null], ["ประเภท (Type)", type?.name_en ?? null],
    ["ยี่ห้อ (Brand)", e.brand], ["รุ่น (Model)", e.model], ["Serial Number", e.serial_number], ["เลขครุภัณฑ์", e.asset_number],
    ["ช่วงการวัด", e.measurement_range], ["ความละเอียด", e.resolution], ["หน่วย", e.unit],
    ["สถานที่ตั้ง", e.location], ["หน่วยงาน", e.department], ["ผู้รับผิดชอบ", e.responsible_person],
    ["วันที่จัดซื้อ", formatThaiDate(e.purchase_date)], ["วันที่ติดตั้ง", formatThaiDate(e.installation_date)],
    ["รอบสอบเทียบ", e.calibration_interval_months ? `${e.calibration_interval_months} เดือน` : null],
    ["สอบเทียบล่าสุด", formatThaiDate(e.last_calibration_date)], ["ครบกำหนดถัดไป", formatThaiDate(e.next_calibration_due)],
  ];

  return (
    <div className="space-y-6">
      <Link to="/equipment" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="mr-1 h-4 w-4" />ทะเบียนเครื่องมือ</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="font-mono text-sm text-secondary">{e.equipment_code}</div>
          <h1 className="text-2xl font-bold">{e.name}</h1>
          <div className="mt-2 flex gap-2"><EquipmentStatusBadge status={e.status} /><DueBadge state={dueState(e.next_calibration_due)} /></div>
        </div>
        {me?.isAdmin && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="mr-1 h-4 w-4" />แก้ไข</Button>
            {e.status !== "inactive" && <Button variant="outline" onClick={() => setDeact(true)}><Power className="mr-1 h-4 w-4" />ปิดใช้งาน</Button>}
          </div>
        )}
      </div>
      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">ข้อมูลเครื่องมือ</TabsTrigger>
          <TabsTrigger value="cal">ประวัติสอบเทียบ ({data.calibrations.length})</TabsTrigger>
          <TabsTrigger value="mt">ประวัติซ่อมบำรุง ({data.maintenance.length})</TabsTrigger>
          <TabsTrigger value="audit">Audit Trail</TabsTrigger>
        </TabsList>
        <TabsContent value="info">
          <Card><CardContent className="grid gap-x-8 gap-y-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
            {info.map(([k, v]) => (<div key={k}><div className="text-xs text-muted-foreground">{k}</div><div className="text-sm">{v || "—"}</div></div>))}
            <div className="sm:col-span-2 lg:col-span-3"><div className="text-xs text-muted-foreground">หมายเหตุ</div><div className="whitespace-pre-wrap text-sm">{e.remarks || "—"}</div></div>
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="cal">
          <Card><Table>
            <TableHeader><TableRow><TableHead>วันที่สอบเทียบ</TableHead><TableHead>เลขที่ Certificate</TableHead><TableHead>ผู้ให้บริการ</TableHead><TableHead>ผล</TableHead><TableHead>ครบกำหนดถัดไป</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.calibrations.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">ยังไม่มีประวัติการสอบเทียบ</TableCell></TableRow>}
              {data.calibrations.map((c) => (
                <TableRow key={c.id}><TableCell>{formatThaiDate(c.calibration_date)}</TableCell><TableCell className="font-mono text-xs">{c.certificate_number ?? "—"}</TableCell>
                  <TableCell>{c.calibration_provider ?? "—"}</TableCell><TableCell><ResultBadge result={c.result} /></TableCell><TableCell>{formatThaiDate(c.next_due_date)}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table></Card>
        </TabsContent>
        <TabsContent value="mt">
          <Card><Table>
            <TableHeader><TableRow><TableHead>วันที่</TableHead><TableHead>ประเภท</TableHead><TableHead>ผู้ให้บริการ</TableHead><TableHead>รายละเอียด</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.maintenance.length === 0 && <TableRow><TableCell colSpan={4} className="py-10 text-center text-muted-foreground">ยังไม่มีประวัติการซ่อมบำรุง</TableCell></TableRow>}
              {data.maintenance.map((m) => (
                <TableRow key={m.id}><TableCell>{formatThaiDate(m.maintenance_date)}</TableCell><TableCell className="uppercase">{m.maintenance_type}</TableCell><TableCell>{m.provider ?? "—"}</TableCell><TableCell>{m.description ?? "—"}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table></Card>
        </TabsContent>
        <TabsContent value="audit">
          <Card><CardHeader><CardTitle className="text-base">ประวัติการดำเนินการ</CardTitle></CardHeader><Table>
            <TableHeader><TableRow><TableHead>เวลา</TableHead><TableHead>การดำเนินการ</TableHead><TableHead>ผู้ใช้</TableHead><TableHead>เหตุผล</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.audit.map((a) => (
                <TableRow key={a.id}><TableCell className="text-sm">{new Date(a.created_at).toLocaleString("th-TH")}</TableCell>
                  <TableCell>{actionLabel[a.action] ?? a.action}</TableCell><TableCell>{userName(a.user_id)}</TableCell><TableCell>{a.reason ?? "—"}</TableCell></TableRow>
              ))}
            </TableBody>
          </Table></Card>
        </TabsContent>
      </Tabs>
      {edit && <EquipmentFormDialog open={edit} onOpenChange={setEdit} equipment={e} />}
      <AlertDialog open={deact} onOpenChange={setDeact}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ปิดใช้งานเครื่องมือ {e.equipment_code}?</AlertDialogTitle>
            <AlertDialogDescription>ข้อมูลและประวัติยังคงอยู่ครบ สามารถเปลี่ยนสถานะกลับได้ภายหลัง</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5"><Label>เหตุผล *</Label><Textarea value={reason} onChange={(ev) => setReason(ev.target.value)} /></div>
          <AlertDialogFooter>
            <AlertDialogCancel>ยกเลิก</AlertDialogCancel>
            <AlertDialogAction disabled={!reason.trim() || deactivate.isPending} onClick={(ev) => { ev.preventDefault(); deactivate.mutate(); }}>ยืนยันปิดใช้งาน</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
