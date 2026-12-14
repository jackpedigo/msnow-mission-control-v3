"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { supabase } from "../../lib/supabase";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";

type PortalRole = "admin" | "logistics" | "desk" | "field_ops" | "dc_field_ops" | "west_coast_field_ops" | "producer" | "reporter" | "staff_photog";
type Caller = { userId: string; email: string; displayName: string; role: PortalRole; regionScope: "all" | "dc" | "west_coast" | null; contactId: string | null };
type Contact = { id: string; full_name: string; role_type?: string | null; staff_or_freelance?: string | null; phone?: string | null; email?: string | null; base_city?: string | null; base_state?: string | null; field_ops_region?: string | null; latitude?: number | null; longitude?: number | null };
type Personnel = { id: string; role: string; contact_id: string; contacts?: Contact | null };
type Assignment = { id: string; title: string; coverage_date?: string | null; location_label?: string | null; city?: string | null; state?: string | null; latitude?: number | null; longitude?: number | null; live_ready_time_et?: string | null; roll_time_et?: string | null; transmission_type?: string | null; rem_id?: string | null; special_payload?: any; assignment_personnel?: Personnel[]; status?: string | null; work_order_number?: string | null; notes?: string | null; shoot_details?: string | null };
type Availability = { id: string; contact_id: string; availability_date: string; status: string; effective_location_label?: string | null; effective_latitude?: number | null; effective_longitude?: number | null };
type CheckIn = { assignment_id: string; contact_id: string; checked_in_at: string };
type Notification = { id: string; title: string; body?: string | null };
type Bootstrap = { caller: Caller; assignments: Assignment[]; requests?: Assignment[]; staff: Contact[]; availability: Availability[]; checkIns: CheckIn[]; notifications: Notification[]; portalContacts?: Contact[] };
type GeoResult = { label: string; latitude: number; longitude: number };

const ET = "America/New_York";
const dayTitle = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: ET });
const monthTitle = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: ET });
const iso = (date: Date) => date.toISOString().slice(0, 10);
const plusDays = (date: Date, amount: number) => new Date(date.getTime() + amount * 86_400_000);
const monday = (date: Date) => plusDays(date, -((date.getDay() + 6) % 7));
const roleName = (role: PortalRole) => ({ admin: "Admin", logistics: "Logistics", desk: "Desk", field_ops: "Field Ops", dc_field_ops: "DC Field Ops", west_coast_field_ops: "West Coast Field Ops", producer: "Producer", reporter: "Reporter", staff_photog: "Staff Photog" }[role]);

function homeBase(person: Contact) {
  const city = String(person.base_city || "").toLowerCase();
  const state = String(person.base_state || "").toUpperCase();
  if (city.includes("london") || state === "UK" || state === "GB") return "London, UK";
  if (city.includes("san francisco") || city === "sf") return "San Francisco, CA";
  if (state === "CA" || city.includes("los angeles")) return "Los Angeles, CA";
  if (state === "IL" || city.includes("chicago")) return "Chicago, IL";
  if (state === "TX" || city.includes("houston")) return "Houston, TX";
  if (["DC", "MD", "VA"].includes(state) || city.includes("washington")) return "Washington, DC";
  return "Englewood Cliffs, NJ";
}

function assignmentTime(assignment: Assignment) {
  return assignment.live_ready_time_et ? `${assignment.live_ready_time_et.slice(0, 5)} ET` : assignment.roll_time_et ? `${assignment.roll_time_et.slice(0, 5)} ET` : "Time TBD";
}

