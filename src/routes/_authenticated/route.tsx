import { createFileRoute, redirect, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, FlaskConical, Tags, Users, LogOut, Menu, ClipboardCheck, FileSearch, History, SlidersHorizontal, CalendarClock, Bell, Settings } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { equipmentListQuery } from "@/lib/equipment-queries";
import { alertRecordsQuery, buildAlerts, settingsQuery } from "@/lib/alerts";

function AlertBell() {
  const eq = useQuery(equipmentListQuery);
  const recs = useQuery(alertRecordsQuery);
  const st = useQuery(settingsQuery);
  const n = eq.data && recs.data && st.data ? buildAlerts(eq.data, recs.data, st.data.warnDays).length : 0;
  return (
    <Link to="/notifications" className="relative rounded-md p-2 hover:bg-muted" aria-label="การแจ้งเตือน">
      <Bell className="h-5 w-5" />
      {n > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-fail px-1.5 text-[10px] font-bold text-primary-foreground">{n}</span>}
    </Link>
  );
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: AppShell,
});

const nav = [
  { to: "/dashboard", label: "แดชบอร์ด", en: "Dashboard", icon: LayoutDashboard },
  { to: "/equipment", label: "ทะเบียนเครื่องมือ", en: "Equipment Registry", icon: FlaskConical },
  { to: "/calibrations", label: "การสอบเทียบ", en: "Calibration Management", icon: ClipboardCheck },
  { to: "/calibrations/new", label: "AI วิเคราะห์ Certificate", en: "AI Certificate Analysis", icon: FileSearch },
  { to: "/profiles", label: "Calibration Profiles", en: "เกณฑ์และ Decision Rule", icon: SlidersHorizontal },
  { to: "/schedule", label: "กำหนดการสอบเทียบ", en: "Calibration Schedule", icon: CalendarClock },
  { to: "/notifications", label: "การแจ้งเตือน", en: "Notifications", icon: Bell },
  { to: "/audit", label: "Audit Trail", en: "ประวัติการดำเนินการ", icon: History },
  { to: "/categories", label: "หมวดหมู่และประเภท", en: "Categories", icon: Tags },
  { to: "/users", label: "ผู้ใช้งาน", en: "User Management", icon: Users },
  { to: "/settings", label: "ตั้งค่าระบบ", en: "System Settings", icon: Settings },
] as const;

function AppShell() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className={cn("fixed inset-y-0 left-0 z-40 w-64 flex-col bg-sidebar text-sidebar-foreground md:flex", open ? "flex" : "hidden")}>
        <div className="border-b border-sidebar-border px-5 py-5">
          <div className="font-mono text-xs tracking-widest text-sidebar-primary">LABCAL</div>
          <div className="mt-1 text-sm font-semibold leading-snug">{me?.organizationName ?? "—"}</div>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {nav.filter((n) => (n.to !== "/users" && n.to !== "/calibrations/new") || me?.isAdmin).map(({ to, label, en, icon: I }) => {
            const active = path === to || (path.startsWith(to + "/") && !(to === "/calibrations" && path === "/calibrations/new"));
            return (
              <Link key={to} to={to} onClick={() => setOpen(false)}
                className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "hover:bg-sidebar-accent/60")}>
                <I className={cn("h-4 w-4", active && "text-sidebar-primary")} />
                <span className="flex flex-col leading-tight"><span>{label}</span><span className="text-[10px] opacity-60">{en}</span></span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border p-3 text-[11px] opacity-60">Phase 2 · Profiles, Engine & Schedule</div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-foreground/30 md:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col md:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card/95 px-4 backdrop-blur">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="เมนู"><Menu className="h-5 w-5" /></Button>
          <div className="hidden text-sm text-muted-foreground md:block">ระบบบริหารเครื่องมือและการสอบเทียบ</div>
          <div className="flex items-center gap-3">
            <AlertBell />
            <div className="text-right text-sm leading-tight">
              <div className="font-medium">{me?.fullName ?? me?.email}</div>
              <div className={cn("text-[11px] font-mono", me?.isAdmin ? "text-accent-foreground" : "text-muted-foreground")}>
                {me ? (me.isAdmin ? "ADMIN" : "VIEWER") : ""}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={signOut}><LogOut className="mr-1 h-4 w-4" />ออกจากระบบ</Button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
