import { NextRequest, NextResponse } from "next/server";
import { canManageAvailability, serviceClient, v2Caller } from "../../../../lib/v2-server";

const jsonError = (error: string, status = 400) => NextResponse.json({ error }, { status });
const inScope = (region: string | null, staff?: { field_ops_region?: string | null; base_state?: string | null }) => !region || region === "all" || (staff?.field_ops_region ? staff.field_ops_region === region : (region === "dc" ? ["DC", "MD", "VA"].includes((staff?.base_state || "").toUpperCase()) : ["CA", "OR", "WA", "NV", "AZ"].includes((staff?.base_state || "").toUpperCase())));

export async function POST(request: NextRequest) {
  try {
    const caller = await v2Caller(request);
    if (!canManageAvailability(caller)) return jsonError("Field Operations access is required.", 403);
    const body = await request.json();
    const assignmentId = typeof body?.assignmentId === "string" ? body.assignmentId : "";
    const contactId = typeof body?.contactId === "string" ? body.contactId : "";
    if (!assignmentId || !contactId) return jsonError("Choose a shoot and staff photog.");
    const admin = serviceClient();
    const [{ data: assignment, error: assignmentError }, { data: staff, error: staffError }] = await Promise.all([
      admin.from("assignments").select("id, title, coverage_date, work_order_sent_at, status").eq("id", assignmentId).maybeSingle(),
      admin.from("contacts").select("id, full_name, base_state, field_ops_region, default_liveu, role_type, staff_or_freelance").eq("id", contactId).maybeSingle(),
    ]);
    if (assignmentError || !assignment) return jsonError("Shoot not found.", 404);
    if (staffError || !staff || staff.role_type !== "photog" || staff.staff_or_freelance !== "staff") return jsonError("Choose an active staff photog.");
    if (!inScope(caller.regionScope, staff)) return jsonError("You can only staff photogs in your regional calendar.", 403);
    const { data: existing } = await admin.from("assignment_personnel").select("id").eq("assignment_id", assignmentId).eq("contact_id", contactId).eq("role", "photog").maybeSingle();
    if (!existing) {
      const { error: insertError } = await admin.from("assignment_personnel").insert({ assignment_id: assignmentId, contact_id: contactId, role: "photog", display_label: "Photog", liveu_override: staff.default_liveu || null, selected_via: "field_ops_calendar" });
      if (insertError) throw insertError;
    }
    const { error: assignmentUpdateError } = await admin.from("assignments").update({ needs_work_order_update: Boolean(assignment.work_order_sent_at), last_edited_by_user_id: caller.userId, last_edited_by_name: caller.displayName, last_edited_at: new Date().toISOString() }).eq("id", assignmentId);
    if (assignmentUpdateError) throw assignmentUpdateError;
    await admin.from("assignment_change_events").insert({ assignment_id: assignmentId, action: "staff_photog_assigned", summary: `${caller.displayName} assigned ${staff.full_name} as photog.`, actor_user_id: caller.userId, actor_name: caller.displayName, actor_email: caller.email, metadata: { contact_id: contactId, source: "field_ops_calendar" } });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error("V2 staff assignment error", error);
    return jsonError(error?.message || "Could not staff this shoot.", error?.message === "Unauthorized." ? 401 : 500);
  }
}
