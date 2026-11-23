import { AdminActions, type EditField } from "@/components/app/admin-actions";
import { useMe } from "@/hooks/use-auth";
import { equipmentStatusLabel } from "@/lib/format";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { categoriesQuery, equipmentListQuery } from "@/lib/equipment-queries";
import { settingsQuery } from "@/lib/alerts";
import { daysUntil, dueState, formatThaiDate } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/schedule")({
  head: () => ({
    meta: [
      { title: "กำหนดการสอบเทียบ — LabCal" },
      { name: "description", content: "ติดตามกำหนดสอบเทียบ ใกล้ครบกำหนด และเกินกำหนด" },
      { property: "og:title", content: "กำหนดการสอบเทียบ — LabCal" },
      { property: "og:description", content: "Calibration Schedule" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(equipmentListQuery), context.queryClient.ensureQueryData(categoriesQuery), context.queryClient.ensureQueryData(settingsQuery)]),
  component: Schedule,
});

const scheduleFields: EditField[] = [
  { key: "calibration_interval_months", label: "รอบสอบเทียบ (เดือน)", type: "number" },
  { key: "schedule_due_override", label: "วันครบกำหนด (เว้นว่างเพื่อคำนวณอัตโนมัติ)", type: "date" },
  { key: "status", label: "สถานะเครื่องมือ", options: equipmentStatusLabel },
];
const stateLabel = { overdue: "เกินกำหนด", due_soon: "ใกล้ครบกำหนด", ok: "ปกติ", unscheduled: "ยังไม่มีกำหนด" } as const;
const stateCls = { overdue: "border-fail/40 bg-fail/10 text-fail", due_soon: "border-indeterminate/40 bg-indeterminate/10 text-indeterminate", ok: "border-pass/40 bg-pass/10 text-pass", unscheduled: "bg-muted text-muted-foreground" } as const;

function Schedule() {
  const { data: equipment } = useSuspenseQuery(equipmentListQuery);
  const { data: cats } = useSuspenseQuery(categoriesQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: me } = useMe();
  const [selectedId, setSelectedId] = useState("");
  const selected = equipment.find((e) => e.id === selectedId);
  const [filter, setFilter] = useState<string>("attention");
  const [cat, setCat] = useState("all");
  const rows = equipment
    .filter((e) => !e.schedule_deleted_at && e.status !== "retired" && e.status !== "inactive" && (cat === "all" || e.category_id === cat))
    .map((e) => ({ e, s: dueState(e.next_calibration_due, settings.warnDays), n: daysUntil(e.next_calibration_due) }))
    .filter((r) => filter === "all" || (filter === "attention" ? r.s === "overdue" || r.s === "due_soon" : r.s === filter))
    .sort((a, b) => (a.n ?? 1e9) - (b.n ?? 1e9));
  const count = (s: string) => equipment.filter((e) => !e.schedule_deleted_at && e.status !== "retired" && e.status !== "inactive" && dueState(e.next_calibration_due, settings.warnDays) === s).length;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">กำหนดการสอบเทียบ</h1><p className="text-sm text-muted-foreground">Calibration Schedule · แจ้งเตือนล่วงหน้า {settings.warnDays} วัน · วันครบกำหนดคำนวณจากวันสอบเทียบล่าสุด + Calibration Interval</p></div>
      {me?.isAdmin && <div className="flex flex-wrap items-center gap-3">
        <Select value={selectedId} onValueChange={setSelectedId}><SelectTrigger className="w-72"><SelectValue placeholder="เพิ่ม/คืนกำหนดการ · เลือกเครื่องมือ" /></SelectTrigger><SelectContent>{equipment.map((e) => <SelectItem key={e.id} value={e.id}>{e.equipment_code} · {e.name}</SelectItem>)}</SelectContent></Select>
        {selected && <AdminActions key={selected.id} entity="schedule" id={selected.id} name={selected.equipment_code} values={selected} fields={scheduleFields} archive={false} />}
      </div>}
      <div className="grid gap-3 sm:grid-cols-4">
        {(["overdue", "due_soon", "ok", "unscheduled"] as const).map((s) => (
          <Card key={s} className={cn("cursor-pointer p-4", filter === s && "ring-2 ring-secondary")} onClick={() => setFilter(s)}>
            <div className="text-xs text-muted-foreground">{stateLabel[s]}</div><div className="text-2xl font-bold">{count(s)}</div>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="attention">ต้องติดตาม</SelectItem><SelectItem value="all">ทั้งหมด</SelectItem>
            {(Object.keys(stateLabel) as (keyof typeof stateLabel)[]).map((s) => <SelectItem key={s} value={s}>{stateLabel[s]}</SelectItem>)}</SelectContent></Select>
        <Select value={cat} onValueChange={setCat}><SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">ทุกหมวดหมู่</SelectItem>{cats.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name_th}</SelectItem>)}</SelectContent></Select>
      </div>
      <Card className="overflow-x-auto"><Table>
        <TableHeader><TableRow><TableHead>รหัส</TableHead><TableHead>เครื่องมือ</TableHead><TableHead>หน่วยงาน</TableHead><TableHead>สอบเทียบล่าสุด</TableHead><TableHead>รอบ (เดือน)</TableHead><TableHead>ครบกำหนด</TableHead><TableHead>คงเหลือ</TableHead><TableHead>สถานะ</TableHead>{me?.isAdmin && <TableHead>จัดการ</TableHead>}</TableRow></TableHeader>
        <TableBody>
          {rows.length === 0 && <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">ไม่มีรายการ</TableCell></TableRow>}
          {rows.map(({ e, s, n }) => (
            <TableRow key={e.id}>
              <TableCell className="font-mono text-xs">{e.equipment_code}</TableCell>
              <TableCell><Link to="/equipment/$id" params={{ id: e.id }} className="text-primary hover:underline">{e.name}</Link></TableCell>
              <TableCell>{e.department ?? "—"}</TableCell>
              <TableCell>{formatThaiDate(e.last_calibration_date)}</TableCell>
              <TableCell className="font-mono">{e.calibration_interval_months ?? "—"}</TableCell>
              <TableCell>{formatThaiDate(e.next_calibration_due)}</TableCell>
              <TableCell className="font-mono">{n == null ? "—" : n < 0 ? `เกิน ${-n} วัน` : `${n} วัน`}</TableCell>
              <TableCell><span className={cn("rounded border px-2 py-0.5 text-xs", stateCls[s])}>{stateLabel[s]}</span></TableCell>
              {me?.isAdmin && <TableCell><AdminActions entity="schedule" id={e.id} name={e.equipment_code} values={e} fields={scheduleFields} /></TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table></Card>
    </div>
  );
}
