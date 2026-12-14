"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

type PortalRole = "admin" | "logistics" | "desk" | "field_ops" | "dc_field_ops" | "west_coast_field_ops" | "producer" | "reporter" | "staff_photog";
type Caller = { userId: string; email: string; displayName: string; role: PortalRole; regionScope: "all" | "dc" | "west_coast" | null; contactId: string | null };
type Contact = { id: string; full_name: string; role_type?: string | null; staff_or_freelance?: string | null; phone?: string | null; email?: string | null; base_city?: string | null; base_state?: string | null; field_ops_region?: string | null; latitude?: number | null; longitude?: number | null };
type Personnel = { id: string; role: string; contact_id: string; contacts?: Contact | null };
type Assignment = { id: string; title: string; coverage_date?: string | null; location_label?: string | null; city?: string | null; state?: string | null; latitude?: number | null; longitude?: number | null; live_ready_time_et?: string | null; roll_time_et?: string | null; transmission_type?: string | null; transmission_details?: string | null; rem_id?: string | null; rem_url?: string | null; special_payload?: any; assignment_personnel?: Personnel[] };
type Availability = { id: string; contact_id: string; availability_date: string; status: string; effective_location_label?: string | null; effective_city?: string | null; effective_state?: string | null; effective_latitude?: number | null; effective_longitude?: number | null; note?: string | null };
type CheckIn = { assignment_id: string; contact_id: string; checked_in_at: string; checked_in_by_name?: string | null };
type Notification = { id: string; type: string; title: string; body?: string | null; created_at: string };
type Bootstrap = { caller: Caller; assignments: Assignment[]; staff: Contact[]; availability: Availability[]; checkIns: CheckIn[]; notifications: Notification[]; portalContacts?: Contact[] };

const dayName = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" });
const iso = (value: Date) => value.toISOString().slice(0, 10);
const addDays = (date: Date, count: number) => new Date(date.getTime() + count * 86_400_000);
const friendlyRole = (role: PortalRole) => ({ admin: "Admin", logistics: "Logistics", desk: "Desk", field_ops: "Field Ops", dc_field_ops: "DC Field Ops", west_coast_field_ops: "West Coast Field Ops", producer: "Producer", reporter: "Reporter", staff_photog: "Staff Photog" }[role]);
const statusColor = (status?: string) => ({ available: "bg-emerald-900/60 text-emerald-200", working: "bg-cyan-900/60 text-cyan-200", traveling: "bg-violet-900/60 text-violet-200", unavailable: "bg-rose-950/60 text-rose-200", off: "bg-slate-700 text-slate-200" }[status || "available"] || "bg-slate-700");
const milesBetween = (fromLat?: number | null, fromLon?: number | null, toLat?: number | null, toLon?: number | null) => { if ([fromLat, fromLon, toLat, toLon].some((value) => typeof value !== "number")) return null; const radians = (value: number) => value * Math.PI / 180; const a = Math.sin(radians((toLat! - fromLat!) / 2)) ** 2 + Math.cos(radians(fromLat!)) * Math.cos(radians(toLat!)) * Math.sin(radians((toLon! - fromLon!) / 2)) ** 2; return 3958.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); };
const estimatedTravel = (miles: number | null) => { if (miles === null) return "Location estimate pending"; if (miles <= 250) return `≈ ${Math.max(1, Math.round(miles / 52 * 2) / 2)} hr drive`; return `≈ ${Math.round((2.5 + miles / 500) * 2) / 2} hr by air`; };

