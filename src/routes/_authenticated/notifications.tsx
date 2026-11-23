import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AlertTriangle, Bell } from "lucide-react";
import { equipmentListQuery } from "@/lib/equipment-queries";
import { alertKindLabel, alertRecordsQuery, buildAlerts, settingsQuery } from "@/lib/alerts";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "การแจ้งเตือน — LabCal" },
      { name: "description", content: "แจ้งเตือนกำหนดสอบเทียบ ผล FAIL/INDETERMINATE และรายการรอตรวจสอบ" },
      { property: "og:title", content: "การแจ้งเตือน — LabCal" },
      { property: "og:description", content: "Notifications" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(equipmentListQuery), context.queryClient.ensureQueryData(alertRecordsQuery), context.queryClient.ensureQueryData(settingsQuery)]),
  component: Notifications,
});

function Notifications() {
  const { data: eq } = useSuspenseQuery(equipmentListQuery);
  const { data: recs } = useSuspenseQuery(alertRecordsQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const alerts = buildAlerts(eq, recs, settings.warnDays);
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">การแจ้งเตือน</h1><p className="text-sm text-muted-foreground">Notifications · คำนวณจากข้อมูลปัจจุบัน · แจ้งล่วงหน้า {settings.warnDays} วัน</p></div>
      {alerts.length === 0 && <Card className="flex flex-col items-center gap-2 p-10 text-muted-foreground"><Bell className="h-6 w-6" />ไม่มีการแจ้งเตือน</Card>}
      <div className="space-y-2">
        {alerts.map((a) => (
          <Card key={a.key} className={cn("flex items-center gap-3 border-l-4 p-4", a.severity === 2 ? "border-l-fail" : "border-l-indeterminate")}>
            <AlertTriangle className={cn("h-4 w-4 shrink-0", a.severity === 2 ? "text-fail" : "text-indeterminate")} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold">{alertKindLabel[a.kind]}</div>
              <div className="truncate text-sm">{a.title}</div><div className="text-xs text-muted-foreground">{a.detail}</div>
            </div>
            {a.recordId ? <Link to="/calibrations/$id" params={{ id: a.recordId }} className="text-sm text-primary hover:underline">เปิดรายการ</Link>
              : a.equipmentId && <Link to="/equipment/$id" params={{ id: a.equipmentId }} className="text-sm text-primary hover:underline">ดูเครื่องมือ</Link>}
          </Card>
        ))}
      </div>
    </div>
  );
}
