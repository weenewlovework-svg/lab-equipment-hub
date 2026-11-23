import { AdminActions } from "@/components/app/admin-actions";
import { managementMode } from "@/lib/admin-management";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { formatThaiDate } from "@/lib/format";
import { workflowLabel } from "@/lib/workflow";
import { ResultBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const calibrationListQuery = queryOptions({
  queryKey: ["calibration_records", "list"],
  queryFn: async () => {
    const { data, error } = await supabase.from("calibration_records")
      .select("id, certificate_number, calibration_date, calibration_provider, workflow_status, result, next_due_date, revision_number, confirmed_at, confirmed_by, created_at, equipment(equipment_code, name)")
      .is("deleted_at", null).order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/_authenticated/calibrations/")({
  head: () => ({
    meta: [
      { title: "การสอบเทียบ — LabCal" },
      { name: "description", content: "จัดการและติดตามบันทึกการสอบเทียบเครื่องมือ" },
      { property: "og:title", content: "การสอบเทียบ — LabCal" },
      { property: "og:description", content: "บันทึกและประวัติการสอบเทียบ" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(calibrationListQuery),
  component: CalList,
});

function CalList() {
  const { data } = useSuspenseQuery(calibrationListQuery);
  const { data: me } = useMe();
  const [status, setStatus] = useState("all");
  const rows = data.filter((r) => status === "all" || r.workflow_status === status);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold">การสอบเทียบ</h1><p className="text-sm text-muted-foreground">Calibration Management & History · {data.length} รายการ</p></div>
        {me?.isAdmin && <Button asChild><Link to="/calibrations/new"><Upload className="mr-1 h-4 w-4" />อัปโหลด Certificate</Link></Button>}
      </div>
      <Card className="p-4">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">ทุกสถานะงาน</SelectItem>{Object.entries(workflowLabel).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
        </Select>
      </Card>
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            <TableHead>เครื่องมือ</TableHead><TableHead>เลขที่ Certificate</TableHead><TableHead>วันที่สอบเทียบ</TableHead><TableHead>ผู้ให้บริการ</TableHead>
            <TableHead>สถานะงาน</TableHead><TableHead>ผลประเมิน</TableHead><TableHead>ครบกำหนดถัดไป</TableHead><TableHead>ยืนยันเมื่อ</TableHead>{me?.isAdmin && <TableHead>จัดการ</TableHead>}
          </TableRow></TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={8} className="py-12 text-center text-muted-foreground">ยังไม่มีบันทึกการสอบเทียบ</TableCell></TableRow>}
            {rows.map((r) => {
              const eq = r.equipment as { equipment_code: string; name: string } | null;
              return (
                <TableRow key={r.id}>
                  <TableCell><Link to="/calibrations/$id" params={{ id: r.id }} className="hover:underline">{eq ? <><span className="font-mono text-xs text-secondary">{eq.equipment_code}</span> {eq.name}</> : <span className="text-muted-foreground">ยังไม่ระบุเครื่องมือ</span>}</Link></TableCell>
                  <TableCell className="font-mono text-xs"><Link to="/calibrations/$id" params={{ id: r.id }} className="text-primary hover:underline">{r.certificate_number ?? "—"}</Link>{r.revision_number > 1 && <span className="ml-1 text-muted-foreground">rev.{r.revision_number}</span>}</TableCell>
                  <TableCell>{formatThaiDate(r.calibration_date)}</TableCell>
                  <TableCell className="text-sm">{r.calibration_provider ?? "—"}</TableCell>
                  <TableCell className="text-xs">{workflowLabel[r.workflow_status]}</TableCell>
                  <TableCell><ResultBadge result={r.result} /></TableCell>
                  <TableCell>{formatThaiDate(r.next_due_date)}</TableCell>
                  <TableCell className="text-sm">{formatThaiDate(r.confirmed_at)}</TableCell>
                   {me?.isAdmin && <TableCell><AdminActions entity="calibration" id={r.id} name={r.certificate_number ?? "รายการสอบเทียบ"} revision={managementMode("calibration", r.workflow_status) === "revision" && r.workflow_status === "confirmed"} archive={!["confirmed", "superseded", "processing"].includes(r.workflow_status)} onEdit={() => { window.location.href = `/calibrations/${r.id}`; }} /></TableCell>}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
