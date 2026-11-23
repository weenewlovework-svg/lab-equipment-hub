import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const auditQuery = queryOptions({
  queryKey: ["audit_logs"],
  queryFn: async () => {
    const [a, p] = await Promise.all([
      supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("profiles").select("id, full_name, email"),
    ]);
    if (a.error) throw a.error;
    return { logs: a.data, users: p.data ?? [] };
  },
});

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({
    meta: [
      { title: "Audit Trail — LabCal" },
      { name: "description", content: "ประวัติการดำเนินการทั้งหมดในระบบ" },
      { property: "og:title", content: "Audit Trail — LabCal" },
      { property: "og:description", content: "ประวัติการดำเนินการทั้งหมดในระบบ" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(auditQuery),
  component: Audit,
});

const tableLabel: Record<string, string> = {
  equipment: "เครื่องมือ", calibration_records: "บันทึกสอบเทียบ", calibration_measurements: "จุดวัด", calibration_attachments: "ไฟล์ Certificate",
  calibration_interpretations: "AI Extraction", calibration_reviews: "การตรวจสอบ", calibration_revisions: "Revision",
  equipment_categories: "หมวดหมู่", equipment_types: "ประเภท", user_roles: "บทบาทผู้ใช้", maintenance_records: "ซ่อมบำรุง",
};
const actionLabel: Record<string, string> = { insert: "สร้าง", update: "แก้ไข", delete: "ลบ", deactivate: "ปิดใช้งาน", role_change: "เปลี่ยนบทบาท" };

function changedKeys(prev: unknown, next: unknown): string {
  if (!prev || !next || typeof prev !== "object" || typeof next !== "object") return "";
  const skip = new Set(["updated_at", "updated_by"]);
  return Object.keys(next).filter((k) => !skip.has(k) && JSON.stringify((prev as any)[k]) !== JSON.stringify((next as any)[k])).join(", ");
}

function Audit() {
  const { data } = useSuspenseQuery(auditQuery);
  const [t, setT] = useState("all");
  const name = (id: string | null) => data.users.find((u) => u.id === id)?.full_name ?? (id ? "ผู้ใช้" : "ระบบ");
  const rows = data.logs.filter((l) => t === "all" || l.table_name === t);
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Audit Trail</h1><p className="text-sm text-muted-foreground">ประวัติการดำเนินการ 500 รายการล่าสุด · แก้ไขหรือลบไม่ได้</p></div>
      <Card className="p-4">
        <Select value={t} onValueChange={setT}><SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">ทุกประเภทข้อมูล</SelectItem>{Object.entries(tableLabel).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select>
      </Card>
      <Card className="overflow-x-auto"><Table>
        <TableHeader><TableRow><TableHead>เวลา</TableHead><TableHead>ผู้ใช้</TableHead><TableHead>การดำเนินการ</TableHead><TableHead>ข้อมูล</TableHead><TableHead>ฟิลด์ที่เปลี่ยน / เหตุผล</TableHead></TableRow></TableHeader>
        <TableBody>
          {rows.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">ยังไม่มีข้อมูล</TableCell></TableRow>}
          {rows.map((l) => (<TableRow key={l.id}>
            <TableCell className="whitespace-nowrap text-sm">{new Date(l.created_at).toLocaleString("th-TH")}</TableCell>
            <TableCell className="text-sm">{name(l.user_id)}</TableCell>
            <TableCell>{actionLabel[l.action] ?? l.action}</TableCell>
            <TableCell className="text-sm">{tableLabel[l.table_name ?? ""] ?? l.table_name}<div className="font-mono text-[10px] text-muted-foreground">{l.record_id?.slice(0, 8)}</div></TableCell>
            <TableCell className="max-w-md truncate text-xs text-muted-foreground">{l.reason ?? changedKeys(l.previous_value, l.new_value) ?? ""}</TableCell>
          </TableRow>))}
        </TableBody>
      </Table></Card>
    </div>
  );
}
