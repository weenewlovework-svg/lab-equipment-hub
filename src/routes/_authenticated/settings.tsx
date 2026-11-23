import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { settingsQuery } from "@/lib/alerts";
import { ENGINE_VERSION } from "@/lib/calibration-engine";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "ตั้งค่าระบบ — LabCal" },
      { name: "description", content: "ตั้งค่าช่วงเวลาแจ้งเตือนและข้อมูลระบบ" },
      { property: "og:title", content: "ตั้งค่าระบบ — LabCal" },
      { property: "og:description", content: "System Settings" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: Settings,
});

function Settings() {
  const { data } = useSuspenseQuery(settingsQuery);
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [days, setDays] = useState(String(data.warnDays));
  async function save() {
    const n = Number(days);
    if (!Number.isInteger(n) || n < 0 || n > 365) return void toast.error("กรุณาระบุจำนวนวัน 0–365");
    const { error } = await supabase.from("system_settings").upsert({ organization_id: me!.organizationId!, key: "calibration_warning_days", value: n }, { onConflict: "organization_id,key" });
    if (error) return void toast.error(error.message);
    toast.success("บันทึกแล้ว"); qc.invalidateQueries({ queryKey: ["system_settings"] });
  }
  return (
    <div className="max-w-2xl space-y-6">
      <div><h1 className="text-2xl font-bold">ตั้งค่าระบบ</h1><p className="text-sm text-muted-foreground">System Settings</p></div>
      <Card><CardHeader><CardTitle className="text-base">การแจ้งเตือนกำหนดสอบเทียบ</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5"><Label>แจ้งเตือนล่วงหน้า (วัน)</Label>
            <Input type="number" min={0} max={365} value={days} onChange={(e) => setDays(e.target.value)} disabled={!me?.isAdmin} className="w-40" /></div>
          {me?.isAdmin && <Button onClick={save}>บันทึก</Button>}
        </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">ข้อมูลระบบ</CardTitle></CardHeader>
        <CardContent className="text-sm">Calculation Engine Version: <span className="font-mono">{ENGINE_VERSION}</span></CardContent></Card>
    </div>
  );
}
