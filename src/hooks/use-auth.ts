import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Me = {
  id: string;
  email: string | null;
  fullName: string | null;
  organizationId: string | null;
  organizationName: string | null;
  isAdmin: boolean;
};

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async (): Promise<Me | null> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("full_name, email, organization_id, organizations(name)").eq("id", u.user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", u.user.id),
      ]);
      return {
        id: u.user.id,
        email: u.user.email ?? null,
        fullName: profile?.full_name ?? null,
        organizationId: profile?.organization_id ?? null,
        organizationName: (profile?.organizations as { name: string } | null)?.name ?? null,
        isAdmin: (roles ?? []).some((r) => r.role === "admin"),
      };
    },
    staleTime: 60_000,
  });
}
