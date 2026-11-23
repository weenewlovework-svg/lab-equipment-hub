import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Equipment = Database["public"]["Tables"]["equipment"]["Row"];
export type EquipmentInsert = Database["public"]["Tables"]["equipment"]["Insert"];
export type Category = Database["public"]["Tables"]["equipment_categories"]["Row"];
export type EqType = Database["public"]["Tables"]["equipment_types"]["Row"];

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async () => {
    const [c, t] = await Promise.all([
      supabase.from("equipment_categories").select("*").is("deleted_at", null).order("sort_order"),
      supabase.from("equipment_types").select("*").is("deleted_at", null).order("name_en"),
    ]);
    if (c.error) throw c.error;
    if (t.error) throw t.error;
    return { categories: c.data, types: t.data };
  },
});

export const equipmentListQuery = queryOptions({
  queryKey: ["equipment"],
  queryFn: async () => {
    const { data, error } = await supabase.from("equipment").select("*").is("deleted_at", null).order("equipment_code");
    if (error) throw error;
    return data;
  },
});

export const equipmentDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ["equipment", id],
    queryFn: async () => {
      const [eq, cal, mt, audit] = await Promise.all([
        supabase.from("equipment").select("*").eq("id", id).maybeSingle(),
        supabase.from("calibration_records").select("id, certificate_number, calibration_date, calibration_provider, result, workflow_status, next_due_date, confirmed_at").eq("equipment_id", id).is("deleted_at", null).order("calibration_date", { ascending: false }),
        supabase.from("maintenance_records").select("*").eq("equipment_id", id).is("deleted_at", null).order("maintenance_date", { ascending: false }),
        supabase.from("audit_logs").select("id, action, created_at, user_id, reason").eq("record_id", id).order("created_at", { ascending: false }).limit(50),
      ]);
      if (eq.error) throw eq.error;
      return { equipment: eq.data, calibrations: cal.data ?? [], maintenance: mt.data ?? [], audit: audit.data ?? [] };
    },
  });