export default function OperationsPage() {
  const [session, setSession] = useState<any>(null);
  const [data, setData] = useState<Bootstrap | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState(() => monday(new Date()));
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [availabilityCell, setAvailabilityCell] = useState<{ staff: Contact; date: string } | null>(null);
  const [adminRole, setAdminRole] = useState<PortalRole>("admin");
  const [adminContactId, setAdminContactId] = useState("");
  const [portalCrewRequestOpen, setPortalCrewRequestOpen] = useState(false);

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => iso(plusDays(weekStart, index))), [weekStart]);
  const reload = useCallback(async (activeSession = session) => {
    if (!activeSession?.access_token) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/v2/bootstrap?start=${days[0]}&end=${days[6]}`, { headers: { Authorization: `Bearer ${activeSession.access_token}` } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Unable to load Field Operations.");
      setData(payload);
    } catch (cause: any) { setError(cause?.message || "Unable to load Field Operations."); }
    finally { setLoading(false); }
  }, [days, session]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: result }) => setSession(result.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (session) reload(session); else setLoading(false); }, [session, reload]);
  useEffect(() => {
    if (["field_ops", "dc_field_ops", "west_coast_field_ops"].includes(data?.caller.role || "")) {
      window.location.replace("/?view=fieldops");
    }
  }, [data?.caller.role]);
  useEffect(() => {
    const open = () => setPortalCrewRequestOpen(true);
    window.addEventListener("mission-control:crew-request", open);
    return () => window.removeEventListener("mission-control:crew-request", open);
  }, []);

  if (!session) return <Login />;
  if (loading) return <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-300">Loading…</main>;
  if (error || !data) return <main className="grid min-h-screen place-items-center bg-slate-950 p-6 text-white"><section className="w-full max-w-md rounded-2xl border border-rose-900 bg-slate-900 p-5"><h1 className="font-semibold text-rose-200">Field Operations could not load</h1><p className="mt-2 text-sm text-slate-300">{error}</p><button onClick={() => reload()} className="mt-4 rounded-lg bg-slate-700 px-3 py-2 text-sm">Try again</button></section></main>;

  const actualAdmin = data.caller.role === "admin";
  const viewingRole = actualAdmin ? adminRole : data.caller.role;
  const viewingContactId = actualAdmin && ["producer", "reporter", "staff_photog"].includes(viewingRole) ? adminContactId : data.caller.contactId || "";
  const fieldOps = ["admin", "logistics", "field_ops", "dc_field_ops", "west_coast_field_ops"].includes(viewingRole);
  const staff = data.staff.filter((person) => {
    if (viewingRole === "dc_field_ops") return person.field_ops_region === "dc" || (!person.field_ops_region && ["DC", "MD", "VA"].includes(String(person.base_state || "").toUpperCase()));
    if (viewingRole === "west_coast_field_ops") return person.field_ops_region === "west_coast" || (!person.field_ops_region && ["CA", "OR", "WA", "NV", "AZ"].includes(String(person.base_state || "").toUpperCase()));
    return true;
  });
  const individualAssignments = viewingContactId ? data.assignments.filter((assignment) => assignment.assignment_personnel?.some((person) => person.contact_id === viewingContactId)) : [];

  return <main className="min-h-screen bg-slate-950 p-3 text-white sm:p-5">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3">
      <div><h1 className="text-lg font-bold">MS NOW Field Operations</h1><p className="text-xs text-slate-400">{roleName(viewingRole)}</p></div>
      <div className="flex flex-wrap items-center gap-2">
        {actualAdmin && <ViewAs role={adminRole} contactId={adminContactId} contacts={data.portalContacts || []} onRole={(role) => { if (role === "logistics") { window.location.assign("/"); return; } if (role === "desk") { window.location.assign("/?view=desk"); return; } setAdminRole(role); if (!["producer", "reporter", "staff_photog"].includes(role)) setAdminContactId(""); }} onContact={setAdminContactId} />}
        <a href="/" className="rounded-lg bg-slate-700 px-3 py-2 text-sm">Mission Control</a><button onClick={() => supabase.auth.signOut()} className="rounded-lg bg-slate-700 px-3 py-2 text-sm">Log out</button>
      </div>
    </header>
    {fieldOps ? <FieldOpsCalendar data={data} days={days} weekStart={weekStart} setWeekStart={setWeekStart} onOpenAssignment={setSelectedAssignment} /> : <IndividualPortal role={viewingRole} contactId={viewingContactId} assignments={individualAssignments} checkIns={data.checkIns} session={session} reload={reload} />}
    {portalCrewRequestOpen && <PortalCrewRequestOverlay onClose={() => setPortalCrewRequestOpen(false)} onSaved={reload} />}
    {selectedAssignment && <AssignmentDetails assignment={selectedAssignment} checkIns={data.checkIns} onClose={() => setSelectedAssignment(null)} />}
    {availabilityCell && <AvailabilityModal staff={availabilityCell.staff} date={availabilityCell.date} entry={data.availability.find((item) => item.contact_id === availabilityCell.staff.id && item.availability_date === availabilityCell.date)} session={session} onClose={() => setAvailabilityCell(null)} onSaved={async () => { setAvailabilityCell(null); await reload(); }} />}
  </main>;
}

function Login() { const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); return <main className="grid min-h-screen place-items-center bg-slate-950 p-5 text-white"><form onSubmit={async (event) => { event.preventDefault(); setError(""); const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) setError(error.message); }} className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6"><h1 className="text-xl font-bold">MS NOW Field Operations</h1><input required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" type="email" className="mt-5 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"/><input required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" type="password" className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"/>{error && <p className="mt-3 text-sm text-rose-300">{error}</p>}<button className="mt-4 w-full rounded-lg bg-emerald-700 p-3 font-semibold">Log in</button></form></main>; }

function ViewAs({ role, contactId, contacts, onRole, onContact }: { role: PortalRole; contactId: string; contacts: Contact[]; onRole: (role: PortalRole) => void; onContact: (id: string) => void }) { const individual = ["producer", "reporter", "staff_photog"].includes(role); const eligible = contacts.filter((person) => role === "staff_photog" ? person.role_type === "photog" && person.staff_or_freelance === "staff" : person.role_type === role); return <div className="flex flex-wrap items-center gap-2 rounded-lg border border-violet-700/70 bg-violet-950/30 p-1.5"><span className="px-1 text-xs font-semibold text-violet-200">View as</span><select value={role} onChange={(event) => onRole(event.target.value as PortalRole)} className="rounded bg-slate-800 px-2 py-1.5 text-xs"><option value="admin">Field Ops</option><option value="dc_field_ops">DC Field Ops</option><option value="west_coast_field_ops">West Coast Field Ops</option><option value="logistics">Logistics</option><option value="desk">Desk</option><option value="producer">Producer</option><option value="reporter">Reporter</option><option value="staff_photog">Staff Photog</option></select>{individual && <select value={contactId} onChange={(event) => onContact(event.target.value)} className="max-w-52 rounded bg-slate-800 px-2 py-1.5 text-xs"><option value="">Choose person</option>{eligible.map((person) => <option key={person.id} value={person.id}>{person.full_name}</option>)}</select>}</div>; }

function PhotogSchedule({ data, staff, days, weekStart, setWeekStart, onOpenAssignment, onEditAvailability }: { data: Bootstrap; staff: Contact[]; days: string[]; weekStart: Date; setWeekStart: (date: Date) => void; onOpenAssignment: (assignment: Assignment) => void; onEditAvailability: (cell: { staff: Contact; date: string }) => void }) {
  const [selectedId, setSelectedId] = useState("");
  const selected = staff.find((person) => person.id === selectedId) || staff[0];
  const availabilityFor = (personId: string, date: string) => data.availability.find((item) => item.contact_id === personId && item.availability_date === date);
  const shootFor = (personId: string, date: string) => data.assignments.find((assignment) => assignment.coverage_date === date && assignment.assignment_personnel?.some((person) => person.contact_id === personId));
  const todayRems = data.assignments.filter((assignment) => assignment.coverage_date === iso(new Date()) && assignment.rem_id);
  const label = (person: Contact, date: string) => {
    const shoot = shootFor(person.id, date);
    const status = availabilityFor(person.id, date)?.status;
    return shoot ? shoot.title : status === "working" ? "Working" : status === "traveling" ? "Traveling" : ["unavailable", "off"].includes(status || "") ? "Unavailable" : "Available";
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(380px,0.9fr)_minmax(0,1.5fr)]">
      <aside className="space-y-4">
        <OpsMap staff={staff} assignments={data.assignments} availability={data.availability} />
        <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4"><h2 className="font-bold">Today’s REMs</h2>{todayRems.length ? <div className="mt-3 space-y-2">{todayRems.map((assignment) => <button key={assignment.id} onClick={() => onOpenAssignment(assignment)} className="block w-full rounded-lg bg-slate-950 px-3 py-2 text-left text-sm"><b>REM {assignment.rem_id}</b><span className="block text-xs text-slate-400">{assignment.title}</span></button>)}</div> : <p className="mt-2 text-sm text-slate-400">No REMs assigned today.</p>}</section>
      </aside>
      <section className="space-y-4">
        <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-2"><div><h2 className="text-xl font-bold">Photog schedule</h2><p className="text-sm text-slate-400">Set each photog’s work status one day at a time.</p></div><div className="flex gap-2"><button onClick={() => setWeekStart(plusDays(weekStart, -7))} className="rounded bg-slate-800 px-3 py-2">←</button><button onClick={() => setWeekStart(monday(new Date()))} className="rounded bg-slate-800 px-3 py-2 text-sm">This week</button><button onClick={() => setWeekStart(plusDays(weekStart, 7))} className="rounded bg-slate-800 px-3 py-2">→</button></div></div>
          <select value={selected?.id || ""} onChange={(event) => setSelectedId(event.target.value)} className="mt-4 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"><option value="">Select photog</option>{staff.map((person) => <option key={person.id} value={person.id}>{person.full_name} — {homeBase(person)}</option>)}</select>
          {selected && <div className="mt-3 grid gap-2 md:grid-cols-7">{days.map((date) => <button key={date} onClick={() => onEditAvailability({ staff: selected, date })} className="rounded-xl border border-slate-700 bg-slate-950 p-3 text-left"><b className="text-xs">{dayTitle.format(new Date(`${date}T12:00:00Z`))}</b><span className="mt-2 block text-sm">{label(selected, date)}</span><span className="mt-1 block text-[11px] text-slate-400">{availabilityFor(selected.id, date)?.effective_location_label || homeBase(selected)}</span></button>)}</div>}
        </section>
        <section className="overflow-x-auto rounded-2xl border border-slate-700 bg-slate-900"><div className="border-b border-slate-700 px-4 py-3 font-bold">Available photogs</div><table className="min-w-[900px] w-full text-left text-sm"><thead className="bg-slate-800 text-xs text-slate-400"><tr><th className="sticky left-0 bg-slate-800 p-3">Photog</th>{days.map((date) => <th key={date} className="p-3">{dayTitle.format(new Date(`${date}T12:00:00Z`))}</th>)}</tr></thead><tbody>{staff.map((person) => <tr key={person.id} className="border-t border-slate-800"><td className="sticky left-0 bg-slate-900 p-3 font-semibold">{person.full_name}<span className="block text-xs font-normal text-slate-400">{homeBase(person)}</span></td>{days.map((date) => <td key={date} className="p-2"><button onClick={() => onEditAvailability({ staff: person, date })} className="w-full rounded bg-slate-800 px-2 py-2 text-left text-xs">{label(person, date)}</button></td>)}</tr>)}</tbody></table></section>
        <section><h2 className="mb-2 text-lg font-bold">Assignments</h2><div className="grid gap-3 md:grid-cols-2">{data.assignments.map((assignment) => <button key={assignment.id} onClick={() => onOpenAssignment(assignment)} className="rounded-xl border border-slate-700 bg-slate-900 p-3 text-left"><b className="text-xs text-cyan-300">{assignment.coverage_date} · {assignmentTime(assignment)}</b><span className="mt-1 block font-semibold">{assignment.title}</span><span className="mt-1 block text-sm text-slate-400">{[assignment.city, assignment.state].filter(Boolean).join(", ") || assignment.location_label}</span></button>)}</div></section>
      </section>
    </div>
  );
}

function AssignmentDetails({ assignment, checkIns, onClose }: { assignment: Assignment; checkIns: CheckIn[]; onClose: () => void }) {
  const arrivals = checkIns.filter((entry) => entry.assignment_id === assignment.id).map((entry) => assignment.assignment_personnel?.find((person) => person.contact_id === entry.contact_id)?.contacts?.full_name).filter(Boolean).join(" · ");
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4"><section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-600 bg-slate-900 p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{assignment.title}</h2><p className="mt-1 text-sm text-slate-400">{assignment.coverage_date} · {assignmentTime(assignment)} · {[assignment.location_label, assignment.city, assignment.state].filter(Boolean).join(" — ")}</p></div><button onClick={onClose} className="text-slate-300">Close</button></div>{arrivals && <div className="mt-4 rounded-lg bg-emerald-950/60 px-3 py-2 text-sm font-semibold text-emerald-200">On scene: {arrivals}</div>}<div className="mt-4 border-t border-slate-800 pt-3"><div className="text-xs font-bold uppercase tracking-wide text-slate-400">Crew</div><div className="mt-2 space-y-1 text-sm">{assignment.assignment_personnel?.map((person) => <div key={person.id}>{person.role === "reporter" ? "Talent" : person.role[0]?.toUpperCase() + person.role.slice(1)}: {person.contacts?.full_name || "TBD"}{person.contacts?.phone ? ` · ${person.contacts.phone}` : ""}</div>)}</div></div><div className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><div><span className="text-slate-400">Transmission:</span> {assignment.transmission_type || "TBD"}</div>{assignment.rem_id && <div><span className="text-slate-400">REM:</span> {assignment.rem_id}</div>}</div>{assignment.shoot_details && <div className="mt-4 border-t border-slate-800 pt-3"><div className="text-xs font-bold uppercase tracking-wide text-slate-400">Shoot details</div><p className="mt-1 whitespace-pre-wrap text-sm">{assignment.shoot_details}</p></div>}{assignment.notes && <div className="mt-4 border-t border-slate-800 pt-3"><div className="text-xs font-bold uppercase tracking-wide text-slate-400">Notes</div><p className="mt-1 whitespace-pre-wrap text-sm">{assignment.notes}</p></div>}<div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className="rounded-lg bg-slate-700 px-3 py-2">Close</button><button onClick={() => { window.location.assign(`/?edit=${assignment.id}`); }} className="rounded-lg bg-cyan-700 px-3 py-2 font-semibold">Edit</button></div></section></div>;
}

function FieldOps({ data, staff, days, weekStart, setWeekStart, session, reload, onOpenAssignment, onEditAvailability }: { data: Bootstrap; staff: Contact[]; days: string[]; weekStart: Date; setWeekStart: (date: Date) => void; session: any; reload: () => Promise<void>; onOpenAssignment: (assignment: Assignment) => void; onEditAvailability: (cell: { staff: Contact; date: string }) => void }) {
  const availabilityFor = (id: string, date: string) => data.availability.find((item) => item.contact_id === id && item.availability_date === date);
  const assigned = (id: string, date: string) => data.assignments.some((assignment) => assignment.coverage_date === date && assignment.assignment_personnel?.some((person) => person.contact_id === id));
  const outstanding = uniqueRequests(data.requests || []);
  const arrivals = (assignment: Assignment) => data.checkIns.filter((entry) => entry.assignment_id === assignment.id).map((entry) => assignment.assignment_personnel?.find((person) => person.contact_id === entry.contact_id)?.contacts?.full_name).filter(Boolean).join(" · ");
  return <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
    <aside className="space-y-4"><section className="rounded-2xl border border-slate-700 bg-slate-900 p-4"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Incoming requests</h2><span className="rounded bg-cyan-900 px-2 py-0.5 text-xs">{outstanding.length}</span></div>{outstanding.length ? <div className="space-y-2">{outstanding.map((request) => <button key={request.id} onClick={() => onOpenAssignment(request)} className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-left hover:border-cyan-600"><div className="font-semibold">{request.title}</div><div className="mt-1 text-xs text-slate-400">{request.coverage_date} · {assignmentTime(request)}</div><div className="mt-1 text-xs text-slate-300">{[request.city, request.state].filter(Boolean).join(", ") || request.location_label || "Location TBD"}</div>{request.special_payload?.request_firmness === "tentative" && <span className="mt-2 inline-block rounded bg-amber-800 px-1.5 py-0.5 text-[10px] font-bold">TENTATIVE</span>}</button>)}</div> : <p className="text-sm text-slate-400">No incoming requests.</p>}</section><OpsMap staff={staff} assignments={data.assignments} availability={data.availability} /></aside>
    <section className="min-w-0"><div className="mb-3 flex items-center justify-between"><div><h2 className="text-xl font-bold">Crew calendar</h2><p className="text-sm text-slate-400">Available staff are at the top of each day. Shoots are listed below.</p></div><div className="flex gap-2"><button onClick={() => setWeekStart(plusDays(weekStart, -7))} className="rounded-lg bg-slate-800 px-3 py-2">←</button><button onClick={() => setWeekStart(monday(new Date()))} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">This week</button><button onClick={() => setWeekStart(plusDays(weekStart, 7))} className="rounded-lg bg-slate-800 px-3 py-2">→</button></div></div><div className="overflow-x-auto rounded-2xl border border-slate-700 bg-slate-900"><div className="grid min-w-[980px] grid-cols-7 divide-x divide-slate-700">{days.map((date) => { const dayAssignments = data.assignments.filter((assignment) => assignment.coverage_date === date); const available = staff.filter((person) => { const entry = availabilityFor(person.id, date); return !assigned(person.id, date) && !["unavailable", "off"].includes(entry?.status || "available"); }); return <div key={date} className="min-h-[560px] p-2"><div className="border-b border-slate-700 pb-2 font-semibold">{dayTitle.format(new Date(`${date}T12:00:00Z`))}</div><div className="mt-2"><div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-emerald-300">Available</div><div className="flex flex-wrap gap-1">{available.map((person) => <button key={person.id} title={`Set location · ${homeBase(person)}`} onClick={() => onEditAvailability({ staff: person, date })} className="rounded bg-emerald-950 px-1.5 py-1 text-[11px] text-emerald-100 hover:bg-emerald-800">{person.full_name}</button>)}{available.length === 0 && <span className="text-xs text-slate-500">—</span>}</div></div><div className="mt-4"><div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-cyan-300">Schedule</div><div className="space-y-2">{dayAssignments.map((assignment) => <button key={assignment.id} onClick={() => onOpenAssignment(assignment)} className={`w-full rounded-lg border p-2 text-left ${assignment.status === "needs_crew" ? "border-amber-700 bg-amber-950/40" : "border-cyan-900 bg-cyan-950/30"}`}><div className="text-xs font-bold text-cyan-100">{assignmentTime(assignment)}</div><div className="mt-1 text-sm font-semibold leading-tight">{assignment.title}</div><div className="mt-1 text-xs text-slate-400">{[assignment.city, assignment.state].filter(Boolean).join(", ") || assignment.location_label}</div><div className="mt-1 text-xs text-slate-300">{assignment.assignment_personnel?.filter((person) => person.role === "photog").map((person) => person.contacts?.full_name).filter(Boolean).join(" · ") || "Crew needed"}</div></button>)}</div></div></div>; })}</div></div></section>
  </div>;
}

function uniqueRequests(rows: Assignment[]) { const seen = new Set<string>(); return rows.filter((row) => { const key = row.work_order_number || row.id; if (seen.has(key)) return false; seen.add(key); return true; }); }

function FieldOpsCalendar({ data, days, weekStart, setWeekStart, onOpenAssignment }: { data: Bootstrap; days: string[]; weekStart: Date; setWeekStart: (date: Date) => void; onOpenAssignment: (assignment: Assignment) => void }) {
  const requests = uniqueRequests(data.requests || []);
  const confirmed = data.assignments.filter((assignment) => assignment.status !== "needs_crew" && assignment.status !== "canceled");

  return <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
    <aside className="space-y-4">
      <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Incoming crew requests</h2><span className="rounded bg-cyan-900 px-2 py-0.5 text-xs">{requests.length}</span></div>
        {requests.length ? <div className="space-y-2">{requests.map((request) => <button key={request.id} type="button" onClick={() => onOpenAssignment(request)} className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-left hover:border-cyan-600"><div className="font-semibold">{request.title}</div><div className="mt-1 text-xs text-slate-400">{request.coverage_date} · {assignmentTime(request)}</div><div className="mt-1 text-xs text-slate-300">{[request.city, request.state].filter(Boolean).join(", ") || request.location_label || "Location TBD"}</div>{request.special_payload?.request_firmness === "tentative" && <span className="mt-2 inline-block rounded bg-amber-800 px-1.5 py-0.5 text-[10px] font-bold">TENTATIVE</span>}</button>)}</div> : <p className="text-sm text-slate-400">No incoming requests.</p>}
      </section>
    </aside>
    <section className="min-w-0 rounded-2xl border border-slate-700 bg-slate-900 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-bold">Confirmed shoots</h2><p className="text-sm text-slate-400">Click a shoot to review or edit it. Shoot emails stay in Logistics.</p></div><div className="flex gap-2"><button type="button" onClick={() => setWeekStart(plusDays(weekStart, -7))} className="rounded-lg bg-slate-800 px-3 py-2">←</button><button type="button" onClick={() => setWeekStart(monday(new Date()))} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">This week</button><button type="button" onClick={() => setWeekStart(plusDays(weekStart, 7))} className="rounded-lg bg-slate-800 px-3 py-2">→</button></div></div>
      <div className="overflow-x-auto"><div className="grid min-w-[980px] grid-cols-7 divide-x divide-slate-700 rounded-xl border border-slate-700">{days.map((date) => { const shoots = confirmed.filter((assignment) => assignment.coverage_date === date); return <div key={date} className="min-h-[520px] p-2"><div className="border-b border-slate-700 pb-2 font-semibold">{dayTitle.format(new Date(`${date}T12:00:00Z`))}</div><div className="mt-3 space-y-2">{shoots.map((assignment) => <button key={assignment.id} type="button" onClick={() => onOpenAssignment(assignment)} className="w-full rounded-xl border border-cyan-900 bg-cyan-950/30 p-3 text-left hover:border-cyan-500"><div className="text-xs font-bold text-cyan-100">{assignmentTime(assignment)}</div><div className="mt-1 text-sm font-semibold leading-tight">{assignment.title}</div><div className="mt-1 text-xs text-slate-400">{[assignment.city, assignment.state].filter(Boolean).join(", ") || assignment.location_label}</div><div className="mt-2 text-xs text-slate-300">{assignment.assignment_personnel?.filter((person) => person.role === "photog").map((person) => person.contacts?.full_name).filter(Boolean).join(" · ") || "Crew TBD"}</div></button>)}{shoots.length === 0 && <div className="py-6 text-center text-xs text-slate-600">—</div>}</div></div>; })}</div></div>
    </section>
  </div>;
}

function IndividualPortal({ role, contactId, assignments, checkIns, session, reload }: { role: PortalRole; contactId: string; assignments: Assignment[]; checkIns: CheckIn[]; session: any; reload: () => Promise<void> }) {
  const today = iso(new Date());
  const tomorrow = iso(plusDays(new Date(), 1));
  const priority = assignments.filter((assignment) => assignment.coverage_date === today || assignment.coverage_date === tomorrow);
  const canRequestCrew = role === "producer" || role === "reporter";

  return <>
    <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-bold">My schedule</h2><p className="text-sm text-slate-400">Today, tomorrow, and upcoming field assignments.</p></div>
        {canRequestCrew && <button type="button" onClick={() => window.dispatchEvent(new Event("mission-control:crew-request"))} className="rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold">Request a crew</button>}
      </div>
      {!contactId && <p className="mt-3 rounded-lg bg-amber-950/40 p-3 text-sm text-amber-100">Your login has not been linked to a contact yet.</p>}
    </section>
    {priority.length > 0 && <section className="mt-4 grid gap-3 lg:grid-cols-2">{priority.map((assignment) => <AssignmentCard key={assignment.id} assignment={assignment} role={role} checkedIn={checkIns.some((entry) => entry.assignment_id === assignment.id && entry.contact_id === contactId)} checkIns={checkIns} session={session} reload={reload} />)}</section>}
    <section className="mt-4"><OpsMap staff={[]} assignments={assignments} availability={[]} title="" /></section>
    <section className="mt-4"><h3 className="mb-2 font-bold">Calendar</h3><PersonalCalendar assignments={assignments} /></section>
  </>;
}

function PortalCrewRequestOverlay({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "mission-control-crew-request-closed") {
        onSaved().finally(onClose);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onClose, onSaved]);

  return <div className="fixed inset-0 z-[100] bg-black/70 p-3 sm:p-6">
    <div className="mx-auto h-full max-w-5xl overflow-hidden rounded-2xl border border-slate-600 bg-slate-950 shadow-2xl">
      <iframe title="Request a crew" src="/?v2=request&embed=1" className="h-full w-full border-0" />
    </div>
  </div>;
}

function AssignmentCard({ assignment, role, checkedIn, checkIns, session, reload }: { assignment: Assignment; role: PortalRole; checkedIn: boolean; checkIns: CheckIn[]; session: any; reload: () => Promise<void> }) {
  const today = assignment.coverage_date === iso(new Date());
  const checkIn = async () => {
    const response = await fetch("/api/v2/check-in", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ assignmentId: assignment.id }) });
    if (response.ok) await reload();
  };
  const isOnScene = (contactId: string) => checkIns.some((entry) => entry.assignment_id === assignment.id && entry.contact_id === contactId);

  return <article className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
    <div className="flex items-start justify-between gap-3"><div><div className="text-xs font-bold uppercase tracking-wide text-cyan-300">{today ? "Today" : "Tomorrow"}</div><h3 className="mt-1 font-bold">{assignment.title}</h3><p className="mt-1 text-sm text-slate-400">{assignmentTime(assignment)} · {[assignment.location_label, assignment.city, assignment.state].filter(Boolean).join(" — ")}</p></div>{today && <button disabled={checkedIn} onClick={checkIn} className={`rounded-lg px-3 py-2 text-sm font-semibold ${checkedIn ? "bg-slate-700 text-slate-300" : "bg-emerald-700"}`}>{checkedIn ? "Checked in" : "Check in"}</button>}</div>
    <div className="mt-3 space-y-1 border-t border-slate-800 pt-3 text-sm">
      {assignment.assignment_personnel?.map((person) => <div key={person.id} className="flex items-center gap-1.5">{isOnScene(person.contact_id) && <span aria-label="Checked in" className="text-base font-bold text-emerald-400">✓</span>}<span>{person.role === "reporter" ? "Talent" : person.role[0]?.toUpperCase() + person.role.slice(1)}: {person.contacts?.full_name || "TBD"}{person.contacts?.phone ? ` · ${person.contacts.phone}` : ""}</span></div>)}
      {assignment.rem_id && <div className="text-cyan-200">REM: {assignment.rem_id}</div>}
      {role === "staff_photog" && <div className="mt-2 text-cyan-200">Transmission: 201-735-4300 · Ingest: 201-735-3333</div>}
    </div>
  </article>;
}

function PersonalCalendar({ assignments }: { assignments: Assignment[] }) { const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1)); const first = new Date(month.getFullYear(), month.getMonth(), 1); const start = plusDays(first, -((first.getDay() + 6) % 7)); const days = Array.from({ length: 42 }, (_, index) => plusDays(start, index)); return <section className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900"><div className="flex items-center justify-between border-b border-slate-700 p-3"><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded bg-slate-800 px-3 py-1">←</button><h4 className="font-bold">{monthTitle.format(month)}</h4><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded bg-slate-800 px-3 py-1">→</button></div><div className="grid grid-cols-7 border-b border-slate-700 text-center text-xs font-semibold text-slate-400">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day} className="p-2">{day}</div>)}</div><div className="grid grid-cols-7">{days.map((date) => { const value = iso(date); const cards = assignments.filter((assignment) => assignment.coverage_date === value); return <div key={value} className={`min-h-28 border-b border-r border-slate-800 p-1.5 ${date.getMonth() === month.getMonth() ? "" : "bg-slate-950/50 text-slate-600"}`}><div className="mb-1 text-xs">{date.getDate()}</div>{cards.map((assignment) => <div key={assignment.id} className="mb-1 rounded bg-cyan-950 px-1.5 py-1 text-[10px] leading-tight text-cyan-100"><div className="font-bold">{assignmentTime(assignment)}</div>{assignment.title}</div>)}</div>; })}</div></section>; }

function StaffAssignmentModal({ assignment, staff, availability, session, onClose, onSaved }: { assignment: Assignment; staff: Contact[]; availability: Availability[]; session: any; onClose: () => void; onSaved: () => Promise<void> }) { const [contactId, setContactId] = useState(""); const [saving, setSaving] = useState(false); const assigned = new Set(assignment.assignment_personnel?.filter((person) => person.role === "photog").map((person) => person.contact_id) || []); const candidates = staff.filter((person) => !assigned.has(person.id)).sort((a, b) => { const aEntry = availability.find((entry) => entry.contact_id === a.id && entry.availability_date === assignment.coverage_date); const bEntry = availability.find((entry) => entry.contact_id === b.id && entry.availability_date === assignment.coverage_date); return ["unavailable", "off"].includes(aEntry?.status || "available") ? 1 : ["unavailable", "off"].includes(bEntry?.status || "available") ? -1 : a.full_name.localeCompare(b.full_name); }); const save = async () => { if (!contactId) return; setSaving(true); try { const response = await fetch("/api/v2/staff-assignment", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ assignmentId: assignment.id, contactId }) }); const payload = await response.json().catch(() => ({})); if (!response.ok) throw new Error(payload.error || "Could not assign staff."); await onSaved(); } catch (error: any) { window.alert(error?.message || "Could not assign staff."); } finally { setSaving(false); } }; return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4"><section className="w-full max-w-lg rounded-2xl border border-slate-600 bg-slate-900 p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{assignment.title}</h2><p className="text-sm text-slate-400">{assignment.coverage_date} · {assignmentTime(assignment)}</p></div><button onClick={onClose} className="text-slate-300">Close</button></div><div className="mt-4 rounded-xl bg-slate-950 p-3 text-sm"><div className="text-slate-400">Current photogs</div><div className="mt-1">{assignment.assignment_personnel?.filter((person) => person.role === "photog").map((person) => person.contacts?.full_name).filter(Boolean).join(" · ") || "None assigned"}</div></div><label className="mt-4 block text-sm font-semibold">Add staff photog</label><select value={contactId} onChange={(event) => setContactId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"><option value="">Choose a photog</option>{candidates.map((person) => { const entry = availability.find((item) => item.contact_id === person.id && item.availability_date === assignment.coverage_date); return <option key={person.id} value={person.id}>{person.full_name} — {entry?.effective_location_label || homeBase(person)}{["unavailable", "off"].includes(entry?.status || "") ? " (unavailable)" : ""}</option>; })}</select><div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className="rounded-lg bg-slate-700 px-3 py-2">Cancel</button><button disabled={!contactId || saving} onClick={save} className="rounded-lg bg-cyan-700 px-3 py-2 font-semibold disabled:opacity-50">{saving ? "Saving…" : "Add photog"}</button></div></section></div>; }

function AvailabilityModal({ staff, date, entry, session, onClose, onSaved }: { staff: Contact; date: string; entry?: Availability; session: any; onClose: () => void; onSaved: () => Promise<void> }) { const [status, setStatus] = useState(entry?.status || "available"); const [location, setLocation] = useState(entry?.effective_location_label || homeBase(staff)); const [geo, setGeo] = useState<GeoResult | null>(entry?.effective_latitude != null && entry?.effective_longitude != null ? { label: entry.effective_location_label || homeBase(staff), latitude: entry.effective_latitude, longitude: entry.effective_longitude } : null); const [saving, setSaving] = useState(false); const save = async () => { setSaving(true); try { const resolved = geo || await geocode(location); const response = await fetch("/api/v2/availability", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ contactId: staff.id, date, status, locationLabel: resolved?.label || location, latitude: resolved?.latitude, longitude: resolved?.longitude }) }); const payload = await response.json().catch(() => ({})); if (!response.ok) throw new Error(payload.error || "Could not save availability."); await onSaved(); } catch (error: any) { window.alert(error?.message || "Could not save availability."); } finally { setSaving(false); } }; return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4"><section className="w-full max-w-lg rounded-2xl border border-slate-600 bg-slate-900 p-5"><div className="flex items-start justify-between"><div><h2 className="text-lg font-bold">{staff.full_name}</h2><p className="text-sm text-slate-400">{dayTitle.format(new Date(`${date}T12:00:00Z`))}</p></div><button onClick={onClose} className="text-slate-300">Close</button></div><label className="mt-4 block text-sm font-semibold">Status</label><select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"><option value="available">Available</option><option value="traveling">Traveling</option><option value="working">Working</option><option value="unavailable">Unavailable</option><option value="off">Off</option></select><label className="mt-4 block text-sm font-semibold">Location</label><MapboxLocationInput value={location} onChange={(value) => { setLocation(value); setGeo(null); }} onPick={(result) => { setLocation(result.label); setGeo(result); }} /><p className="mt-2 text-xs text-slate-400">Default home base: {homeBase(staff)}</p><div className="mt-5 flex justify-end gap-2"><button onClick={onClose} className="rounded-lg bg-slate-700 px-3 py-2">Cancel</button><button disabled={saving} onClick={save} className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold disabled:opacity-50">{saving ? "Saving…" : "Save"}</button></div></section></div>; }

function MapboxLocationInput({ value, onChange, onPick }: { value: string; onChange: (value: string) => void; onPick: (result: GeoResult) => void }) { const [results, setResults] = useState<GeoResult[]>([]); useEffect(() => { const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN; if (!token || value.trim().length < 3) { setResults([]); return; } const timer = window.setTimeout(async () => { try { const response = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(value)}.json?limit=5&access_token=${token}`); const payload = await response.json(); setResults((payload.features || []).map((feature: any) => ({ label: feature.place_name, longitude: feature.center[0], latitude: feature.center[1] }))); } catch { setResults([]); } }, 250); return () => window.clearTimeout(timer); }, [value]); return <div className="relative"><input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 p-3"/>{results.length > 0 && <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-xl">{results.map((result) => <button type="button" key={`${result.longitude}-${result.latitude}`} onClick={() => { onPick(result); setResults([]); }} className="block w-full border-b border-slate-800 px-3 py-2 text-left text-sm hover:bg-slate-800">{result.label}</button>)}</div>}</div>; }

