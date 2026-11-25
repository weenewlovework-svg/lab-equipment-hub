import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { managementAuditReason, profileChangeAuditReason } from "@/lib/admin-management";
import type { Json } from "@/integrations/supabase/types";

export const manageDataFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity: string; id: string; action: string; patch: Record<string, Json>; reason: string }) => ({ ...d, reason: managementAuditReason(d.entity, d.action, d.reason) }))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || !role.data) throw new Error("เฉพาะ Admin เท่านั้น");
    const { data: id, error } = await context.supabase.rpc("manage_lab_data", {
      _entity: data.entity, _id: data.id, _action: data.action, _patch: data.patch, _reason: data.reason,
    });
    if (error) throw new Error(error.message);
    return { id };
  });
export const changeProfileFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { action: "add" | "version"; id: string; reason: string; version: string; values: Record<string, Json> }) => ({ ...d, reason: profileChangeAuditReason(d.action, d.reason) }))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || !role.data) throw new Error("เฉพาะ Admin เท่านั้น");
    const result = data.action === "add"
      ? await context.supabase.rpc("add_lab_criterion", { _profile_id: data.id, _values: data.values, _reason: data.reason })
      : await context.supabase.rpc("copy_lab_profile", { _profile_id: data.id, _version: data.version, _reason: data.reason });
    if (result.error) throw new Error(result.error.message);
    return { id: result.data };
  });
