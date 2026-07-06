import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type StaffUser = {
  id: string;
  name: string;
  role: "entry" | "manager";
  email: string | undefined;
};

/**
 * Returns the logged-in staff member's row, or null if there's no Supabase
 * session, or `"unauthorized"` if the auth user has no matching staff_users
 * row (see BACKEND.md — staff accounts are provisioned out-of-band).
 */
export const getStaffUser = cache(async (): Promise<StaffUser | null | "unauthorized"> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: staffRow } = await supabase
    .from("staff_users")
    .select("id, name, role")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!staffRow) return "unauthorized";

  return {
    id: staffRow.id,
    name: staffRow.name,
    role: staffRow.role as "entry" | "manager",
    email: user.email,
  };
});
