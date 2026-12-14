import { NextRequest, NextResponse } from "next/server";
import { serviceClient, v2Caller } from "../../../../lib/v2-server";

const jsonError = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  try {
    const caller = await v2Caller(request);
    if (!caller.contactId) return jsonError("Link your Mission Control account to a contact before checking in.", 403);
    const body = await request.json();
    const assignmentId = typeof body?.assignmentId === "string" ? body.assignmentId : "";
    if (!assignmentId) return jsonError("An assignment is required.");
    const admin = serviceClient();
    const { data: personnel, error: personnelError } = await admin
      .from("assignment_personnel")
      .select("id, assignment_id, role")
      .eq("assignment_id", assignmentId)
      .eq("contact_id", caller.contactId)
      .maybeSingle();
    if (personnelError || !personnel) return jsonError("You are not assigned to this shoot.", 403);

    const { data: checkIn, error: checkInError } = await admin
      .from("assignment_check_ins")
      .upsert({
        assignment_id: assignmentId,
        contact_id: caller.contactId,
        assignment_personnel_id: personnel.id,
        checked_in_by_user_id: caller.userId,
        checked_in_by_name: caller.displayName,
        note: typeof body?.note === "string" ? body.note.trim() || null : null,
      }, { onConflict: "assignment_id,contact_id" })
      .select()
      .single();
    if (checkInError) throw checkInError;

    // Keep a compact arrival status on the assignment itself. V1 Desk and
    // Logistics already load special_payload with every assignment, so this
    // makes arrival status visible there without a separate realtime client.
    const { data: assignment } = await admin
      .from("assignments")
      .select("special_payload")
      .eq("id", assignmentId)
      .maybeSingle();
    const currentArrivals = Array.isArray(assignment?.special_payload?.crew_check_ins)
      ? assignment.special_payload.crew_check_ins
      : [];
    const crew_check_ins = [
      ...currentArrivals.filter((entry: any) => entry.contact_id !== caller.contactId),
      { contact_id: caller.contactId, name: caller.displayName, checked_in_at: checkIn.checked_in_at },
    ];
    await admin
      .from("assignments")
      .update({ special_payload: { ...(assignment?.special_payload || {}), crew_check_ins } })
      .eq("id", assignmentId);

    const { data: producers } = await admin
      .from("assignment_personnel")
      .select("contact_id")
      .eq("assignment_id", assignmentId)
      .eq("role", "producer");
    const producerIds = (producers || []).map((row) => row.contact_id).filter(Boolean);
    if (producerIds.length) {
      await admin.from("mission_control_notifications").insert(producerIds.map((contactId) => ({
        recipient_contact_id: contactId,
        assignment_id: assignmentId,
        type: "crew_check_in",
        title: `${caller.displayName} checked in`,
        body: `${caller.displayName} has arrived on scene.`,
      })));
    }
    await admin.from("assignment_change_events").insert({
      assignment_id: assignmentId,
      action: "crew_checked_in",
      summary: `${caller.displayName} checked in on scene.`,
      actor_user_id: caller.userId,
      actor_name: caller.displayName,
      actor_email: caller.email,
      metadata: { contact_id: caller.contactId, personnel_id: personnel.id, role: personnel.role },
    });
    return NextResponse.json({ checkIn });
  } catch (error: any) {
    console.error("Check-in error", error);
    return jsonError(error?.message || "Could not check in.", error?.message === "Unauthorized." ? 401 : 500);
  }
}
