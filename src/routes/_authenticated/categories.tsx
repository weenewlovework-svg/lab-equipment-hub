import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { categoriesQuery } from "@/lib/equipment-queries";
import { useMe } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/categories")({
  head: () => ({
    meta: [
      { title: "หมวดหมู่และประเภทเครื่องมือ — LabCal" },
      { name: "description", content: "จัดการหมวดหมู่และประเภทเครื่องมือห้องปฏิบัติการ" },
      { property: "og:title", content: "หมวดหมู่และประเภทเครื่องมือ — LabCal" },
      { property: "og:description", content: "จัดการหมวดหมู่และประเภทเครื่องมือ" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery),
  component: Categories,
});

const slug = (s: string) => s.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);

function Categories() {
  const { data } = useSuspenseQuery(categoriesQuery);
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [dlg, setDlg] = useState<{ kind: "category" } | { kind: "type"; categoryId: string } | null>(null);
  const [th, setTh] = useState("");
  const [en, setEn] = useState("");

  const add = useMutation({
    mutationFn: async () => {
      if (!dlg || !me?.organizationId) return;
      const code = slug(en) || `X${Date.now()}`;
      const { error } = dlg.kind === "category"
        ? await supabase.from("equipment_categories").insert({ organization_id: me.organizationId, code, name_th: th.trim(), name_en: en.trim(), sort_order: data.categories.length + 1 })
        : await supabase.from("equipment_types").insert({ organization_id: me.organizationId, category_id: dlg.categoryId, code, name_en: en.trim(), name_th: th.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("เพิ่มแล้ว"); qc.invalidateQueries({ queryKey: ["categories"] }); setDlg(null); setTh(""); setEn(""); },
    onError: (e: Error) => toast.error(e.message.includes("duplicate") ? "ชื่อ (อังกฤษ) ซ้ำกับรายการที่มีอยู่" : e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold">หมวดหมู่และประเภทเครื่องมือ</h1><p className="text-sm text-muted-foreground">Equipment Categories & Types</p></div>
        {me?.isAdmin && <Button onClick={() => setDlg({ kind: "category" })}><Plus className="mr-1 h-4 w-4" />เพิ่มหมวดหมู่</Button>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {data.categories.map((c) => (
          <Card key={c.id}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <div><CardTitle className="text-base">{c.name_th}</CardTitle><div className="text-xs text-muted-foreground">{c.name_en}</div></div>
              {me?.isAdmin && <Button size="sm" variant="ghost" onClick={() => setDlg({ kind: "type", categoryId: c.id })}><Plus className="mr-1 h-3 w-3" />ประเภท</Button>}
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {data.types.filter((t) => t.category_id === c.id).map((t) => (
                <span key={t.id} className="rounded border bg-muted px-2 py-1 text-xs">{t.name_en}{t.name_th ? ` · ${t.name_th}` : ""}</span>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
      <Dialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{dlg?.kind === "type" ? "เพิ่มประเภทเครื่องมือ" : "เพิ่มหมวดหมู่"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label>ชื่อภาษาอังกฤษ *</Label><Input value={en} onChange={(e) => setEn(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>ชื่อภาษาไทย {dlg?.kind === "category" ? "*" : ""}</Label><Input value={th} onChange={(e) => setTh(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDlg(null)}>ยกเลิก</Button>
            <Button disabled={!en.trim() || (dlg?.kind === "category" && !th.trim()) || add.isPending} onClick={() => add.mutate()}>บันทึก</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
