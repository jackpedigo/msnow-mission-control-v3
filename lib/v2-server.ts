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

  let { data: profile, error } = await admin
    .from("mission_control_users")
    .select("user_id, email, display_name, user_type, portal_role, region_scope, contact_id")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  // Older Mission Control accounts occasionally have the right email but an
  // outdated Auth user ID. V1 quietly falls back to Desk in that case, which
  // made the discrepancy hard to notice. Reconnect the existing profile only
  // when the authenticated email itself matches it; never create or elevate a
  // profile for an unknown account.
  if (!profile && !error && auth.user.email) {
    const { data: emailProfile, error: emailError } = await admin
      .from("mission_control_users")
      .select("user_id, email, display_name, user_type, portal_role, region_scope, contact_id")
      .ilike("email", auth.user.email)
      .maybeSingle();
    if (emailError) error = emailError;
    if (emailProfile) {
      const { error: relinkError } = await admin
        .from("mission_control_users")
        .update({ user_id: auth.user.id, updated_at: new Date().toISOString() })
        .eq("user_id", emailProfile.user_id);
      if (relinkError) error = relinkError;
      else profile = { ...emailProfile, user_id: auth.user.id };
    }
  }

  // V3 is intentionally a separate deployment, but it shares V1's database.
  // Set this server-only value for the first V3 administrator once; it lets
  // that known email establish its profile without opening registration to
  // every authenticated Supabase user.
  const bootstrapAdminEmail = String(process.env.V3_BOOTSTRAP_ADMIN_EMAIL || "").trim().toLowerCase();
  if (!profile && !error && bootstrapAdminEmail && auth.user.email?.toLowerCase() === bootstrapAdminEmail) {
    const { data: createdProfile, error: createError } = await admin
      .from("mission_control_users")
      .upsert({
        user_id: auth.user.id,
        email: auth.user.email,
        user_type: "admin",
        portal_role: "admin",
        region_scope: "all",
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" })
      .select("user_id, email, display_name, user_type, portal_role, region_scope, contact_id")
      .single();
    if (createError) error = createError;
    else profile = createdProfile;
  }

  if (error || !profile) throw new Error("Mission Control account was not found.");

  const role = (profile.portal_role || profile.user_type || "desk") as PortalRole;
  return {
    userId: auth.user.id,
    email: profile.email || auth.user.email || "",
    displayName: profile.display_name || auth.user.user_metadata?.full_name || auth.user.email || "Mission Control user",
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
