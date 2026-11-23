import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const profilesQuery = queryOptions({
  queryKey: ["calibration_profiles"],
  queryFn: async () => {
    const { data, error } = await supabase.from("calibration_profiles").select("*, acceptance_criteria(count)").is("deleted_at", null).order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});
export const profileDetailQuery = (id: string) => queryOptions({
  queryKey: ["calibration_profiles", id],
  queryFn: async () => {
    const [p, c] = await Promise.all([
      supabase.from("calibration_profiles").select("*").eq("id", id).maybeSingle(),
      supabase.from("acceptance_criteria").select("*").eq("profile_id", id).is("deleted_at", null).order("nominal_value"),
    ]);
    if (p.error) throw p.error;
    if (c.error) throw c.error;
    return { profile: p.data, criteria: c.data ?? [] };
  },
});
export const profileStatusLabel: Record<string, string> = { not_configured: "NOT CONFIGURED", draft: "ร่าง (Draft)", active: "ใช้งาน (Active)", retired: "ปลดระวาง (Retired)" };
