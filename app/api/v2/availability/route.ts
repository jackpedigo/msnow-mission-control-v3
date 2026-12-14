import { NextRequest, NextResponse } from "next/server";
import { canManageAvailability, serviceClient, v2Caller } from "../../../../lib/v2-server";

const jsonError = (error: string, status = 400) => NextResponse.json({ error }, { status });

function inScope(region: string | null, staff: { field_ops_region?: string | null; base_state?: string | null; base_city?: string | null }) {
  if (!region || region === "all") return true;
  if (staff.field_ops_region) return staff.field_ops_region === region;
  const state = (staff.base_state || "").trim().toUpperCase();
  if (region === "dc") return ["DC", "MD", "VA"].includes(state);
  return ["CA", "OR", "WA", "NV", "AZ"].includes(state);
}

export async function POST(request: NextRequest) {
  try {
    const caller = await v2Caller(request);
    if (!canManageAvailability(caller)) return jsonError("Field Operations access is required.", 403);
    const body = await request.json();
    const contactId = typeof body?.contactId === "string" ? body.contactId : "";
    const date = typeof body?.date === "string" ? body.date : "";
    const status = typeof body?.status === "string" ? body.status : "available";
    if (!contactId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonError("A staff photog and date are required.");
    if (!["available", "unavailable", "working", "traveling", "off"].includes(status)) return jsonError("Invalid availability status.");

    const admin = serviceClient();
    const { data: staff, error: staffError } = await admin
      .from("contacts")
      .select("id, base_city, base_state, field_ops_region, role_type, staff_or_freelance")
      .eq("id", contactId)
      .maybeSingle();
    if (staffError || !staff || staff.role_type !== "photog" || staff.staff_or_freelance !== "staff") {
      return jsonError("That person is not an active staff photog.");
    }
    if (!inScope(caller.regionScope, staff)) return jsonError("You can only update your regional staff calendar.", 403);

    const payload = {
      contact_id: contactId,
      availability_date: date,
      status,
      effective_location_label: typeof body?.locationLabel === "string" ? body.locationLabel.trim() || null : null,
      effective_city: typeof body?.city === "string" ? body.city.trim() || null : null,
      effective_state: typeof body?.state === "string" ? body.state.trim() || null : null,
      effective_latitude: typeof body?.latitude === "number" ? body.latitude : null,
      effective_longitude: typeof body?.longitude === "number" ? body.longitude : null,
      note: typeof body?.note === "string" ? body.note.trim() || null : null,
      updated_by_user_id: caller.userId,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await admin
      .from("staff_availability")
      .upsert({ ...payload, created_by_user_id: caller.userId }, { onConflict: "contact_id,availability_date" })
      .select()
      .single();
    if (error) throw error;

    await admin.from("assignment_change_events").insert({
      action: "staff_availability_updated",
      summary: `${caller.displayName} set staff availability for ${date}.`,
      actor_user_id: caller.userId,
      actor_name: caller.displayName,
      actor_email: caller.email,
      metadata: { contact_id: contactId, date, status },
    });
    return NextResponse.json({ availability: data });
  } catch (error: any) {
    console.error("Availability save error", error);
    return jsonError(error?.message || "Could not save staff availability.", error?.message === "Unauthorized." ? 401 : 500);
  }
}
