import { NextRequest, NextResponse } from "next/server";
import { serviceClient, v2Caller, type PortalRole } from "../../../../lib/v2-server";

const validRoles: PortalRole[] = ["admin", "logistics", "desk", "field_ops", "dc_field_ops", "west_coast_field_ops", "producer", "reporter", "staff_photog"];
const jsonError = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function requireAdmin(request: NextRequest) {
  const caller = await v2Caller(request);
  if (caller.role !== "admin") throw new Error("Admin access is required.");
  return caller;
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const admin = serviceClient();
    const [{ data: users, error: usersError }, { data: contacts, error: contactsError }] = await Promise.all([
      admin.from("mission_control_users").select("user_id, email, display_name, user_type, portal_role, region_scope, contact_id").order("email"),
      admin.from("contacts").select("id, full_name, role_type, staff_or_freelance, is_active").eq("is_active", true).in("role_type", ["reporter", "producer", "photog"]).order("full_name"),
    ]);
    if (usersError) throw usersError;
    if (contactsError) throw contactsError;
    return NextResponse.json({ users: users || [], contacts: contacts || [] });
  } catch (error: any) {
    return jsonError(error?.message || "Could not load role management.", error?.message === "Unauthorized." ? 401 : 403);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin(request);
    const body = await request.json();
    const userId = typeof body?.userId === "string" ? body.userId : "";
    const portalRole = body?.portalRole as PortalRole;
    const regionScope = typeof body?.regionScope === "string" ? body.regionScope : null;
    const contactId = typeof body?.contactId === "string" && body.contactId ? body.contactId : null;
    if (!userId || !validRoles.includes(portalRole)) return jsonError("Choose a valid user and V2 view.");
    if (regionScope && !["all", "dc", "west_coast"].includes(regionScope)) return jsonError("Invalid regional scope.");
    const admin = serviceClient();
    const { error } = await admin.from("mission_control_users").update({ portal_role: portalRole, region_scope: regionScope, contact_id: contactId, updated_at: new Date().toISOString() }).eq("user_id", userId);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return jsonError(error?.message || "Could not update V2 access.", error?.message === "Unauthorized." ? 401 : 403);
  }
}