async function geocode(label: string): Promise<GeoResult | null> { const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN; if (!token || !label.trim()) return null; const response = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(label)}.json?limit=1&access_token=${token}`); const payload = await response.json(); const feature = payload.features?.[0]; return feature ? { label: feature.place_name, longitude: feature.center[0], latitude: feature.center[1] } : null; }

function OpsMap({ staff, assignments, availability, title = "Crew map" }: { staff: Contact[]; assignments: Assignment[]; availability: Availability[]; title?: string }) {
  const [coverageDate, setCoverageDate] = useState(iso(new Date()));
  const node = useRef<HTMLDivElement | null>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const dates = [...new Set(assignments.map((assignment) => assignment.coverage_date).filter(Boolean) as string[])].sort();
  const dayAssignments = assignments.filter((assignment) => assignment.coverage_date === coverageDate);
  const dayAvailability = availability.filter((entry) => entry.availability_date === coverageDate);
  useEffect(() => {
    if (dates.length && !dates.includes(coverageDate)) setCoverageDate(dates[0]);
  }, [coverageDate, dates.join("|")]);
  useEffect(() => { if (!node.current || map.current || !process.env.NEXT_PUBLIC_MAPBOX_TOKEN) return; map.current = new mapboxgl.Map({ container: node.current, style: "mapbox://styles/mapbox/dark-v11", center: [-98, 38], zoom: 3 }); map.current.addControl(new mapboxgl.NavigationControl(), "top-right"); }, []);
  useEffect(() => {
    if (!map.current) return;
    const markers: mapboxgl.Marker[] = [];
    staff.forEach((person) => {
      const entry = dayAvailability.find((item) => item.contact_id === person.id);
      const longitude = entry?.effective_longitude ?? person.longitude;
      const latitude = entry?.effective_latitude ?? person.latitude;
      if (longitude == null || latitude == null) return;
      const marker = document.createElement("div"); marker.className = "rounded-full border-2 border-white bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white"; marker.textContent = person.full_name;
      markers.push(new mapboxgl.Marker({ element: marker }).setLngLat([longitude, latitude]).setPopup(new mapboxgl.Popup({ offset: 20 }).setText(entry?.effective_location_label || homeBase(person))).addTo(map.current!));
    });
    let cancelled = false;
    const addAssignmentMarkers = async () => {
      for (const assignment of dayAssignments) {
        let longitude = assignment.longitude;
        let latitude = assignment.latitude;
        if (longitude == null || latitude == null) {
          const lookup = [assignment.location_label, assignment.city, assignment.state].filter(Boolean).join(", ");
          const result = await geocode(lookup);
          longitude = result?.longitude ?? null;
          latitude = result?.latitude ?? null;
        }
        if (cancelled || longitude == null || latitude == null || !map.current) continue;
        const marker = document.createElement("div"); marker.className = "rounded-full border-2 border-white bg-cyan-600 px-2 py-1 text-[10px] font-bold text-white"; marker.textContent = assignment.title;
        markers.push(new mapboxgl.Marker({ element: marker }).setLngLat([longitude, latitude]).addTo(map.current));
      }
    };
    void addAssignmentMarkers();
    return () => { cancelled = true; markers.forEach((marker) => marker.remove()); };
  }, [staff, dayAssignments, dayAvailability]);
  if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN) return <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4 text-sm text-slate-400">Mapbox is not configured.</section>;
  return <section className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900"><div className="flex items-center justify-between gap-2 border-b border-slate-700 px-4 py-3">{title ? <div className="font-bold">{title}</div> : <span />}{dates.length > 0 && <select value={coverageDate} onChange={(event) => setCoverageDate(event.target.value)} className="rounded bg-slate-800 px-2 py-1 text-xs">{dates.map((date) => <option key={date} value={date}>{dayTitle.format(new Date(`${date}T12:00:00Z`))}</option>)}</select>}</div><div ref={node} className="h-[560px] w-full" /></section>;
}
