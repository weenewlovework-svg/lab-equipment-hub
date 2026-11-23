import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { categoriesQuery, equipmentListQuery } from "@/lib/equipment-queries";
import { dueState } from "@/lib/format";
import { settingsQuery } from "@/lib/alerts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const recordsQuery = queryOptions({
  queryKey: ["calibration_records", "dashboard"],
  queryFn: async () => {
    const { data, error } = await supabase.from("calibration_records")
      .select("id, equipment_id, calibration_date, result, workflow_status").is("deleted_at", null);
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "แดชบอร์ด — LabCal" },
      { name: "description", content: "ภาพรวมเครื่องมือและสถานะการสอบเทียบจากข้อมูลจริง" },
      { property: "og:title", content: "แดชบอร์ด — LabCal" },
      { property: "og:description", content: "ภาพรวมเครื่องมือและสถานะการสอบเทียบ" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(equipmentListQuery),
    context.queryClient.ensureQueryData(categoriesQuery),
    context.queryClient.ensureQueryData(recordsQuery),
    context.queryClient.ensureQueryData(settingsQuery),
  ]),
  component: Dashboard,
});

const C = { navy: "var(--chart-1)", teal: "var(--chart-2)", gold: "var(--chart-3)", pass: "var(--pass)", fail: "var(--fail)", ind: "var(--indeterminate)", ne: "var(--not-evaluated)" };