export default function OperationsPage() {
  const [session, setSession] = useState<any>(null);
  const [data, setData] = useState<Bootstrap | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState(() => {
    const today = new Date();
    const offset = (today.getDay() + 6) % 7;
    return addDays(today, -offset);
  });
  const [editingCell, setEditingCell] = useState<{ contactId: string; date: string } | null>(null);
  const [availabilityStatus, setAvailabilityStatus] = useState("available");
  const [availabilityLocation, setAvailabilityLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [adminViewRole, setAdminViewRole] = useState<PortalRole>("admin");
  const [adminViewedContactId, setAdminViewedContactId] = useState("");

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => iso(addDays(weekStart, index))), [weekStart]);
  const reload = useCallback(async (activeSession = session) => {
    if (!activeSession?.access_token) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/v2/bootstrap?start=${days[0]}&end=${days[6]}`, { headers: { Authorization: `Bearer ${activeSession.access_token}` } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Could not load Field Operations.");
      setData(payload);
    } catch (err: any) { setError(err?.message || "Could not load Field Operations."); }
    finally { setLoading(false); }
  }, [days, session]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: result }) => setSession(result.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (session) reload(session); else setLoading(false); }, [session, reload]);

  const availabilityFor = (contactId: string, date: string) => data?.availability.find((entry) => entry.contact_id === contactId && entry.availability_date === date);
  const assignmentsFor = (contactId: string, date: string) => (data?.assignments || []).filter((assignment) => assignment.coverage_date === date && assignment.assignment_personnel?.some((person) => person.contact_id === contactId));
  const effectiveRole: PortalRole = data?.caller.role === "admin" ? adminViewRole : (data?.caller.role || "desk");
  const effectiveContactId = data?.caller.role === "admin" && ["producer", "reporter", "staff_photog"].includes(effectiveRole)
    ? adminViewedContactId
    : data?.caller.contactId || "";
  const canManage = ["admin", "logistics", "field_ops", "dc_field_ops", "west_coast_field_ops"].includes(effectiveRole);
  const visibleStaff = useMemo(() => {
    const rows = data?.staff || [];
    const scope = effectiveRole === "dc_field_ops" ? "dc" : effectiveRole === "west_coast_field_ops" ? "west_coast" : null;
    if (!scope) return rows;
    return rows.filter((staff) => staff.field_ops_region === scope || (!staff.field_ops_region && (scope === "dc" ? ["DC", "MD", "VA"].includes((staff.base_state || "").toUpperCase()) : ["CA", "OR", "WA", "NV", "AZ"].includes((staff.base_state || "").toUpperCase()))));
  }, [data?.staff, effectiveRole]);
  const ownAssignments = useMemo(() => effectiveContactId ? data?.assignments.filter((assignment) => assignment.assignment_personnel?.some((person) => person.contact_id === effectiveContactId)) || [] : [], [data, effectiveContactId]);

  const openAvailability = (contactId: string, date: string) => {
    const entry = availabilityFor(contactId, date);
    setEditingCell({ contactId, date });
    setAvailabilityStatus(entry?.status || "available");
    setAvailabilityLocation(entry?.effective_location_label || [entry?.effective_city, entry?.effective_state].filter(Boolean).join(", "));
  };
  const saveAvailability = async () => {
    if (!editingCell || !session?.access_token) return;
    setSaving(true);
    try {
      let coordinates: { latitude?: number; longitude?: number } = {};
      const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
      if (availabilityLocation.trim() && mapboxToken) {
        try { const geo = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(availabilityLocation)}.json?limit=1&access_token=${mapboxToken}`).then((response) => response.json()); const center = geo?.features?.[0]?.center; if (Array.isArray(center)) coordinates = { longitude: center[0], latitude: center[1] }; } catch { /* Save the written location even if geocoding is unavailable. */ }
      }
      const response = await fetch("/api/v2/availability", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ contactId: editingCell.contactId, date: editingCell.date, status: availabilityStatus, locationLabel: availabilityLocation, ...coordinates }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Could not update availability.");
      setEditingCell(null); await reload();
    } catch (err: any) { window.alert(err?.message || "Could not update availability."); }
    finally { setSaving(false); }
  };
  const checkIn = async (assignmentId: string) => {
    if (!session?.access_token) return;
    try {
      const response = await fetch("/api/v2/check-in", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ assignmentId }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Could not check in.");
      await reload();
    } catch (err: any) { window.alert(err?.message || "Could not check in."); }
  };
  const staffAssignment = async (assignmentId: string, contactId: string) => {
    if (!session?.access_token || !contactId) return;
    try {
      const response = await fetch("/api/v2/staff-assignment", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ assignmentId, contactId }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Could not staff this shoot.");
      await reload();
    } catch (err: any) { window.alert(err?.message || "Could not staff this shoot."); }
  };

  if (!session) return <Login onLoggedIn={() => undefined} />;
  if (loading) return <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-300">Loading Field Operations…</main>;
  if (error || !data) return <main className="grid min-h-screen place-items-center bg-slate-950 p-6 text-white"><div className="max-w-md rounded-xl border border-rose-900 bg-slate-900 p-5"><div className="font-semibold text-rose-200">Field Operations could not load</div><p className="mt-2 text-sm text-slate-300">{error}</p><button onClick={() => reload()} className="mt-4 rounded bg-slate-700 px-3 py-2 text-sm">Try again</button></div></main>;

  const fieldOps = canManage;
  const effectiveCaller = { ...data.caller, role: effectiveRole, contactId: effectiveContactId || null };
  return <main className="min-h-screen bg-slate-950 p-3 text-white sm:p-5">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3">
      <div><div className="text-lg font-bold">MS NOW Field Operations</div><div className="text-xs text-slate-400">Viewing as {friendlyRole(effectiveRole)} · {data.caller.displayName}</div></div>
      <div className="flex flex-wrap items-center justify-end gap-2">{data.caller.role === "admin" && <AdminViewPicker role={adminViewRole} contactId={adminViewedContactId} contacts={data.portalContacts || []} onRoleChange={(role) => { if (role === "logistics") { window.location.assign("/"); return; } if (role === "desk") { window.location.assign("/?view=desk"); return; } setAdminViewRole(role); if (!["producer", "reporter", "staff_photog"].includes(role)) setAdminViewedContactId(""); }} onContactChange={setAdminViewedContactId} />}<a href="/" className="rounded-lg bg-slate-700 px-3 py-2 text-sm">Mission Control</a><button onClick={() => supabase.auth.signOut()} className="rounded-lg bg-slate-700 px-3 py-2 text-sm">Log Out</button></div>
    </header>
    {fieldOps ? <>
      <section className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-bold">Staff availability</h1><p className="text-sm text-slate-400">Working location and availability drive crew recommendations for each shoot date.</p></div><div className="flex gap-2"><button onClick={() => setWeekStart(addDays(weekStart, -7))} className="rounded bg-slate-800 px-3 py-2">←</button><button onClick={() => setWeekStart(new Date())} className="rounded bg-slate-800 px-3 py-2 text-sm">This week</button><button onClick={() => setWeekStart(addDays(weekStart, 7))} className="rounded bg-slate-800 px-3 py-2">→</button></div></section>
      <section className="overflow-x-auto rounded-2xl border border-slate-700 bg-slate-900"><table className="min-w-[940px] w-full text-left text-sm"><thead className="bg-slate-800 text-slate-300"><tr><th className="sticky left-0 z-10 bg-slate-800 p-3">Staff photog</th>{days.map((date) => <th key={date} className="min-w-32 p-3">{dayName.format(new Date(`${date}T12:00:00Z`))}</th>)}</tr></thead><tbody>{visibleStaff.map((staff) => <tr key={staff.id} className="border-t border-slate-800"><td className="sticky left-0 z-10 bg-slate-900 p-3"><div className="font-semibold">{staff.full_name}</div><div className="text-xs text-slate-400">{[staff.base_city, staff.base_state].filter(Boolean).join(", ") || "Base not set"}</div></td>{days.map((date) => { const assignment = assignmentsFor(staff.id, date)[0]; const entry = availabilityFor(staff.id, date); return <td key={date} className="p-2"><button onClick={() => openAvailability(staff.id, date)} className={`w-full rounded-lg px-2 py-2 text-left text-xs ${assignment ? "bg-cyan-900/70 text-cyan-100" : statusColor(entry?.status)}`}><div className="font-semibold">{assignment ? assignment.title : entry?.status || "Available"}</div><div className="mt-1 opacity-75">{assignment ? [assignment.city, assignment.state].filter(Boolean).join(", ") : entry?.effective_location_label || "Home base"}</div></button></td>; })}</tr>)}</tbody></table></section>
    </> : <IndividualDashboard caller={effectiveCaller} assignments={ownAssignments} checkIns={data.checkIns} notifications={data.caller.role === "admin" ? [] : data.notifications} onCheckIn={checkIn} canCheckIn={data.caller.role !== "admin"} />}
    {fieldOps && <UpcomingAssignments assignments={data.assignments} checkIns={data.checkIns} staff={visibleStaff} availability={data.availability} onStaffAssignment={staffAssignment} />}
    {data.caller.role === "admin" && <RoleManager accessToken={session.access_token} />}
    {editingCell && <AvailabilityModal staff={data.staff.find((entry) => entry.id === editingCell.contactId)} date={editingCell.date} status={availabilityStatus} location={availabilityLocation} onStatus={setAvailabilityStatus} onLocation={setAvailabilityLocation} onClose={() => setEditingCell(null)} onSave={saveAvailability} saving={saving} />}
  </main>;
}

