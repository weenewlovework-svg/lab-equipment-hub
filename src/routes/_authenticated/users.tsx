import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({
    meta: [
      { title: "ผู้ใช้งาน — LabCal" },
      { name: "description", content: "จัดการผู้ใช้งานและบทบาท Admin / Viewer" },
      { property: "og:title", content: "ผู้ใช้งาน — LabCal" },
      { property: "og:description", content: "จัดการผู้ใช้งานและบทบาท" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Users,
});

function Users() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const [p, r] = await Promise.all([
        supabase.from("profiles").select("id, full_name, email, department, created_at").order("created_at"),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      if (p.error) throw p.error;
      return (p.data ?? []).map((u) => ({ ...u, role: (r.data ?? []).some((x) => x.user_id === u.id && x.role === "admin") ? "admin" : "viewer" }));
    },
  });

  const setRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "admin" | "viewer" }) => {
      const del = await supabase.from("user_roles").delete().eq("user_id", userId);
      if (del.error) throw del.error;
      const ins = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (ins.error) throw ins.error;
      if (me?.organizationId) await supabase.from("audit_logs").insert({ organization_id: me.organizationId, user_id: me.id, action: "role_change", table_name: "user_roles", record_id: userId, new_value: { role } });
    },
    onSuccess: () => { toast.success("ปรับบทบาทแล้ว"); qc.invalidateQueries({ queryKey: ["users"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (me && !me.isAdmin) return <div className="py-20 text-center text-muted-foreground">หน้านี้สำหรับ Admin เท่านั้น</div>;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">ผู้ใช้งาน</h1><p className="text-sm text-muted-foreground">User Management · ผู้สมัครใหม่จะเป็น Viewer โดยอัตโนมัติ</p></div>
      <Card className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow><TableHead>ชื่อ</TableHead><TableHead>อีเมล</TableHead><TableHead>สมัครเมื่อ</TableHead><TableHead className="w-48">บทบาท</TableHead></TableRow></TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">กำลังโหลด...</TableCell></TableRow>}
            {data?.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.full_name ?? "—"}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{new Date(u.created_at).toLocaleDateString("th-TH")}</TableCell>
                <TableCell>
                  {u.id === me?.id ? <span className="text-sm text-muted-foreground">Admin (ตัวคุณ — แก้ไขบทบาทตนเองไม่ได้)</span> : (
                    <Select value={u.role} onValueChange={(v) => setRole.mutate({ userId: u.id, role: v as "admin" | "viewer" })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="admin">Admin</SelectItem><SelectItem value="viewer">Viewer</SelectItem></SelectContent>
                    </Select>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
