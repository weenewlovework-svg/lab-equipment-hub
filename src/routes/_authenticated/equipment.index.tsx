import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AdminActions } from "@/components/app/admin-actions";
import type { Equipment } from "@/lib/equipment-queries";
import { Plus, Download, Search } from "lucide-react";
import * as XLSX from "xlsx";
import { categoriesQuery, equipmentListQuery } from "@/lib/equipment-queries";
import { useMe } from "@/hooks/use-auth";
import { dueState, equipmentStatusLabel, formatThaiDate } from "@/lib/format";
import { EquipmentFormDialog } from "@/components/app/equipment-form";
import { DueBadge, EquipmentStatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/equipment/")({
  head: () => ({
    meta: [
      { title: "ทะเบียนเครื่องมือ — LabCal" },
      { name: "description", content: "ทะเบียนเครื่องมือห้องปฏิบัติการ ค้นหา กรอง และส่งออก Excel" },
      { property: "og:title", content: "ทะเบียนเครื่องมือ — LabCal" },
      { property: "og:description", content: "ทะเบียนเครื่องมือห้องปฏิบัติการ" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(equipmentListQuery), context.queryClient.ensureQueryData(categoriesQuery)]),
  component: EquipmentList,
});

function EquipmentList() {
  const { data: list } = useSuspenseQuery(equipmentListQuery);
  const { data: cats } = useSuspenseQuery(categoriesQuery);
  const { data: me } = useMe();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [open, setOpen] = useState(false);

  const catName = useMemo(() => new Map(cats.categories.map((c) => [c.id, c.name_th])), [cats]);
  const typeName = useMemo(() => new Map(cats.types.map((t) => [t.id, t.name_en])), [cats]);

  const rows = list.filter((e) => {
    if (cat !== "all" && e.category_id !== cat) return false;
    if (status !== "all" && e.status !== status) return false;
    if (!q) return true;
    const s = q.toLowerCase();
    return [e.equipment_code, e.name, e.brand, e.model, e.serial_number, e.asset_number, e.location, e.department]
      .some((v) => v?.toLowerCase().includes(s));
  });

  function exportExcel() {
    const data = rows.map((e) => ({
      "Equipment ID": e.equipment_code, "Equipment Name": e.name,
      Category: e.category_id ? catName.get(e.category_id) : "", "Equipment Type": e.type_id ? typeName.get(e.type_id) : "",
      Brand: e.brand, Model: e.model, "Serial Number": e.serial_number, "Asset Number": e.asset_number,
      "Measurement Range": e.measurement_range, Resolution: e.resolution, Unit: e.unit,
      Location: e.location, Department: e.department, "Responsible Person": e.responsible_person,
      "Date of Purchase": e.purchase_date, "Date of Installation": e.installation_date,
      "Calibration Interval (months)": e.calibration_interval_months,
      "Last Calibration Date": e.last_calibration_date, "Next Calibration Due": e.next_calibration_due,
      Status: equipmentStatusLabel[e.status], Remarks: e.remarks,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Equipment");
    XLSX.writeFile(wb, `equipment-registry-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">ทะเบียนเครื่องมือ</h1>
          <p className="text-sm text-muted-foreground">Equipment Registry · {list.length} รายการ</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportExcel} disabled={!rows.length}><Download className="mr-1 h-4 w-4" />Export Excel</Button>
          {me?.isAdmin && <Button onClick={() => setOpen(true)}><Plus className="mr-1 h-4 w-4" />เพิ่มเครื่องมือ</Button>}
        </div>
      </div>
      <Card className="flex flex-wrap gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="ค้นหารหัส ชื่อ ยี่ห้อ รุ่น S/N สถานที่..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={cat} onValueChange={setCat}>
          <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกหมวดหมู่</SelectItem>
            {cats.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name_th}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">ทุกสถานะ</SelectItem>
            {Object.entries(equipmentStatusLabel).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
      </Card>
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>รหัส</TableHead><TableHead>ชื่อเครื่องมือ</TableHead><TableHead>หมวดหมู่ / ประเภท</TableHead>
              <TableHead>ยี่ห้อ / รุ่น</TableHead><TableHead>สถานที่</TableHead><TableHead>ครบกำหนดสอบเทียบ</TableHead><TableHead>สถานะ</TableHead>{me?.isAdmin && <TableHead>จัดการ</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                {list.length === 0 ? "ยังไม่มีข้อมูลเครื่องมือในทะเบียน" : "ไม่พบรายการที่ตรงกับเงื่อนไข"}
              </TableCell></TableRow>
            )}
            {rows.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="font-mono text-xs"><Link to="/equipment/$id" params={{ id: e.id }} className="text-primary underline-offset-2 hover:underline">{e.equipment_code}</Link></TableCell>
                <TableCell className="font-medium"><Link to="/equipment/$id" params={{ id: e.id }} className="hover:underline">{e.name}</Link></TableCell>
                <TableCell className="text-sm">{e.category_id ? catName.get(e.category_id) : "—"}<div className="text-xs text-muted-foreground">{e.type_id ? typeName.get(e.type_id) : ""}</div></TableCell>
                <TableCell className="text-sm">{[e.brand, e.model].filter(Boolean).join(" / ") || "—"}</TableCell>
                <TableCell className="text-sm">{e.location || "—"}</TableCell>
                <TableCell className="text-sm"><div>{formatThaiDate(e.next_calibration_due)}</div><DueBadge state={dueState(e.next_calibration_due)} /></TableCell>
                <TableCell><EquipmentStatusBadge status={e.status} /></TableCell>
                {me?.isAdmin && <TableCell><AdminActions entity="equipment" id={e.id} name={e.equipment_code} onEdit={() => setEditing(e)} /></TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {editing && <EquipmentFormDialog key={editing.id} equipment={editing} open onOpenChange={(o) => !o && setEditing(null)} />}
      {open && <EquipmentFormDialog open={open} onOpenChange={setOpen} />}
    </div>
  );
}