function Login({ onLoggedIn }: { onLoggedIn: () => void }) { const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); return <main className="grid min-h-screen place-items-center bg-slate-950 p-5 text-white"><form onSubmit={async (event) => { event.preventDefault(); setError(""); const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) setError(error.message); else onLoggedIn(); }} className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6"><h1 className="text-xl font-bold">MS NOW Field Operations</h1><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" className="mt-5 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"/><input required type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"/>{error && <div className="mt-3 text-sm text-rose-300">{error}</div>}<button className="mt-4 w-full rounded-lg bg-emerald-700 p-3 font-semibold">Log In</button></form></main>; }

function AdminViewPicker({ role, contactId, contacts, onRoleChange, onContactChange }: { role: PortalRole; contactId: string; contacts: Contact[]; onRoleChange: (role: PortalRole) => void; onContactChange: (id: string) => void }) {
  const isIndividual = ["producer", "reporter", "staff_photog"].includes(role);
  const eligible = contacts.filter((contact) => role === "producer" ? contact.role_type === "producer" : role === "reporter" ? contact.role_type === "reporter" : contact.role_type === "photog" && contact.staff_or_freelance === "staff");
  return <div className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-700/70 bg-violet-950/30 p-1.5"><span className="px-1 text-xs font-semibold text-violet-200">View as</span><select value={role} onChange={(event) => onRoleChange(event.target.value as PortalRole)} className="rounded bg-slate-800 px-2 py-1.5 text-xs"><option value="admin">Admin / Field Ops</option><option value="logistics">Logistics</option><option value="desk">Desk</option><option value="field_ops">Field Ops</option><option value="dc_field_ops">DC Field Ops</option><option value="west_coast_field_ops">West Coast Field Ops</option><option value="producer">Producer</option><option value="reporter">Reporter</option><option value="staff_photog">Staff Photog</option></select>{isIndividual && <select value={contactId} onChange={(event) => onContactChange(event.target.value)} className="max-w-48 rounded bg-slate-800 px-2 py-1.5 text-xs"><option value="">Select person…</option>{eligible.map((contact) => <option key={contact.id} value={contact.id}>{contact.full_name}</option>)}</select>}</div>;
}

