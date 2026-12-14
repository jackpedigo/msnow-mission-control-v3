import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

export type PortalRole =
  | "admin"
  | "logistics"
  | "desk"
  | "field_ops"
  | "dc_field_ops"
  | "west_coast_field_ops"
  | "producer"
  | "reporter"
  | "staff_photog";

export type V2Caller = {
  userId: string;
  email: string;
  displayName: string;
  role: PortalRole;
  regionScope: "all" | "dc" | "west_coast" | null;
  contactId: string | null;
};

export function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server configuration is incomplete.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function v2Caller(request: NextRequest): Promise<V2Caller> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Unauthorized.");
  const admin = serviceClient();
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) throw new Error("Unauthorized.");

  // Use exactly the V1 account record. In particular, do not require a
  // display_name column: older Mission Control databases do not have one.
  const { data: profile, error } = await admin
    .from("mission_control_users")
    .select("user_id, email, user_type, portal_role, region_scope, contact_id")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (error) throw error;
  if (!profile) throw new Error("Mission Control account was not found.");

  const role = (profile.portal_role || profile.user_type || "desk") as PortalRole;
  return {
    userId: auth.user.id,
    email: profile.email || auth.user.email || "",
    displayName: auth.user.user_metadata?.full_name || auth.user.email || "Mission Control user",
    role,
    regionScope: profile.region_scope || null,
    contactId: profile.contact_id || null,
  };
}

export function canManageAvailability(caller: V2Caller) {
  return ["admin", "logistics", "field_ops", "dc_field_ops", "west_coast_field_ops"].includes(caller.role);
}

export function canSeeAllAssignments(caller: V2Caller) {
  return ["admin", "logistics", "desk", "field_ops", "dc_field_ops", "west_coast_field_ops"].includes(caller.role);
}