function Dashboard() {
  const { data: equipment } = useSuspenseQuery(equipmentListQuery);
  const { data: cats } = useSuspenseQuery(categoriesQuery);
  const { data: records } = useSuspenseQuery(recordsQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [cat, setCat] = useState("all");
  const [dept, setDept] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const depts = useMemo(() => [...new Set(equipment.map((e) => e.department).filter(Boolean))] as string[], [equipment]);
  const eq = equipment.filter((e) => (cat === "all" || e.category_id === cat) && (dept === "all" || e.department === dept));
  const eqIds = new Set(eq.map((e) => e.id));
  const recs = records.filter((r) => r.equipment_id && eqIds.has(r.equipment_id)
    && (!from || (r.calibration_date ?? "") >= from) && (!to || (r.calibration_date ?? "") <= to));
  const confirmed = recs.filter((r) => r.workflow_status === "confirmed");
  const latestByEq = new Map<string, (typeof confirmed)[number]>();
  for (const r of confirmed) {
    const prev = latestByEq.get(r.equipment_id!);
    if (!prev || (r.calibration_date ?? "") > (prev.calibration_date ?? "")) latestByEq.set(r.equipment_id!, r);
  }
  const latest = [...latestByEq.values()];
  const inUse = eq.filter((e) => e.status === "active");
  const states = inUse.map((e) => dueState(e.next_calibration_due, settings.warnDays));

  const stats: [string, string, number, string?][] = [
    ["เครื่องมือทั้งหมด", "Total", eq.length],
    ["ใช้งานอยู่", "Active", inUse.length],
    ["รอสอบเทียบ", "Awaiting calibration", inUse.filter((e) => !e.last_calibration_date || dueState(e.next_calibration_due, settings.warnDays) === "overdue").length],
    ["สอบเทียบแล้ว", "Calibrated", latestByEq.size],
    ["ผล PASS", "Latest PASS", latest.filter((r) => r.result === "pass").length, "text-pass"],
    ["ผล FAIL", "Latest FAIL", latest.filter((r) => r.result === "fail").length, "text-fail"],
    ["รอตรวจสอบผล", "Pending review", recs.filter((r) => r.workflow_status === "pending_review").length],
    ["ใกล้ครบกำหนด", "Due ≤ 30 days", states.filter((s) => s === "due_soon").length, "text-indeterminate"],
    ["เกินกำหนด", "Overdue", states.filter((s) => s === "overdue").length, "text-fail"],
    ["ซ่อมบำรุง", "Under maintenance", eq.filter((e) => e.status === "under_maintenance").length],
  ];

  const byCat = cats.categories.map((c) => ({ name: c.name_th, value: eq.filter((e) => e.category_id === c.id).length })).filter((d) => d.value > 0);
  const dueData = [
    { name: "ตามกำหนด", value: states.filter((s) => s === "ok").length, color: C.pass },
    { name: "ใกล้ครบกำหนด", value: states.filter((s) => s === "due_soon").length, color: C.ind },
    { name: "เกินกำหนด", value: states.filter((s) => s === "overdue").length, color: C.fail },
    { name: "ยังไม่กำหนด", value: states.filter((s) => s === "unscheduled").length, color: C.ne },
  ].filter((d) => d.value > 0);
  const resData = [
    { name: "PASS", value: latest.filter((r) => r.result === "pass").length, color: C.pass },
    { name: "FAIL", value: latest.filter((r) => r.result === "fail").length, color: C.fail },
    { name: "INDETERMINATE", value: latest.filter((r) => r.result === "indeterminate").length, color: C.ind },
    { name: "NOT EVALUATED", value: latest.filter((r) => r.result === "not_evaluated").length, color: C.ne },
  ].filter((d) => d.value > 0);
  const monthly = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of confirmed) if (r.calibration_date) m.set(r.calibration_date.slice(0, 7), (m.get(r.calibration_date.slice(0, 7)) ?? 0) + 1);
    return [...m.entries()].sort().slice(-12).map(([k, v]) => ({ name: k, value: v }));
  }, [confirmed]);
  const upcoming = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() + i, 1); return d.toISOString().slice(0, 7); });
    return months.map((k) => ({ name: k, value: inUse.filter((e) => e.next_calibration_due?.slice(0, 7) === k).length }));
  }, [inUse]);
  const hasUpcoming = upcoming.some((u) => u.value > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">แดชบอร์ด</h1>
        <p className="text-sm text-muted-foreground">Dashboard · ข้อมูลจริงจากฐานข้อมูล</p>
      </div>
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1"><Label className="text-xs">ประเภทเครื่องมือ</Label>
          <Select value={cat} onValueChange={setCat}><SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">ทั้งหมด</SelectItem>{cats.categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name_th}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label className="text-xs">หน่วยงาน</Label>
          <Select value={dept} onValueChange={setDept}><SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">ทั้งหมด</SelectItem>{depts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-1"><Label className="text-xs">สอบเทียบตั้งแต่</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="space-y-1"><Label className="text-xs">ถึง</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </Card>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map(([th, en, n, cls]) => (
          <Card key={th} className="p-4">
            <div className="text-xs text-muted-foreground">{th}</div>
            <div className={`mt-1 font-mono text-3xl font-semibold ${cls ?? ""}`}>{n}</div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{en}</div>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="จำนวนเครื่องมือแยกตามประเภท" empty={!byCat.length}>
          <BarChart data={byCat} layout="vertical" margin={{ left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="name" width={160} tick={{ fontSize: 11 }} /><Tooltip />
            <Bar dataKey="value" name="จำนวน" fill={C.navy} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartCard>
        <ChartCard title="สถานะการสอบเทียบ (เครื่องที่ใช้งาน)" empty={!dueData.length}>
          <PieChart><Pie data={dueData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} label>{dueData.map((d) => <Cell key={d.name} fill={d.color} />)}</Pie><Tooltip /></PieChart>
        </ChartCard>
        <ChartCard title="ผลสอบเทียบล่าสุด (PASS / FAIL)" empty={!resData.length}>
          <PieChart><Pie data={resData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} label>{resData.map((d) => <Cell key={d.name} fill={d.color} />)}</Pie><Tooltip /></PieChart>
        </ChartCard>
        <ChartCard title="ประวัติการสอบเทียบรายเดือน" empty={!monthly.length}>
          <BarChart data={monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" name="จำนวน" fill={C.teal} radius={[4, 4, 0, 0]} /></BarChart>
        </ChartCard>
        <ChartCard title="กำหนดการสอบเทียบ 6 เดือนข้างหน้า" empty={!hasUpcoming}>
          <BarChart data={upcoming}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="value" name="ครบกำหนด" fill={C.gold} radius={[4, 4, 0, 0]} /></BarChart>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({ title, empty, children }: { title: string; empty: boolean; children: React.ReactElement }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">{title}</CardTitle></CardHeader>
      <CardContent className="h-64">
        {empty ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">ยังไม่มีข้อมูล</div>
          : <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>}
      </CardContent>
    </Card>
  );
}
