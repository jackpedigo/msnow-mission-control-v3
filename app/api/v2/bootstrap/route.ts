import { NextRequest, NextResponse } from "next/server";
import { canSeeAllAssignments, serviceClient, v2Caller } from "../../../../lib/v2-server";

const jsonError = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(request: NextRequest) {
  try {
    const caller = await v2Caller(request);
    const { searchParams } = new URL(request.url);
    const start = searchParams.get("start") || new Date().toISOString().slice(0, 10);
    const end = searchParams.get("end") || new Date(Date.now() + 1000 * 60 * 60 * 24 * 28).toISOString().slice(0, 10);
    const admin = serviceClient();

    let assignmentIds: string[] | null = null;
    if (!canSeeAllAssignments(caller)) {
      if (!caller.contactId) {
        return NextResponse.json({ caller, assignments: [], availability: [], checkIns: [], notifications: [], staff: [] });
      }
      const { data: ownPersonnel, error } = await admin
        .from("assignment_personnel")
        .select("assignment_id")
        .eq("contact_id", caller.contactId);
      if (error) throw error;
      assignmentIds = (ownPersonnel || []).map((row) => row.assignment_id).filter(Boolean);
      if (!assignmentIds.length) {
        return NextResponse.json({ caller, assignments: [], availability: [], checkIns: [], notifications: [], staff: [] });
      }
    }

    let assignmentQuery = admin
      .from("assignments")
      .select("*, assignment_personnel(*, contacts(*))")
      .gte("coverage_date", start)
      .lte("coverage_date", end)
      .neq("status", "canceled")
      .order("coverage_date", { ascending: true });
    if (assignmentIds) assignmentQuery = assignmentQuery.in("id", assignmentIds);
    const { data: assignments, error: assignmentsError } = await assignmentQuery;
    if (assignmentsError) throw assignmentsError;

    // Requests live independently of the selected calendar week. Field Ops
    // needs to see every incoming request until it has been fulfilled.
    const { data: requests, error: requestsError } = canSeeAllAssignments(caller)
      ? await admin
          .from("assignments")
          .select("*, assignment_personnel(*, contacts(*))")
          .eq("status", "needs_crew")
          .order("coverage_date", { ascending: true })
      : { data: [], error: null };
    if (requestsError) throw requestsError;

    const assignmentIdList = (assignments || []).map((row) => row.id);
    const [{ data: availability, error: availabilityError }, { data: checkIns, error: checkInsError }, { data: notifications, error: notificationsError }] = await Promise.all([
      admin
        .from("staff_availability")
        .select("*")
        .gte("availability_date", start)
        .lte("availability_date", end),
      assignmentIdList.length
        ? admin.from("assignment_check_ins").select("*").in("assignment_id", assignmentIdList)
        : Promise.resolve({ data: [], error: null }),
      caller.contactId
        ? admin.from("mission_control_notifications").select("*").or(`recipient_user_id.eq.${caller.userId},recipient_contact_id.eq.${caller.contactId}`).order("created_at", { ascending: false }).limit(20)
        : admin.from("mission_control_notifications").select("*").eq("recipient_user_id", caller.userId).order("created_at", { ascending: false }).limit(20),
    ]);
    if (availabilityError) throw availabilityError;
    if (checkInsError) throw checkInsError;
    if (notificationsError) throw notificationsError;

    const showStaff = canSeeAllAssignments(caller);
    const { data: staff, error: staffError } = showStaff
      ? await admin
          .from("contacts")
          .select("id, full_name, role_type, staff_or_freelance, base_city, base_state, field_ops_region, latitude, longitude, phone, email, is_active")
          .eq("role_type", "photog")
          .eq("staff_or_freelance", "staff")
          .eq("is_active", true)
          .order("full_name")
      : { data: [], error: null };
    if (staffError) throw staffError;

    const { data: portalContacts, error: portalContactsError } = caller.role === "admin"
      ? await admin
          .from("contacts")
          .select("id, full_name, role_type, staff_or_freelance, base_city, base_state, field_ops_region, latitude, longitude, phone, email, is_active")
          .eq("is_active", true)
          .in("role_type", ["reporter", "producer", "photog"])
          .order("full_name")
      : { data: [], error: null };
    if (portalContactsError) throw portalContactsError;

    const scopedStaff = (staff || []).filter((person: any) => {
      if (!caller.regionScope || caller.regionScope === "all") return true;
      if (person.field_ops_region) return person.field_ops_region === caller.regionScope;
      const state = String(person.base_state || "").toUpperCase();
      return caller.regionScope === "dc" ? ["DC", "MD", "VA"].includes(state) : ["CA", "OR", "WA", "NV", "AZ"].includes(state);
    });
    return NextResponse.json({ caller, assignments: assignments || [], requests: requests || [], availability: availability || [], checkIns: checkIns || [], notifications: notifications || [], staff: scopedStaff, portalContacts: portalContacts || [] });
  } catch (error: any) {
    console.error("V2 bootstrap error", error);
    return jsonError(error?.message || "Could not load Field Operations.", error?.message === "Unauthorized." ? 401 : 500);
  }
}