function AvailabilityModal({ staff, date, status, location, onStatus, onLocation, onClose, onSave, saving }: { staff?: Contact; date: string; status: string; location: string; onStatus: (value: string) => void; onLocation: (value: string) => void; onClose: () => void; onSave: () => void; saving: boolean }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4"><div className="w-full max-w-md rounded-2xl border border-slate-600 bg-slate-900 p-5"><h2 className="font-bold">{staff?.full_name} · {dayName.format(new Date(`${date}T12:00:00Z`))}</h2><label className="mt-4 block text-xs text-slate-400">Availability</label><select value={status} onChange={(event) => onStatus(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"><option value="available">Available</option><option value="working">Working / assigned</option><option value="traveling">Traveling</option><option value="unavailable">Unavailable</option><option value="off">Off</option></select><label className="mt-4 block text-xs text-slate-400">Effective location for this day</label><input value={location} onChange={(event) => onLocation(event.target.value)} placeholder="Home base, Miami, FL, etc." className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"/><div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className="rounded-lg bg-slate-700 px-3 py-2">Cancel</button><button disabled={saving} onClick={onSave} className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold disabled:opacity-50">{saving ? "Saving…" : "Save"}</button></div></div></div>; }

function IndividualDashboard({ caller, assignments, checkIns, notifications, onCheckIn, canCheckIn }: { caller: Caller; assignments: Assignment[]; checkIns: CheckIn[]; notifications: Notification[]; onCheckIn: (assignmentId: string) => void; canCheckIn: boolean }) { const today = iso(new Date()); const todayAssignments = assignments.filter((assignment) => assignment.coverage_date === today); return <>{notifications.length > 0 && <section className="mb-4 rounded-2xl border border-emerald-800/60 bg-emerald-950/20 p-4"><div className="mb-2 text-sm font-bold text-emerald-200">Field updates</div><div className="space-y-2">{notifications.slice(0, 3).map((notification) => <div key={notification.id} className="text-sm"><span className="font-semibold">{notification.title}</span>{notification.body ? ` — ${notification.body}` : ""}</div>)}</div></section>}<section className="rounded-2xl border border-slate-700 bg-slate-900 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-bold">My assignments</h1><p className="text-sm text-slate-400">Your current field schedule and shoot-day information.</p></div>{["producer", "reporter"].includes(caller.role) && <a href="/?v2=request" className="rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold">Request a Crew</a>}</div></section>{!caller.contactId && <div className="mt-4 rounded-xl border border-amber-800/70 bg-amber-950/30 p-3 text-sm text-amber-100">Choose a person in the admin View as control to preview this portal.</div>}{todayAssignments.length > 0 && <section className="mt-4"><h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-cyan-200">Today</h2><div className="grid gap-3">{todayAssignments.map((assignment) => <ShootCard key={assignment.id} assignment={assignment} caller={caller} checkedIn={checkIns.some((checkIn) => checkIn.assignment_id === assignment.id && checkIn.contact_id === caller.contactId)} onCheckIn={onCheckIn} canCheckIn={canCheckIn} />)}</div></section>}<section className="mt-4"><h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-300">Upcoming</h2><div className="grid gap-3">{assignments.filter((assignment) => assignment.coverage_date && assignment.coverage_date >= today).map((assignment) => <ShootCard key={assignment.id} assignment={assignment} caller={caller} checkedIn={checkIns.some((checkIn) => checkIn.assignment_id === assignment.id && checkIn.contact_id === caller.contactId)} onCheckIn={onCheckIn} canCheckIn={canCheckIn} />)}</div></section></>; }
function ShootCard({ assignment, caller, checkedIn, onCheckIn, canCheckIn }: { assignment: Assignment; caller: Caller; checkedIn: boolean; onCheckIn: (id: string) => void; canCheckIn: boolean }) { const isPhotog = caller.role === "staff_photog"; const rems = assignment.special_payload?.rem_feeds || (assignment.rem_id ? [{ rem_id: assignment.rem_id, rem_url: assignment.rem_url }] : []); return <article className="rounded-2xl border border-slate-700 bg-slate-900 p-4"><div className="flex items-start justify-between gap-3"><div><div className="font-bold">{assignment.title}</div><div className="mt-1 text-sm text-slate-400">{dayName.format(new Date(`${assignment.coverage_date}T12:00:00Z`))} · {[assignment.location_label || null, assignment.city, assignment.state].filter(Boolean).join(" — ")}</div></div>{canCheckIn && assignment.coverage_date === iso(new Date()) && <button disabled={checkedIn} onClick={() => onCheckIn(assignment.id)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${checkedIn ? "bg-slate-700 text-slate-300" : "bg-emerald-700"}`}>{checkedIn ? "Checked In" : "Check In"}</button>}</div><div className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><div><span className="text-slate-400">Live ready:</span> {assignment.live_ready_time_et || assignment.roll_time_et || "TBD"} ET</div><div><span className="text-slate-400">Transmission:</span> {assignment.transmission_type || "TBD"}</div>{rems.length > 0 && <div className="sm:col-span-2"><span className="text-slate-400">REM:</span> {rems.map((rem: any) => rem.rem_id).filter(Boolean).join(", ") || "Assigned"}</div>}</div><div className="mt-4 border-t border-slate-800 pt-3 text-sm"><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Crew</div>{assignment.assignment_personnel?.map((person) => <div key={person.id}>{person.role === "reporter" ? "Talent" : person.role[0]?.toUpperCase() + person.role.slice(1)}: {person.contacts?.full_name || "TBD"}{person.contacts?.phone ? ` · ${person.contacts.phone}` : ""}</div>)}</div>{isPhotog && <div className="mt-4 rounded-lg bg-cyan-950/40 p-3 text-sm text-cyan-100"><div className="font-semibold">Transmission & ingest</div><div className="mt-1">Transmission: 201-735-4300 · Ingest: 201-735-3333</div></div>}</article>; }
function UpcomingAssignments({ assignments, checkIns, staff, availability, onStaffAssignment }: { assignments: Assignment[]; checkIns: CheckIn[]; staff: Contact[]; availability: Availability[]; onStaffAssignment: (assignmentId: string, contactId: string) => void }) { return <section className="mt-5"><h2 className="mb-2 text-lg font-bold">Shoot calendar</h2><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{assignments.map((assignment) => <article key={assignment.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3"><div className="font-semibold">{assignment.title}</div><div className="mt-1 text-sm text-slate-400">{assignment.coverage_date} · {[assignment.city, assignment.state].filter(Boolean).join(", ")}</div><div className="mt-2 text-xs text-slate-300">{assignment.assignment_personnel?.map((person) => person.contacts?.full_name).filter(Boolean).join(" · ") || "Crew pending"}</div><StaffAssignmentPicker assignment={assignment} staff={staff} availability={availability} onAssign={onStaffAssignment} />{checkIns.filter((checkIn) => checkIn.assignment_id === assignment.id).length > 0 && <div className="mt-2 text-xs text-emerald-300">{checkIns.filter((checkIn) => checkIn.assignment_id === assignment.id).length} checked in</div>}</article>)}</div></section>; }
function StaffAssignmentPicker({ assignment, staff, availability, onAssign }: { assignment: Assignment; staff: Contact[]; availability: Availability[]; onAssign: (assignmentId: string, contactId: string) => void }) { const [contactId, setContactId] = useState(""); const assigned = new Set(assignment.assignment_personnel?.filter((person) => person.role === "photog").map((person) => person.contact_id) || []); const recommended = staff.filter((candidate) => !assigned.has(candidate.id)).map((candidate) => { const override = availability.find((entry) => entry.contact_id === candidate.id && entry.availability_date === assignment.coverage_date); const miles = milesBetween(override?.effective_latitude ?? candidate.latitude, override?.effective_longitude ?? candidate.longitude, assignment.latitude, assignment.longitude); return { candidate, override, miles }; }).sort((a, b) => { const availabilityRank = (entry?: Availability) => entry?.status === "unavailable" || entry?.status === "off" ? 2 : entry?.status === "working" ? 1 : 0; return availabilityRank(a.override) - availabilityRank(b.override) || (a.miles ?? Number.MAX_SAFE_INTEGER) - (b.miles ?? Number.MAX_SAFE_INTEGER); }); return <div className="mt-3 border-t border-slate-800 pt-3"><div className="mb-1 text-xs text-slate-400">Recommended from current availability and effective location</div><div className="flex gap-2"><select value={contactId} onChange={(event) => setContactId(event.target.value)} className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs"><option value="">Assign staff photog…</option>{recommended.map(({ candidate, override, miles }) => <option key={candidate.id} value={candidate.id}>{candidate.full_name} · {override?.status === "unavailable" || override?.status === "off" ? "Unavailable · " : ""}{estimatedTravel(miles)}</option>)}</select><button disabled={!contactId} onClick={() => onAssign(assignment.id, contactId)} className="rounded bg-cyan-700 px-2 py-1 text-xs font-semibold disabled:opacity-50">Staff</button></div></div>; }

function RoleManager({ accessToken }: { accessToken: string }) {
  const [open, setOpen] = useState(false); const [rows, setRows] = useState<any[]>([]); const [contacts, setContacts] = useState<any[]>([]); const [error, setError] = useState("");
  const load = async () => { try { const response = await fetch("/api/v2/user-role", { headers: { Authorization: `Bearer ${accessToken}` } }); const payload = await response.json(); if (!response.ok) throw new Error(payload?.error || "Could not load users."); setRows(payload.users || []); setContacts(payload.contacts || []); } catch (err: any) { setError(err?.message || "Could not load users."); } };
  const update = async (row: any, patch: any) => { try { const response = await fetch("/api/v2/user-role", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ userId: row.user_id, portalRole: patch.portal_role ?? row.portal_role ?? row.user_type, regionScope: patch.region_scope ?? row.region_scope, contactId: patch.contact_id ?? row.contact_id }) }); const payload = await response.json(); if (!response.ok) throw new Error(payload?.error || "Could not update user."); setRows((current) => current.map((candidate) => candidate.user_id === row.user_id ? { ...candidate, ...patch } : candidate)); } catch (err: any) { window.alert(err?.message || "Could not update user."); } };
  return <section className="mt-5 rounded-2xl border border-slate-700 bg-slate-900 p-4"><div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">V2 view access</h2><p className="text-sm text-slate-400">Link each person’s login to their contact record so their portal only shows their own shoots.</p></div><button onClick={() => { setOpen((value) => !value); if (!open) load(); }} className="rounded bg-slate-700 px-3 py-2 text-sm">{open ? "Close" : "Manage"}</button></div>{open && <>{error && <div className="mt-3 text-sm text-rose-300">{error}</div>}<div className="mt-4 overflow-x-auto"><table className="min-w-[780px] w-full text-left text-sm"><thead className="text-xs uppercase text-slate-400"><tr><th className="p-2">User</th><th className="p-2">V2 view</th><th className="p-2">Regional scope</th><th className="p-2">Contact link</th></tr></thead><tbody>{rows.map((row) => <tr key={row.user_id} className="border-t border-slate-800"><td className="p-2"><div>{row.display_name || row.email}</div><div className="text-xs text-slate-500">{row.email}</div></td><td className="p-2"><select value={row.portal_role || row.user_type || "desk"} onChange={(event) => update(row, { portal_role: event.target.value })} className="rounded border border-slate-700 bg-slate-800 p-2">{["admin", "logistics", "desk", "field_ops", "dc_field_ops", "west_coast_field_ops", "producer", "reporter", "staff_photog"].map((role) => <option key={role} value={role}>{friendlyRole(role as PortalRole)}</option>)}</select></td><td className="p-2"><select value={row.region_scope || ""} onChange={(event) => update(row, { region_scope: event.target.value || null })} className="rounded border border-slate-700 bg-slate-800 p-2"><option value="">—</option><option value="all">All</option><option value="dc">DC</option><option value="west_coast">West Coast</option></select></td><td className="p-2"><select value={row.contact_id || ""} onChange={(event) => update(row, { contact_id: event.target.value || null })} className="max-w-64 rounded border border-slate-700 bg-slate-800 p-2"><option value="">Not linked</option>{contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.full_name} · {contact.role_type}</option>)}</select></td></tr>)}</tbody></table></div></>}</section>;
}
