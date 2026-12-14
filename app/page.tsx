"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";

type Contact = {
  id: string;
  full_name: string;
  role_type: string;
  phone: string | null;
  email: string | null;
  default_liveu: string | null;
  staff_or_freelance: string;
  vendor_status: string;
  base_city?: string | null;
  base_state?: string | null;
  has_liveu?: boolean | null;
  has_drone?: boolean | null;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string | null;
  recommendation_status?: "recommend" | "neutral" | "do_not_recommend" | null;
  headshot_url?: string | null;
  is_active?: boolean | null;
  white_house_reporter_pool?: boolean | null;
  white_house_producer_pool?: boolean | null;
  white_house_photog_pool?: boolean | null;
  capitol_hill_reporter_pool?: boolean | null;
  capitol_hill_producer_pool?: boolean | null;
  capitol_hill_photog_pool?: boolean | null;
  field_ops_region?: "dc" | "west_coast" | null;
};

type FreelancerProfile = {
  contact_id: string;
  source_response_at?: string | null;
  source_location_raw?: string | null;
  travel_response_raw?: string | null;
  has_liveu?: boolean | null;
  liveu_serial?: string | null;
  liveu_serials?: string[] | null;
  has_drone?: boolean | null;
  can_drive_local?: boolean | null;
  can_drive_long_distance?: boolean | null;
  can_fly_domestic?: boolean | null;
  can_travel_international?: boolean | null;
  carnet_available?: boolean | null;
  carnet_details?: string | null;
  gear_notes?: string | null;
  vendor_onboarded?: boolean | null;
  intake_notes?: string | null;
  assignment_desk_network?: boolean | null;
};

type Personnel = {
  id: string;
  role: string;
  contact_id: string;
  liveu_override?: string | null;
  selected_via?: string | null;
  distance_miles?: number | null;
  selected_reason?: string | null;
  freelancer_gear_used?: boolean | null;
  freelancer_liveu_used?: boolean | null;
  freelancer_drone_used?: boolean | null;
  contacts: Contact;
  display_label?: string | null;
  shift_start_et?: string | null;
  shift_end_et?: string | null;
  coverage_dates?: string[] | null;
};

type Assignment = {
  id: string;
  title: string;
  start_date: string;
  end_date?: string | null;
  coverage_date?: string | null;
  city?: string | null;
  state?: string | null;
  location_label?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  live_ready_time_et?: string | null;
  roll_time_et?: string | null;
  tx_window_start_et?: string | null;
  tx_window_end_et?: string | null;
  transmission_details?: string | null;
  transmission_type?: string | null;
  work_order_number?: string | null;
  assignment_type?: string | null;
  assignment_day_type?: string | null;
  status?: string | null;
  missing_fields?: string[] | null;
  assignment_personnel?: Personnel[];
  special_type?: string | null;
  special_payload?: any;
  rem_url?: string | null;
  rem_id?: string | null;
  notes?: string | null;
  shoot_details?: string | null;
  work_order_sent_at?: string | null;
  work_order_email_subject?: string | null;
  needs_work_order_update?: boolean | null;
  crew_request_group_id?: string | null;
  oms_number?: string | null;
  client?: string | null;
  newsgathering_label?: "newsgathering" | "hfr" | null;
  work_order_snapshot?: any;
};

type ActivityLogEntry = {
  id?: string;
  assignment_id?: string | null;
  assignment_title?: string | null;
  action?: string | null;
  actor_email?: string | null;
  actor_name?: string | null;
  created_at?: string | null;
};

type CrewRow = {
  id: string;
  contactId: string;
  mode: "database" | "manual";
  name: string;
  phone: string;
  email: string;
  liveuSn: string;
  liveuOverride: string;
  selectedVia?: string;
  distanceMiles?: number | null;
  selectedReason?: string;
  estimatedHours?: number;
  includeFreelancerGear?: boolean;
  useFreelancerLiveU?: boolean;
  useFreelancerDrone?: boolean;
  isDroneOperator?: boolean;
  coverageDates?: string[];
};

type AdditionalTransmissionUnit = {
  id: string;
  value: string;
};

type CustomCrewRow = CrewRow & {
  roleLabel: string;
  isAdded?: boolean;
};

type RemFeed = {
  id: string;
  rem_id: string;
  feed_url: string;
  label?: string | null;
  is_active?: boolean | null;
};

type AssignedRemFeed = {
  rem_id: string;
  rem_url: string;
};

type DayBlock = {
  id: string;
  date: string;
  title?: string;
  type: "live" | "newsgathering";
  liveReady: string;
  rollTime: string;
  // On-site is always a local clock time. It follows Live Ready until someone
  // explicitly edits it, then remains the user's local override.
  onSite?: string;
  onSiteOverride?: boolean;
  txStart: string;
  txEnd: string;
  hardOut?: string;
  transmissionMode?: "liveu" | "fiber" | "mimir" | "card" | "other";
  transmissionOther?: string;
  locationQuery: string;
  locationLabel: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  newsgatheringLabel: "newsgathering" | "hfr";
  securityRequested: boolean;
};

const CLIENT_OPTIONS = [
  "MS NOW",
  "MS POLITICS",
  "DTC",
  "DIGITAL",
  "SPECIALS",
  "WAY TOO EARLY",
  "MORNING JOE",
  "CONNECT",
  "MONEY POWER POLITICS",
  "ON THE LINE",
  "THE MOMENT",
  "THE 11TH HOUR",
  "DEADLINE: WHITE HOUSE",
  "THE WEEKNIGHT",
  "ALL IN",
  "THE ASSIGNMENT",
  "THE BEAT",
  "THE RACHEL MADDOW SHOW",
  "THE BRIEFING",
  "LAST WORD",
  "THE WEEKEND",
  "POLITICSNATION",
  "STATE OF PLAY",
  "THE WEEKEND: PRIMETIME",
] as const;

type AssignmentClient = (typeof CLIENT_OPTIONS)[number];

type LocationFeature = {
  id: string;
  geometry: { coordinates: [number, number] };
  properties?: {
    name?: string;
    full_address?: string;
    place_formatted?: string;
    context?: any;
  };
};

type Collaboration = {
  crew_contact_id: string;
  partner_contact_id: string;
  partner_name: string;
  times_worked_together: number;
};

type CapitolPositionName =
  | "Russell Rotunda"
  | "Cannon Rotunda"
  | "Will Rogers"
  | "Roving Cam";

type CapitolPositionBlock = {
  id: string;
  position: CapitolPositionName;
  liveReady: string;
  txStart: string;
  txEnd: string;
  useLiveU: boolean;
  photogAm: string;
  photogPm: string;
  rem_id?: string;
  rem_url?: string;
  displayName?: string;
};

const emptyCrewRow = (): CrewRow => ({
  id: crypto.randomUUID(),
  contactId: "",
  mode: "database",
  name: "",
  phone: "",
  email: "",
  liveuSn: "",
  liveuOverride: "",
  estimatedHours: 10,
  includeFreelancerGear: true,
  useFreelancerLiveU: false,
  useFreelancerDrone: false,
});

const toET = (date: Date | string | number) => {
  return new Date(
    new Date(date).toLocaleString("en-US", {
      timeZone: "America/New_York",
    })
  );
};

const smartLocation = (
  locationLabel?: string | null,
  city?: string | null,
  state?: string | null
) => {
  const raw = locationLabel || [city, state].filter(Boolean).join(", ");
  if (!raw) return "";

  const stateAbbrev: Record<string, string> = {
    Alabama: "AL",
    Alaska: "AK",
    Arizona: "AZ",
    Arkansas: "AR",
    California: "CA",
    Colorado: "CO",
    Connecticut: "CT",
    Delaware: "DE",
    Florida: "FL",
    Georgia: "GA",
    Hawaii: "HI",
    Idaho: "ID",
    Illinois: "IL",
    Indiana: "IN",
    Iowa: "IA",
    Kansas: "KS",
    Kentucky: "KY",
    Louisiana: "LA",
    Maine: "ME",
    Maryland: "MD",
    Massachusetts: "MA",
    Michigan: "MI",
    Minnesota: "MN",
    Mississippi: "MS",
    Missouri: "MO",
    Montana: "MT",
    Nebraska: "NE",
    Nevada: "NV",
    "New Hampshire": "NH",
    "New Jersey": "NJ",
    "New Mexico": "NM",
    "New York": "NY",
    "North Carolina": "NC",
    "North Dakota": "ND",
    Ohio: "OH",
    Oklahoma: "OK",
    Oregon: "OR",
    Pennsylvania: "PA",
    "Rhode Island": "RI",
    "South Carolina": "SC",
    "South Dakota": "SD",
    Tennessee: "TN",
    Texas: "TX",
    Utah: "UT",
    Vermont: "VT",
    Virginia: "VA",
    Washington: "WA",
    "West Virginia": "WV",
    Wisconsin: "WI",
    Wyoming: "WY",
    "District of Columbia": "DC",
  };

  let result = raw
    .replace(/,\s*United States$/i, "")
    .replace(/,\s*USA$/i, "");

  result = result
    .replace(/\bWashington,\s*DC\b/gi, "__WASHINGTON_DC__")
    .replace(/\bWashington,\s*District of Columbia\b/gi, "__WASHINGTON_DC__");

  Object.entries(stateAbbrev)
    .sort((a, b) => b[0].length - a[0].length)
    .forEach(([full, abbr]) => {
      result = result.replace(new RegExp(`\\b${full}\\b`, "g"), abbr);
    });

  result = result
    .replace(/\bNorthwest\b/g, "NW")
    .replace(/\bNortheast\b/g, "NE")
    .replace(/\bSouthwest\b/g, "SW")
    .replace(/\bSoutheast\b/g, "SE")
    .replace(/\bNorth\b/g, "N")
    .replace(/\bSouth\b/g, "S")
    .replace(/\bEast\b/g, "E")
    .replace(/\bWest\b/g, "W")
    .replace(/\bAvenue\b/g, "Ave")
    .replace(/\bStreet\b/g, "St")
    .replace(/\bDrive\b/g, "Dr")
    .replace(/\bCircle\b/g, "Cir")
    .replace(/\bRoad\b/g, "Rd")
    .replace(/\bBoulevard\b/g, "Blvd")
    .replace(/\bLane\b/g, "Ln")
    .replace(/\bCourt\b/g, "Ct")
    .replace(/\bTerrace\b/g, "Ter")
    .replace(/\bParkway\b/g, "Pkwy")
    .replace(/\bPlace\b/g, "Pl");

  result = result
    .replace(/\b\d{5}(?:-\d{4})?\b/g, "")
    .replace(/__WASHINGTON_DC__/g, "Washington, DC")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,/g, ",")
    .replace(/\s+/g, " ")
    .replace(/,\s*$/g, "")
    .trim();

  return result;
};

const isRealContact = (p: any) =>
  p?.contacts?.full_name &&
  p.contacts.full_name.trim().toLowerCase() !== "n/a";

const realPeopleByRole = (a: Assignment, role: string) =>
  peopleByRole(a, role).filter(isRealContact);

const timeOptions = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  return `${String(h).padStart(2, "0")}:${m}`;
});

const addMinutesToTime = (time: string, mins: number) => {
  const [h, m] = time.split(":").map(Number);
  const raw = h * 60 + m + mins;
  const total = Math.max(0, Math.min(23 * 60 + 59, raw));

  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60
  ).padStart(2, "0")}`;
};

const usesInzamam = (a: Assignment) =>
  (a.transmission_details || "").toLowerCase().includes("inzamam") ||
  (a.assignment_personnel || []).some((p) =>
    p.contacts?.full_name?.toLowerCase().includes("inzamam")
  );

const usesInzamamLiveU = (a: Assignment) =>
  (a.transmission_details || "")
    .toLowerCase()
    .includes("inzamam");

const capitolTxStartFromLiveReady = (liveReady: string) =>
  addMinutesToTime(liveReady, -15);

const capitolTxEndFromPosition = (position: CapitolPositionBlock) => {
  if (position.photogPm) return "23:59";
  return addMinutesToTime(position.liveReady, 9 * 60);
};

const stateMap: Record<string, string> = {
  nevada: "NV",
  california: "CA",
  tennessee: "TN",
  ohio: "OH",
  florida: "FL",
  texas: "TX",
  "new york": "NY",
  "district of columbia": "DC",
  washington: "WA",
  arkansas: "AR",
};

const localTzByState: Record<string, string> = {
  CT: "ET",
  DE: "ET",
  FL: "ET",
  GA: "ET",
  ME: "ET",
  MD: "ET",
  MA: "ET",
  NH: "ET",
  NJ: "ET",
  NY: "ET",
  NC: "ET",
  OH: "ET",
  PA: "ET",
  RI: "ET",
  SC: "ET",
  VT: "ET",
  VA: "ET",
  WV: "ET",
  DC: "ET",
  AL: "CT",
  AR: "CT",
  IL: "CT",
  IN: "ET",
  IA: "CT",
  KS: "CT",
  KY: "ET",
  LA: "CT",
  MI: "ET",
  MN: "CT",
  MS: "CT",
  MO: "CT",
  NE: "CT",
  ND: "CT",
  OK: "CT",
  SD: "CT",
  TN: "CT",
  TX: "CT",
  WI: "CT",
  AZ: "MT",
  CO: "MT",
  ID: "MT",
  MT: "MT",
  NM: "MT",
  UT: "MT",
  WY: "MT",
  CA: "PT",
  NV: "PT",
  OR: "PT",
  WA: "PT",
  AK: "AKT",
  HI: "HT",
  INTL: "ET",
};

const offsetHoursFromET: Record<string, number> = {
  ET: 0,
  CT: -1,
  MT: -2,
  PT: -3,
  AKT: -4,
  HT: -5,
};

const normalizeState = (value: string) => {
  const clean = value.trim();
  if (!clean) return "";
  return stateMap[clean.toLowerCase()] || clean.toUpperCase();
};

// Intake responses frequently contain prose such as “Two units: 52643 and
// 27790.” Store only the actual unit identifiers, one unit per field.
const normalizeLiveUUnits = (value: unknown): string[] => {
  const rawValues = Array.isArray(value) ? value : [value];
  const seen = new Set<string>();
  rawValues
    .flatMap((item) => String(item || "").match(/[A-Za-z0-9-]*\d[A-Za-z0-9-]*/g) || [])
    .map((item) => item.replace(/^-+|-+$/g, "").trim())
    .filter(Boolean)
    .forEach((item) => seen.add(item));
  return [...seen];
};

const formatLongDate = (dateString?: string | null) => {
  if (!dateString) return "";

  const date = new Date(`${dateString}T00:00:00`);
  const day = date.getDate();

  const suffix =
    day % 10 === 1 && day !== 11
      ? "st"
      : day % 10 === 2 && day !== 12
      ? "nd"
      : day % 10 === 3 && day !== 13
      ? "rd"
      : "th";

  const weekday = date.toLocaleDateString("en-US", { weekday: "long" });
  const month = date.toLocaleDateString("en-US", { month: "long" });

  return `${weekday} ${month} ${day}${suffix}, ${date.getFullYear()}`;
};

const formatPickerDate = (dateString?: string | null) => {
  if (!dateString) return "";
  const date = new Date(`${dateString}T12:00:00`);
  const weekday = date.toLocaleDateString("en-US", { weekday: "long" });
  return `${weekday} ${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}`;
};

const formatTime = (time?: string | null) => {
  if (!time) return "";
  return time.slice(0, 5);
};

const isStandbyAssignment = (a: Assignment) =>
  a.title.toLowerCase() === "stby" && (a.state === "DC" || a.state === "NY");

const isSpecialRemote = (a: Assignment) =>
  a.title.toLowerCase() === "white house" ||
  a.special_type === "capitol_hill" ||
  a.title.toLowerCase() === "capitol hill" ||
  isStandbyAssignment(a);

const hasFreelancer = (a: Assignment) =>
  (a.assignment_personnel || []).some(
    (p) => p.contacts?.staff_or_freelance === "freelance"
  );

const isInternational = (a: Assignment) =>
  a.state === "INTL";

const getWorkOrderSubject = (a: Assignment, assignments: Assignment[]) => {
  const groupId = a.crew_request_group_id;

  const related = groupId
    ? assignments
        .filter((x) => x.crew_request_group_id === groupId)
        .sort((x, y) =>
          (x.coverage_date || x.start_date || "").localeCompare(
            y.coverage_date || y.start_date || ""
          )
        )
    : [a];

  const first = related[0];
  const last = related[related.length - 1];

  const firstDate = first?.coverage_date || first?.start_date;
  const lastDate = last?.coverage_date || last?.start_date;

  const dateText = workOrderDateRange(a, assignments);

  const reporterLastName =
    realPeopleByRole(a, "reporter")[0]?.contacts?.full_name
      ?.split(" ")
      .slice(-1)[0] || "";
  // A multi-slug group has one title per day. The work order subject should
  // lead with the first day's real slug, not the internal fallback label.
  const subjectTitle = first?.title || a.title;

  return a.special_type === "custom_remote"
    ? `MS NOW SHOOT: ${dateText} - ${subjectTitle}`
    : `MS NOW SHOOT: ${dateText} - ${subjectTitle}${reporterLastName ? ` (${reporterLastName})` : ""}`;
};

const formatShortDate = (date?: string | null) => {
  if (!date) return "";

  const [year, month, day] = date.slice(0, 10).split("-");
  return `${month}/${day}/${year.slice(-2)}`;
};

const formatLocationForEmail = (a: Assignment) => {
  if (a.location_label) return a.location_label.replace(/\s*\|\s*/g, ", ");

  const city = a.city || "";
  const state = a.state || "";

  if (state && state.length === 2) {
    return `${city}, ${state}`;
  }

  return `${city}${state ? `, ${state}` : ""}`;
};

const htmlContact = (c: Contact) =>
  `${c.full_name}${
    c.phone ? ` | ${c.phone}` : ""
  }${
    c.email ? ` | <a href="mailto:${c.email}">${c.email}</a>` : ""
  }`;

const uniquePersonnelByContact = (people: Personnel[]) =>
  people.filter((person, index, all) => {
    const key = person.contacts?.email?.trim().toLowerCase() || person.contact_id;
    return all.findIndex((candidate) => (candidate.contacts?.email?.trim().toLowerCase() || candidate.contact_id) === key) === index;
  });

const combinedCrewEntries = (a: Assignment) => {
  const grouped: Record<
    string,
    { contact: Contact; roles: Set<string>; isFreelance: boolean; coverageDates: Set<string> }
  > = {};

  (a.assignment_personnel || []).forEach((p) => {
    if (!personCoversAssignmentCard(p, a)) return;
    const contact = p.contacts;
    if (!contact) return;
    if ((contact.full_name || "").trim().toLowerCase() === "n/a") return;

    const key = (contact.email || contact.id || p.contact_id || contact.full_name)
      .trim()
      .toLowerCase();

    if (!grouped[key]) {
      grouped[key] = {
        contact,
        roles: new Set<string>(),
        isFreelance: contact.staff_or_freelance === "freelance",
        coverageDates: new Set<string>(),
      };
    }

    if (p.role === "reporter") grouped[key].roles.add("Talent");

    if (p.role === "reporter_producer") {
      grouped[key].roles.add("Talent");
      grouped[key].roles.add("Producer");
    }

    if (p.role === "producer") grouped[key].roles.add("Producer");
    if (p.role === "photog") grouped[key].roles.add(p.display_label || "Photog");
    if (p.role === "audio") grouped[key].roles.add("Audio");
    if (p.role === "other" || p.role === "custom") grouped[key].roles.add(p.display_label || "Crew");
    if (p.role === "security") grouped[key].roles.add("Security");
    normalizedCoverageDates(p.coverage_dates).forEach((date) => grouped[key].coverageDates.add(date));
  });

  const roleOrder = [
    "Talent",
    "Producer",
    "Photog",
    "Photog/Drone Op",
    "Drone Op",
    "Audio",
  ];

  return Object.values(grouped).map(({ contact, roles, isFreelance, coverageDates }) => {
    const isInzamam = contact.full_name?.toLowerCase().includes("inzamam");
    const label = isInzamam
      ? "Talent"
      : roleOrder.filter((role) => roles.has(role)).join("/");

    return { contact, label, isFreelance, coverageDates: [...coverageDates].sort() };
  });
};

const combinedCrewEntriesForGroup = (days: Assignment[]) => {
  const byPerson = new Map<string, { contact: Contact; roles: Set<string>; coverageDates: Set<string>; isFreelance: boolean }>();
  days.forEach((day) => (day.assignment_personnel || []).forEach((p) => {
    const contact = p.contacts;
    if (!contact || contact.full_name.trim().toLowerCase() === "n/a" || p.role === "email_recipient") return;
    const key = contact.email?.trim().toLowerCase() || contact.id || p.contact_id;
    const item = byPerson.get(key) || { contact, roles: new Set<string>(), coverageDates: new Set<string>(), isFreelance: contact.staff_or_freelance === "freelance" };
    const labels: Record<string, string> = { reporter: "Talent", reporter_producer: "Talent/Producer", producer: "Producer", photog: p.display_label || "Photog", audio: "Audio", other: p.display_label || "Crew", custom: p.display_label || "Crew", security: "Security" };
    if (labels[p.role]) labels[p.role].split("/").forEach((role) => item.roles.add(role));
    const personCoverageDates = normalizedCoverageDates(p.coverage_dates);
    (personCoverageDates.length ? personCoverageDates : [assignmentDateValue(day)]).forEach((date) => date && item.coverageDates.add(date));
    byPerson.set(key, item);
  }));
  const order = ["Talent", "Producer", "Photog", "Photog/Drone Op", "Drone Op", "Audio", "Security"];
  return [...byPerson.values()].map((item) => ({ ...item, label: order.filter((role) => item.roles.has(role)).join("/") || [...item.roles].join("/") }));
};

const hasFreelancePhotog = (a: Assignment) =>
  (a.assignment_personnel || []).some(
    (person) =>
      person.role === "photog" &&
      person.contacts?.staff_or_freelance === "freelance"
  );

const liveuEmailLabel = (a: Assignment, contact?: Contact | null) =>
  contact?.staff_or_freelance === "freelance" || (!contact && hasFreelancePhotog(a))
    ? "LiveU S/N"
    : "LiveU";

const assignmentDateValue = (a: Assignment) =>
  a.coverage_date || a.start_date || "";

const workOrderDateRange = (a: Assignment, allAssignments: Assignment[]) => {
  const groupId = a.crew_request_group_id;

  const related = groupId
    ? allAssignments
        .filter((x) => x.crew_request_group_id === groupId && x.status !== "canceled" && x.status !== "cancelled")
        .map(assignmentDateValue)
        .filter(Boolean)
        .sort()
    : [assignmentDateValue(a)].filter(Boolean);

  if (!related.length) return "";

  const firstDate = related[0];
  const lastDate = related[related.length - 1];

  return firstDate === lastDate
    ? formatShortDate(firstDate)
    : `${formatShortDate(firstDate)}-${formatShortDate(lastDate)}`;
};

const assignmentGroupMembers = (a: Assignment, allAssignments: Assignment[]) => {
  const groupId = a.crew_request_group_id;

  return (groupId
    ? allAssignments.filter((x) => x.crew_request_group_id === groupId)
    : [a]
  ).filter((x) => x.status !== "canceled" && x.status !== "cancelled").sort((x, y) =>
    (x.coverage_date || x.start_date || "").localeCompare(
      y.coverage_date || y.start_date || ""
    )
  );
};

const assignmentDayLabel = (date?: string | null) => {
  if (!date) return "Day";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
  });
};

const logActivity = async (
  assignment: Pick<Assignment, "id" | "title"> | null,
  action: string
) => {
  const { data } = await supabase.auth.getUser();
  const user = data.user;

  await supabase.from("activity_log").insert([
    {
      assignment_id: assignment?.id || null,
      assignment_title: assignment?.title || "Assignment",
      action,
      actor_email: user?.email || null,
      actor_name:
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split("@")[0] ||
        null,
    },
  ]);
};

const currentAssignmentActor = async () => {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  return {
    name:
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      user?.email?.split("@")[0] ||
      "Unknown",
    email: user?.email || "",
  };
};

const withAssignmentAttribution = (
  payload: any,
  actor: { name: string; email: string },
  setFulfilledBy = false
) => ({
  ...(payload || {}),
  last_edited_by_name: actor.name,
  last_edited_by_email: actor.email || null,
  last_edited_at: new Date().toISOString(),
  ...(setFulfilledBy && !(payload || {}).fulfilled_by_name
    ? {
        fulfilled_by_name: actor.name,
        fulfilled_by_email: actor.email || null,
        fulfilled_at: new Date().toISOString(),
      }
    : {}),
});

const didWorkOrderRelevantFieldsChange = (
  oldAssignment: Assignment,
  newValues: {
    date: string;
    city: string;
    state: string;
    location_label: string | null;
    assignment_day_type: string;
    live_ready_time_et: string | null;
    roll_time_et: string | null;
    tx_window_start_et: string | null;
    tx_window_end_et: string | null;
    work_order_number: string | null;
    transmission_details: string | null;
    shoot_details: string | null;
    notes: string | null;
    client: string;
    newsgathering_label: "newsgathering" | "hfr" | null;
  }
) => {
  return (
    (oldAssignment.coverage_date || oldAssignment.start_date) !== newValues.date ||
    oldAssignment.city !== newValues.city ||
    oldAssignment.state !== newValues.state ||
    oldAssignment.location_label !== newValues.location_label ||
    oldAssignment.assignment_day_type !== newValues.assignment_day_type ||
    oldAssignment.live_ready_time_et?.slice(0, 5) !==
      newValues.live_ready_time_et?.slice(0, 5) ||
    oldAssignment.roll_time_et?.slice(0, 5) !==
      newValues.roll_time_et?.slice(0, 5) ||
    oldAssignment.tx_window_start_et?.slice(0, 5) !==
      newValues.tx_window_start_et?.slice(0, 5) ||
    oldAssignment.tx_window_end_et?.slice(0, 5) !==
      newValues.tx_window_end_et?.slice(0, 5) ||
    oldAssignment.work_order_number !== newValues.work_order_number ||
    oldAssignment.transmission_details !== newValues.transmission_details ||
    oldAssignment.shoot_details !== newValues.shoot_details ||
    oldAssignment.notes !== newValues.notes ||
    (oldAssignment.client || "MS NOW") !== newValues.client ||
    (oldAssignment.newsgathering_label || "newsgathering") !==
      (newValues.newsgathering_label || "newsgathering")
  );
};


const isStreetAddress = (value: string) =>
  /^\s*\d+\b/.test(value) ||
  /\b(?:street|st\.?|avenue|ave\.?|road|rd\.?|drive|dr\.?|boulevard|blvd\.?|lane|ln\.?|way|court|ct\.?|place|pl\.?|highway|hwy\.?|parkway|pkwy\.?)\b/i.test(value);

const workOrderLocation = (a: Assignment) => {
  const raw = (a.location_label || [a.city, a.state].filter(Boolean).join(", ") || "Location TBD").trim();
  const cityState = [a.city, a.state].filter(Boolean).join(", ");
  const separated = raw.split(/\s*[|—]\s*/).filter(Boolean);

  if (separated.length >= 2) {
    const [primary, ...rest] = separated;
    const place = rest.join(", ");
    return isStreetAddress(primary) ? `${primary}, ${place}` : `${primary} | ${place}`;
  }

  if (!cityState || raw.toLowerCase() === cityState.toLowerCase()) return raw;
  const suffix = `, ${cityState}`;
  if (raw.toLowerCase().endsWith(suffix.toLowerCase())) {
    const primary = raw.slice(0, -suffix.length).trim();
    return primary && !isStreetAddress(primary) ? `${primary} | ${cityState}` : raw;
  }

  return raw;
};

const shootUsesLiveUOrFiber = (days: Assignment[]) =>
  days.some((day) => ["liveu", "fiber"].includes(day.transmission_type || "liveu"));

const noTxTransmissionLines = (days: Assignment[]) =>
  Array.from(new Set(days.map((day) => {
    const detail = (day.transmission_details || "").trim();
    const storedMode = String(
      day.special_payload?.transmission_mode ||
      day.special_payload?.requested_transmission ||
      day.transmission_type ||
      "other"
    ).toLowerCase();
    const mode = storedMode === "other" && /\bmimir\b/i.test(detail)
      ? "mimir"
      : storedMode === "other" && /\bcard\b/i.test(detail)
        ? "card"
        : storedMode;
    const label = mode === "mimir" ? "Mimir" : mode === "card" ? "Card" : detail || "Other";
    return `${label} (No TX Window Needed)`;
  })));

const coverageLocation = (a: Assignment) => {
  const raw = a.location_label || [a.city, a.state].filter(Boolean).join(", ");
  return /^\d/.test(raw) || raw.includes("|")
    ? [a.city, a.state].filter(Boolean).join(", ")
    : raw;
};

const SECURITY_EMAIL = "ineedsecurity@versantmedia.com";
const STANDARD_WORK_ORDER_CC =
  "mscrewdesk@versantmedia.com; msdesk@Versantmedia.com; Ingest@versantmedia.com; ingestproducers@versantmedia.com; transmission@versantmedia.com";

const securityRequestedForDay = (assignment: Assignment) =>
  Boolean(assignment.special_payload?.security_requested);

const securityRequestedDays = (assignments: Assignment[]) =>
  assignments.filter(securityRequestedForDay);

const securityCcForAssignments = (assignments: Assignment[]) =>
  securityRequestedDays(assignments).length ? `; ${SECURITY_EMAIL}` : "";

const securityDateRangeLabel = (assignments: Assignment[]) => {
  const dates = securityRequestedDays(assignments)
    .map((day) => day.coverage_date || day.start_date || "")
    .filter(Boolean)
    .sort();
  if (!dates.length) return "";

  const ranges: string[] = [];
  let start = dates[0];
  let end = dates[0];

  dates.slice(1).forEach((date) => {
    if (date === addDays(end, 1)) {
      end = date;
      return;
    }
    ranges.push(
      start === end
        ? assignmentDayLabel(start)
        : `${assignmentDayLabel(start)}-${assignmentDayLabel(end)}`
    );
    start = date;
    end = date;
  });

  ranges.push(
    start === end
      ? assignmentDayLabel(start)
      : `${assignmentDayLabel(start)}-${assignmentDayLabel(end)}`
  );
  return ranges.join(", ");
};

const normalizedCoverageDates = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.filter((date): date is string => typeof date === "string" && Boolean(date));
  }
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((date): date is string => typeof date === "string" && Boolean(date));
  } catch {
    // Legacy Postgres array text falls through to the parser below.
  }
  return value.replace(/^\{|\}$/g, "").split(",").map((date) => date.trim()).filter(Boolean);
};

// Personnel rows are copied onto every daily record in a grouped shoot.  The
// coverage_dates field, rather than the presence of that copied row, decides
// whether a person belongs on a particular day's card.
const personCoversAssignmentDay = (person: Personnel, assignment: Assignment) => {
  const coveredDates = normalizedCoverageDates(person.coverage_dates);
  const day = assignmentDateValue(assignment);
  return !coveredDates.length || !day || coveredDates.includes(day);
};

const coverageDatePrefix = (dates: unknown, allAssignments: Assignment[]) => {
  const allDates = allAssignments.map(assignmentDateValue).filter(Boolean).sort();
  const selected = normalizedCoverageDates(dates).sort();
  if (!selected.length || JSON.stringify(selected) === JSON.stringify(allDates)) return "";
  const labels: string[] = [];
  let start = selected[0]; let end = selected[0];
  selected.slice(1).forEach((date) => { if (date === addDays(end, 1)) end = date; else { labels.push(start === end ? assignmentDayLabel(start) : `${assignmentDayLabel(start)}-${assignmentDayLabel(end)}`); start = end = date; } });
  labels.push(start === end ? assignmentDayLabel(start) : `${assignmentDayLabel(start)}-${assignmentDayLabel(end)}`);
  return `${labels.join(", ")} `;
};

const parsedTransmissionLines = (details?: string | null) =>
  (details || "")
    // Older saves occasionally joined multiple LiveU lines into one string.
    .replace(/\)\s+(?=(?:Fiber|LiveU(?: S\/N)?):)/gi, ")\n")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(Fiber|LiveU(?: S\/N)?):\s*(.*)$/i);
      if (!match) return { label: "", value: line, note: "" };
      const noteMatch = match[2].match(/\s+(\((?:Primary|Secondary|[^)]*only)\))\s*$/i);
      return {
        label: match[1],
        value: (noteMatch ? match[2].slice(0, noteMatch.index) : match[2]).trim(),
        note: noteMatch?.[1] || "",
      };
    });

// Multiple REMs are kept in special_payload so no schema change is needed.
// rem_id/rem_url remain the first selected feed for backward compatibility.
const assignmentRemSelections = (assignment: Assignment): AssignedRemFeed[] => {
  if (["other", "mimir", "card"].includes(assignment.transmission_type || "")) return [];

  const stored = assignment.special_payload?.rem_feeds;
  if (Array.isArray(stored)) {
    const selections = stored
      .filter((feed: any) => feed?.rem_id && feed?.rem_url)
      .map((feed: any) => ({ rem_id: String(feed.rem_id), rem_url: String(feed.rem_url) }));
    if (selections.length) return selections;
  }
  return assignment.rem_id && assignment.rem_url
    ? [{ rem_id: assignment.rem_id, rem_url: assignment.rem_url }]
    : [];
};

const assignmentLiveUCount = (assignment: Assignment) => {
  if (["other", "mimir", "card", "fiber"].includes(assignment.transmission_type || "")) return 0;
  return parsedTransmissionLines(assignment.transmission_details).filter((line) =>
    /^LiveU(?: S\/N)?$/i.test(line.label)
  ).length;
};

const assignmentTransmissionUnitLabels = (assignment: Assignment) => {
  const units = parsedTransmissionLines(assignment.transmission_details)
    .filter((line) => /^(LiveU(?: S\/N)?|Fiber)$/i.test(line.label) && line.value)
    .map((line) => `${line.label}: ${line.value}`);
  return units.length
    ? units
    : Array.from({ length: assignmentLiveUCount(assignment) }, (_, index) => `LiveU ${index + 1}`);
};

const transmissionDayNoteIncludesAssignmentDate = (note: string, date: string) => {
  if (!note || !/only\)?$/i.test(note) || !date) return null;

  const weekdayIndex: Record<string, number> = {
    sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
    thursday: 4, friday: 5, saturday: 6,
  };
  const normalized = note.replace(/[()]/g, "").replace(/\s*only\s*$/i, "").trim().toLowerCase();
  const [startLabel, endLabel] = normalized.split(/\s*-\s*/);
  const start = weekdayIndex[startLabel];
  const end = weekdayIndex[endLabel || startLabel];
  if (start === undefined || end === undefined) return null;

  const current = new Date(`${date}T12:00:00`).getDay();
  return start <= end
    ? current >= start && current <= end
    : current >= start || current <= end;
};

// Older multi-day records saved all crew rows against every daily record, but
// retained the actual coverage window beside each corresponding LiveU. Use
// that reliable legacy clue only when present; newly saved records use the
// explicit coverage_dates field above.
const personCoversAssignmentCard = (person: Personnel, assignment: Assignment) => {
  if (person.role !== "photog") return personCoversAssignmentDay(person, assignment);

  const serials = (person.liveu_override || person.contacts?.default_liveu || "")
    .split(/\r?\n/)
    .map((value) => value.replace(/^LiveU(?: S\/N)?:\s*/i, "").trim())
    .filter(Boolean);
  const legacyDayNote = parsedTransmissionLines(assignment.transmission_details)
    .find((line) => serials.includes(line.value))?.note || "";
  const legacyMatch = transmissionDayNoteIncludesAssignmentDate(
    legacyDayNote,
    assignmentDateValue(assignment)
  );

  return legacyMatch ?? personCoversAssignmentDay(person, assignment);
};

const assignmentCardTransmissionLines = (assignment: Assignment) => {
  // "Other" is only for the work order: coverage cards intentionally show
  // the operational shorthand rather than the entered transport detail.
  if (["other", "mimir", "card"].includes(assignment.transmission_type || "")) {
    return [];
  }

  // Fiber is a deliberate replacement for LiveU, so do not derive a camera
  // LiveU line from the assigned photographer.
  if (assignment.transmission_type === "fiber") {
    return parsedTransmissionLines(assignment.transmission_details).map((line) =>
      line.label ? `${line.label}: ${line.value}${line.note}` : line.value
    );
  }

  const activePhotogLiveUs = (assignment.assignment_personnel || [])
    .filter(
      (person) =>
        person.role === "photog" &&
        personCoversAssignmentCard(person, assignment)
    )
    .map((person) => {
      const value = (person.liveu_override || person.contacts?.default_liveu || "").trim();
      if (!value || value.toUpperCase() === "TBD") return null;
      return {
        label: liveuEmailLabel(assignment, person.contacts),
        value,
      };
    })
    .filter((line): line is { label: string; value: string } => Boolean(line));

  const savedLines = parsedTransmissionLines(assignment.transmission_details);

  // A live assignment's saved transmission field may contain every LiveU from
  // a multi-day shoot. On a daily card, use the crew that actually covers
  // this date, but preserve additional transmission units that are not tied
  // to a particular photographer.
  if (activePhotogLiveUs.length) {
    const savedNonPhotogLines = savedLines
      .filter(
        (line) =>
          !activePhotogLiveUs.some(
            (photogLine) =>
              /^LiveU(?: S\/N)?$/i.test(line.label) &&
              photogLine.value === line.value
          )
      )
      .map((line) => (line.label ? `${line.label}: ${line.value}${line.note}` : line.value));

    const liveULines = activePhotogLiveUs
      .filter(
        (line, index, all) =>
          all.findIndex(
            (candidate) =>
              candidate.label === line.label && candidate.value === line.value
          ) === index
      )
      .map((line) => `${line.label}: ${line.value}`);

    return [...savedNonPhotogLines, ...liveULines];
  }

  return savedLines.map((line) =>
    line.label ? `${line.label}: ${line.value}${line.note}` : line.value
  );
};

const securityRequestHtml = (assignments: Assignment[]) => {
  const days = securityRequestedDays(assignments);
  if (!days.length) return "";
  const dateLabel = securityDateRangeLabel(assignments);
  return `<br/><div><b>Security has been requested for ${dateLabel}. The Versant security team will connect with the field team for further details.</b></div>`;
};

const securityRequestText = (assignments: Assignment[]) => {
  const days = securityRequestedDays(assignments);
  if (!days.length) return "";
  return `Security has been requested for ${securityDateRangeLabel(assignments)}. The Versant security team will connect with the field team for further details.`;
};

const buildWorkOrderEmail = (a: Assignment, assignments: Assignment[]) => {
  const relatedAssignments = assignmentGroupMembers(a, assignments);
  const anchor = relatedAssignments[0] || a;

  const freelancer = relatedAssignments.some((assignment) =>
    (assignment.assignment_personnel || []).some(
      (p) => p.contacts?.staff_or_freelance === "freelance"
    )
  );

  const intl = anchor.state === "INTL";
  const basware = intl
    ? "VERSANT.AP.INT@pdf.basware.com"
    : "VERSANT.AP.domestic@pdf.basware.com";

  const dateValue = formatShortDate(anchor.coverage_date || anchor.start_date);

  const locationKey = (assignment: Assignment) =>
    `${workOrderLocation(assignment)}|${assignment.state || ""}`;

  const sameLocationAcrossShoot =
    relatedAssignments.length > 1 &&
    relatedAssignments.every(
      (day) => locationKey(day) === locationKey(relatedAssignments[0])
    );

  const scheduleSignature = (assignment: Assignment) =>
    [
      sameLocationAcrossShoot ? "" : locationKey(assignment),
      assignment.assignment_day_type || "",
      assignment.newsgathering_label || "",
      formatTime(assignment.live_ready_time_et),
      formatTime(assignment.roll_time_et),
      displayTxWindow(assignment),
      usesInzamam(assignment) ? "inzamam" : "",
    ].join("|");

  const scheduleGroups: Assignment[][] = [];

  relatedAssignments.forEach((day) => {
    const lastGroup = scheduleGroups[scheduleGroups.length - 1];

    if (
      lastGroup &&
      scheduleSignature(lastGroup[lastGroup.length - 1]) ===
        scheduleSignature(day)
    ) {
      lastGroup.push(day);
    } else {
      scheduleGroups.push([day]);
    }
  });

  const groupDayLabel = (group: Assignment[]) => {
    const first = assignmentDayLabel(
      group[0]?.coverage_date || group[0]?.start_date
    );
    const last = assignmentDayLabel(
      group[group.length - 1]?.coverage_date ||
        group[group.length - 1]?.start_date
    );

    return first === last ? first : `${first}-${last}`;
  };

  const timingHtml = (day: Assignment) => {
    const localTz = localTzByState[day.state || ""] || "ET";

    if (day.assignment_day_type === "newsgathering") {
      const roll = `${formatTime(day.roll_time_et)} ET${
        localTimeFromET(day.roll_time_et, day.state)
          ? ` | ${localTimeFromET(day.roll_time_et, day.state)}`
          : ""
      }`;

      return `<div><b>Roll Time:</b> ${roll}</div>`;
    }

    const onSite = usesInzamam(day) || day.state === "INTL"
      ? ""
      : `<div><b>On Site:</b> ${onSiteTimeForAssignment(day)} ${localTz}</div>`;

    const hardOutTime = day.special_payload?.hard_out_time_et || "";
    const localLiveReady = localTimeFromET(day.live_ready_time_et, day.state);
    const localHardOut = hardOutTime
      ? localTimeFromET(hardOutTime, day.state)
      : "";
    const liveReady = `${formatTime(day.live_ready_time_et)} ET${
      hardOutTime ? ` - ${formatTime(hardOutTime)} ET` : ""
    }${
      localLiveReady
        ? ` | ${localLiveReady}${localHardOut ? ` - ${localHardOut}` : ""}`
        : ""
    }`;

    return `${onSite}<div><b>Live Ready:</b> ${liveReady}</div>`;
  };

  const scheduleHtml = (() => {
    const parts: string[] = [];

    if (sameLocationAcrossShoot) {
      parts.push(
        `<div><b>Location:</b> ${workOrderLocation(
          relatedAssignments[0]
        )}</div>`
      );
      parts.push(`<br/>`);
    }

    scheduleGroups.forEach((group, index) => {
      const day = group[0];

      if (relatedAssignments.length > 1) {
        parts.push(`<div><b>${groupDayLabel(group).toUpperCase()}</b></div>`);
      }

      if (!sameLocationAcrossShoot) {
        parts.push(`<div><b>Location:</b> ${workOrderLocation(day)}</div>`);
      }

      parts.push(timingHtml(day));

      if (index < scheduleGroups.length - 1) {
        parts.push(`<br/>`);
      }
    });

    return parts.join("");
  })();

  const crewHtml = combinedCrewEntriesForGroup(relatedAssignments)
    .map(
      ({ contact, label, isFreelance, coverageDates }) =>
        `<div><b>${coverageDatePrefix([...coverageDates], relatedAssignments)}${label}:</b> ${htmlContact(contact)}${
          isFreelance ? " <i>(F/L)</i>" : ""
        }</div>`
    )
    .join("");

  const transmissionEntries = parsedTransmissionLines(anchor.transmission_details);
  const showTransmissionDetails = shootUsesLiveUOrFiber(relatedAssignments);
  const transmissionHtml = showTransmissionDetails
    ? transmissionEntries.map(({ label, value, note }) =>
        label
          ? `<div>${label}: <b>${value}</b>${note ? ` ${note}` : ""}</div>`
          : `<div>${value}</div>`
      ).join("")
    : noTxTransmissionLines(relatedAssignments).map((line) => `<div>• ${line}</div>`).join("");

  const html = `
  <div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.35;">

    ${showTransmissionDetails ? `<div><i><b>NOTE:</b> Crews should call into Versant Transmission at 201-735-4300 before firing up their Live U’s. To feed video into WG-A, please call Ingest at 201-735-3333.</i></div><br/>` : ""}

    <div><b><u>${anchor.state}/${anchor.title}</u></b></div>
    ${
      anchor.work_order_number
        ? `<div><b>Crew Request #:</b> ${anchor.work_order_number}</div>`
        : ""
    }
    <div><b>Client:</b> ${anchor.client || "MS NOW"}</div>
    <div><b>Date:</b> ${workOrderDateRange(anchor, assignments)}</div>

    <br/>

    ${scheduleHtml}

    <br/>

    ${crewHtml}

    <br/><div><b>Transmission Details:</b></div>${transmissionHtml}

    ${
      anchor.shoot_details?.trim()
        ? `<br/><div><b>Shoot Details:</b></div><div>${anchor.shoot_details}</div>`
        : ""
    }

    ${securityRequestHtml(relatedAssignments)}

    ${
      freelancer
        ? `
          <br/>

          <div><b>INVOICE INSTRUCTIONS:</b></div>
          <ul>
            <li>Submit one invoice for your labor, gear, and field reimbursements to <b>${basware}</b>, and CC me. <i>(*Please clearly flag reimbursements in the invoice)</i></li>
            <li>Include the following on your invoice:
              <ul>
                <li>Assignment: ${anchor.title}</li>
                <li>Shoot Date: ${dateValue}</li>
                ${
                  anchor.work_order_number
                    ? `<li>Crew Request #: ${anchor.work_order_number}</li>`
                    : ""
                }
                <li>My name and email as your Versant booking contact</li>
              </ul>
            </li>
          </ul>

          <div>If this is your first time working with Versant, please flag me so I can onboard you as a new vendor.</div>

          <br/>

          <div><b>VERSANT STANDARDS:</b></div>
          <ul>
            <li>Versant Media basic field acquisition standards for Sony FX9/FX6/FX3 & Z300 workflows</li>
            <li>1080i/59.94 or 1080p/30p</li>
            <li>Any media shot to card and sent to ingest via hard drive should be shot in 30p.</li>
            <li>For use with LiveU, FX3 HDMI output gets changed to interlaced manually in the menu: Setup &gt; External Output &gt; HDMI Output settings &gt; Output Resolution &gt; 1080i</li>
            <li>If recording to card and feeding to LiveU simultaneously, stay in 59.94i.</li>
            <li>XAVC-I codec</li>
            <li>S-Cinetone Gamma pipeline.</li>
            <li>Stay between Base 800-3200 ISO</li>
            <li>For Multi-camera shoots, one slate or one clap on all cameras simultaneously. All cameras need to be slated once and at the same time. Please do not stop down even if we pause. This should avoid additional sync issues.</li>
            <li>Video settings for DJI cameras, including all drones and Osmo, should be: 1920x1080 60fps OR 1920x1080 30fps</li>
            <li>Set any third party cameras to a 709 Color profile</li>
          </ul>
        `
        : ""
    }
  </div>
  `;

  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<li>/gi, "• ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { html, text };
};

const displayTxWindow = (a: Assignment) => {
  if (["other", "mimir", "card"].includes(a.transmission_type || "")) return "";

  if (isStandbyAssignment(a)) {
    return "08:00 ET - 18:00 ET";
  }

  const usesInzamam = (a.transmission_details || "")
    .toLowerCase()
    .includes("inzamam");

  if (usesInzamam) return "00:00 ET - 23:59 ET";

  if (a.tx_window_start_et && a.tx_window_end_et) {
    return `${formatTime(a.tx_window_start_et)} ET - ${formatTime(
      a.tx_window_end_et
    )} ET`;
  }

  const baseTime =
  a.assignment_day_type === "newsgathering"
    ? a.roll_time_et
    : a.live_ready_time_et;

if (baseTime) {
  return `${subtractMinutes(baseTime, 60)} ET - ${addMinutesToTime(
    baseTime,
    9 * 60
  )} ET`;
}

return "";
};

const noTxWindowNeeded = (a: Assignment) =>
  ["other", "mimir", "card"].includes(a.transmission_type || "");

const addDays = (dateString: string, days: number) => {
  const d = new Date(`${dateString}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const datesBetween = (start: string, end: string) => {
  if (!start) return [];

  const finalEnd = end || start;
  const dates: string[] = [];
  let cursor = start;

  while (cursor <= finalEnd) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }

  return dates;
};

const subtractMinutes = (time?: string | null, mins = 90) => {
  if (!time) return "";

  const [h, m] = time.split(":").map(Number);
  const total = (h * 60 + m - mins + 1440) % 1440;

  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60
  ).padStart(2, "0")}`;
};

const defaultOnSiteLocal = (liveReady?: string | null, state?: string | null) => {
  const localLiveReady = localTimeOnlyFromET(liveReady, state);
  if (!localLiveReady) return "";

  const [hours, minutes] = localLiveReady.split(":").map(Number);
  // Very early calls have a one-hour call time. Every other live shot keeps
  // the standard 90-minute automatic On Site time.
  const isFiveAmOrEarlier = hours * 60 + minutes <= 5 * 60;
  return subtractMinutes(localLiveReady, isFiveAmOrEarlier ? 60 : 90);
};

const onSiteTimeForAssignment = (assignment: Assignment) => {
  const payload = assignment.special_payload || {};
  const savedTime =
    payload.on_site_time_local ||
    // Preserve real values saved before local-time storage was introduced.
    // "08:30" was the old universal default, not an actual scheduled time.
    (payload.on_site_time_et === "08:30" ? "" : payload.on_site_time_et) ||
    "";
  const automaticTime = defaultOnSiteLocal(
    assignment.live_ready_time_et,
    assignment.state
  );

  // A saved automatic time must continue to follow Live Ready. A true
  // override is the only case that should retain its manually chosen value.
  if (!payload.on_site_overridden) return automaticTime || savedTime;

  return savedTime || automaticTime;
};

const localTimeFromET = (time?: string | null, state?: string | null) => {
  if (!time || !state) return "";

  const tz = localTzByState[state] || "ET";
  if (tz === "ET") return "";

  const [h, m] = time.split(":").map(Number);
  const total = (h * 60 + m + offsetHoursFromET[tz] * 60 + 1440) % 1440;

  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60
  ).padStart(2, "0")} ${tz}`;
};

const localTimeOnlyFromET = (time?: string | null, state?: string | null) => {
  if (!time || !state) return "";

  const tz = localTzByState[state] || "ET";
  if (tz === "ET") return time.slice(0, 5);

  const [h, m] = time.split(":").map(Number);
  const total = (h * 60 + m + offsetHoursFromET[tz] * 60 + 1440) % 1440;

  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60
  ).padStart(2, "0")}`;
};

const liveReadyWithHardOut = (assignment: Assignment) => {
  const start = formatTime(assignment.live_ready_time_et);
  const hardOut = formatTime(assignment.special_payload?.hard_out_time_et);
  const localStart = localTimeFromET(assignment.live_ready_time_et, assignment.state);
  const localHardOut = hardOut
    ? localTimeFromET(assignment.special_payload?.hard_out_time_et, assignment.state)
    : "";

  return `${start} ET${hardOut ? ` - ${hardOut} ET` : ""}${
    localStart ? ` | ${localStart}${localHardOut ? ` - ${localHardOut}` : ""}` : ""
  }`;
};

const distanceMiles = (
  lat1?: number | null,
  lon1?: number | null,
  lat2?: number | null,
  lon2?: number | null
) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) {
    return null;
  }

  const r = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;

  return r * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const peopleByRole = (assignment: Assignment, role: string) =>
  assignment.assignment_personnel?.filter((p) => p.role === role) || [];

const reporterLastName = (assignment: Assignment) => {
  const reporter =
    peopleByRole(assignment, "reporter")[0]?.contacts ||
    peopleByRole(assignment, "reporter_producer")[0]?.contacts;

  if (!reporter?.full_name) return "";

  const parts = reporter.full_name.trim().split(" ");
  return parts[parts.length - 1];
};

const isTxWindowOpen = (assignment: Assignment) => {
  if (!assignment.tx_window_start_et || !assignment.tx_window_end_et) return false;

  const nowEt = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/New_York" })
  );

  const current = nowEt.getHours() * 60 + nowEt.getMinutes();

  const [sh, sm] = assignment.tx_window_start_et.slice(0, 5).split(":").map(Number);
  const [eh, em] = assignment.tx_window_end_et.slice(0, 5).split(":").map(Number);

  const start = sh * 60 + sm;
  const end = eh * 60 + em;

  return current >= start && current <= end;
};

const plainContactLine = (p: Contact, label: string) => {
  return `${label}: ${[
    p.full_name,
    p.phone?.trim() || "",
    p.email,
  ]
    .filter(Boolean)
    .join(" | ")}${p.staff_or_freelance === "freelance" ? " (F/L)" : ""}`;
};

const ContactLine = ({ p, label }: { p: Contact; label: string }) => (
  <div>
    {label}: {p.full_name}
    {p.phone?.trim() ? ` | ${p.phone}` : ""}
    {p.email ? (
      <>
        {" | "}
        <a href={`mailto:${p.email}`} className="text-blue-300 underline">
          {p.email}
        </a>
      </>
    ) : null}
    {p.staff_or_freelance === "freelance" ? <em> (F/L)</em> : null}
  </div>
);

function NewsroomClockWall({
  assignments,
  className,
}: {
  assignments: Assignment[];
  className?: string;
}) {
  const [now, setNow] = useState<Date | null>(null);

useEffect(() => {
  setNow(new Date());

  const timer = setInterval(() => {
    setNow(new Date());
  }, 1000);

  return () => clearInterval(timer);
}, []);

if (!now) return null;

  const baseClocks = [
    { label: "New York", tz: "America/New_York" },
    { label: "Los Angeles", tz: "America/Los_Angeles" },
    { label: "Chicago", tz: "America/Chicago" },
    { label: "London", tz: "Europe/London" },
  ];

  const tzByState: Record<string, string> = {
    CA: "America/Los_Angeles",
    WA: "America/Los_Angeles",
    OR: "America/Los_Angeles",
    NV: "America/Los_Angeles",
    AZ: "America/Phoenix",
    CO: "America/Denver",
    UT: "America/Denver",
    NM: "America/Denver",
    MT: "America/Denver",
    WY: "America/Denver",
    ID: "America/Denver",
    TX: "America/Chicago",
    OK: "America/Chicago",
    KS: "America/Chicago",
    NE: "America/Chicago",
    SD: "America/Chicago",
    ND: "America/Chicago",
    MN: "America/Chicago",
    IA: "America/Chicago",
    MO: "America/Chicago",
    AR: "America/Chicago",
    LA: "America/Chicago",
    WI: "America/Chicago",
    IL: "America/Chicago",
    MS: "America/Chicago",
    AL: "America/Chicago",
    TN: "America/Chicago",
    KY: "America/New_York",
    FL: "America/New_York",
    GA: "America/New_York",
    SC: "America/New_York",
    NC: "America/New_York",
    VA: "America/New_York",
    WV: "America/New_York",
    OH: "America/New_York",
    MI: "America/New_York",
    IN: "America/New_York",
    PA: "America/New_York",
    NY: "America/New_York",
    NJ: "America/New_York",
    CT: "America/New_York",
    RI: "America/New_York",
    MA: "America/New_York",
    VT: "America/New_York",
    NH: "America/New_York",
    ME: "America/New_York",
    MD: "America/New_York",
    DE: "America/New_York",
    DC: "America/New_York",
    AK: "America/Anchorage",
    HI: "Pacific/Honolulu",
  };

  const knownBaseTimeZones = new Set(baseClocks.map((c) => c.tz));

  const extraClocks = assignments
    .map((a) => {
      const state = a.state || "";
      const city = a.city || a.location_label || "";
      const tz =
        state === "INTL"
          ? null
          : tzByState[state] || null;

      return {
        label: city || state || a.title,
        tz,
      };
    })
    .filter((clock) => clock.tz && !knownBaseTimeZones.has(clock.tz))
    .filter(
      (clock, index, self) =>
        self.findIndex((c) => c.tz === clock.tz) === index
    ) as { label: string; tz: string }[];

  const tzOrder: Record<string, number> = { "Pacific/Honolulu": 0, "America/Anchorage": 1, "America/Los_Angeles": 2, "America/Phoenix": 3, "America/Denver": 4, "America/Chicago": 5, "America/New_York": 6, "Europe/London": 7 };
  const clocks = [...baseClocks, ...extraClocks].sort((a, b) => (tzOrder[a.tz] ?? 99) - (tzOrder[b.tz] ?? 99));

  const getParts = (tz: string) => {
    const time = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(now);

    const [hour, minute, second] = time.split(":").map(Number);

    return { time, hour, minute, second };
  };

  return (
    <div className={className || "mb-5 p-2"}>

      <div className="flex flex-wrap justify-center gap-5">
        {clocks.map((clock) => {
          const { time, hour, minute, second } = getParts(clock.tz);

          const hourDeg = ((hour % 12) + minute / 60) * 30;
          const minuteDeg = (minute + second / 60) * 6;
          const secondDeg = second * 6;

          return (
            <div
              key={clock.tz}
              className="flex w-32 flex-col items-center rounded-lg border border-slate-700 bg-slate-900/80 p-3"
            >
              <div className="mb-2 text-xs font-bold uppercase text-slate-300">
                {clock.label}
              </div>

              <div className="relative h-24 w-24 rounded-full border-2 border-slate-500 bg-slate-900 shadow-inner">
                <div className="absolute left-1/2 top-1 h-2 w-px -translate-x-1/2 bg-slate-400" />
                <div className="absolute bottom-1 left-1/2 h-2 w-px -translate-x-1/2 bg-slate-400" />
                <div className="absolute left-1 top-1/2 h-px w-2 -translate-y-1/2 bg-slate-400" />
                <div className="absolute right-1 top-1/2 h-px w-2 -translate-y-1/2 bg-slate-400" />

                <div
                  className="absolute left-1/2 top-1/2 h-5 w-1 origin-bottom rounded bg-slate-200"
                  style={{
                    transform: `translate(-50%, -100%) rotate(${hourDeg}deg)`,
                  }}
                />

                <div
                  className="absolute left-1/2 top-1/2 h-7 w-0.5 origin-bottom rounded bg-slate-100"
                  style={{
                    transform: `translate(-50%, -100%) rotate(${minuteDeg}deg)`,
                  }}
                />

                <div
                  className="absolute left-1/2 top-1/2 h-8 w-px origin-bottom bg-red-500"
                  style={{
                    transform: `translate(-50%, -100%) rotate(${secondDeg}deg)`,
                  }}
                />

                <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500" />
              </div>

              <div className="mt-2 font-mono text-xs text-cyan-300">
                {time}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FreelancerMap({
  freelancers,
  onSelect,
  assignmentLat,
  assignmentLng,
  getDistance,
  getWorkedWith,
}: {
  freelancers: Contact[];
  onSelect: (id: string) => void;
  assignmentLat: number | null;
  assignmentLng: number | null;
  getDistance: (c: Contact) => number | null;
  getWorkedWith: (c: Contact) => string;
}) {
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const map = useRef<mapboxgl.Map | null>(null);

  useEffect(() => {
    if (!mapContainer.current) return;
    if (map.current) return;
    if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN) return;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center:
        assignmentLng && assignmentLat
          ? [assignmentLng, assignmentLat]
          : [-98, 39],
      zoom: assignmentLng && assignmentLat ? 7 : 3,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), "top-right");
  }, [assignmentLat, assignmentLng]);

  useEffect(() => {
    if (!map.current) return;

    const markers: mapboxgl.Marker[] = [];

    if (assignmentLat != null && assignmentLng != null) {
      const storyEl = document.createElement("div");
      storyEl.textContent = "STORY";
      storyEl.style.background = "#ef4444";
      storyEl.style.color = "white";
      storyEl.style.border = "2px solid white";
      storyEl.style.borderRadius = "999px";
      storyEl.style.padding = "6px 10px";
      storyEl.style.fontSize = "11px";
      storyEl.style.fontWeight = "800";

      markers.push(
        new mapboxgl.Marker({ element: storyEl })
          .setLngLat([assignmentLng, assignmentLat])
          .addTo(map.current)
      );

      map.current.flyTo({
        center: [assignmentLng, assignmentLat],
        zoom: 7,
        essential: true,
      });
    }

    freelancers.forEach((f, index) => {
      if (f.latitude == null || f.longitude == null) return;

      const el = document.createElement("button");
      el.type = "button";
      el.textContent = f.full_name;

      if (index <= 4) el.style.background = "#16a34a";
      else if (index <= 14) el.style.background = "#ca8a04";
      else el.style.background = "#dc2626";

      el.style.color = "white";
      el.style.border = "2px solid white";
      el.style.borderRadius = "999px";
      el.style.padding = "6px 10px";
      el.style.fontSize = "11px";
      el.style.fontWeight = "700";
      el.style.cursor = "pointer";
      el.style.whiteSpace = "nowrap";

      el.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        onSelect(f.id);
      });

      markers.push(
        new mapboxgl.Marker({ element: el, anchor: "bottom" })
          .setLngLat([Number(f.longitude), Number(f.latitude)])
          .addTo(map.current!)
      );
    });

    return () => markers.forEach((marker) => marker.remove());
  }, [freelancers, assignmentLat, assignmentLng, onSelect]);

  return (
    <div className="relative">
      <div ref={mapContainer} className="h-[420px] w-full rounded-xl" />
    </div>
  );
}

function CoverageMap({
  assignments,
  showLiveDots,
  onOpenRem,
  fillAvailableHeight = false,
}: {
  assignments: Assignment[];
  showLiveDots: boolean;
  onOpenRem: (assignment: Assignment) => void;
  fillAvailableHeight?: boolean;
}) {

  const mapContainer = useRef<HTMLDivElement | null>(null);
  const map = useRef<mapboxgl.Map | null>(null);

  useEffect(() => {
    if (!mapContainer.current) return;
    if (map.current) return;
    if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN) return;

    const first = assignments.find((a) => a.latitude && a.longitude);

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center:
        first?.longitude && first?.latitude
          ? [Number(first.longitude), Number(first.latitude)]
          : [-98, 39],
      zoom: first ? 5 : 3,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), "top-right");
  }, []);

  // The desk map is allowed to grow and shrink with the browser viewport.
  // Mapbox needs an explicit resize after its flex container changes height.
  useEffect(() => {
    if (!mapContainer.current || !map.current) return;
    const observer = new ResizeObserver(() => map.current?.resize());
    observer.observe(mapContainer.current);
    map.current.resize();
    return () => observer.disconnect();
  }, [fillAvailableHeight]);

  useEffect(() => {
    if (!map.current) return;

    const markers: mapboxgl.Marker[] = [];

    const validAssignments = assignments.filter(
      (a) => a.latitude != null && a.longitude != null
    );

    const grouped = validAssignments.reduce(
      (groups: Record<string, Assignment[]>, a) => {
        const key =
          a.city && a.state
            ? `${a.city.toLowerCase()}|${a.state}`
            : `${Number(a.latitude).toFixed(4)}|${Number(a.longitude).toFixed(4)}`;

        if (!groups[key]) groups[key] = [];
        groups[key].push(a);
        return groups;
      },
      {}
    );

    Object.values(grouped).forEach((group) => {
      const anchor = group[0];

      const wrapper = document.createElement("div");
      wrapper.style.background = "transparent";
      wrapper.style.border = "0";
      wrapper.style.padding = "0";
      wrapper.style.margin = "0";
      wrapper.style.pointerEvents = "auto";
      wrapper.style.cursor = "pointer";

      const rows = group
        .map((a) => {
          const reporters = [
            ...realPeopleByRole(a, "reporter").map((p) => p.contacts),
            ...realPeopleByRole(a, "reporter_producer").map((p) => p.contacts),
          ]
            .filter(
              (r, index, self) =>
                r && self.findIndex((x) => x.id === r.id) === index
            )
            .slice(0, 3);

          const reporterNames = reporters
            .map((r) => r.full_name.split(" ").slice(-1)[0])
            .join(" / ");

          const photos = reporters.length
            ? reporters
                .map((r, index) => {
                  const headshot = r.headshot_url?.trim();
                  const initial = r.full_name?.[0] || "R";

                  return headshot
                    ? `<img src="${headshot}" style="
                        width:26px;
                        height:26px;
                        border-radius:999px;
                        object-fit:cover;
                        border:1.5px solid rgba(125,211,252,.95);
                        margin-left:${index === 0 ? "0" : "-8px"};
                        background:#0f172a;
                      "/>`
                    : `<div style="
                        width:26px;
                        height:26px;
                        border-radius:999px;
                        display:flex;
                        align-items:center;
                        justify-content:center;
                        background:#0f172a;
                        border:1.5px solid rgba(125,211,252,.95);
                        font-size:10px;
                        font-weight:800;
                        margin-left:${index === 0 ? "0" : "-8px"};
                      ">${initial}</div>`;
                })
                .join("")
            : "";

          const liveDot =
            showLiveDots && isTxWindowOpen(a)
              ? `<span style="
                  display:inline-block;
                  width:8px;
                  height:8px;
                  border-radius:999px;
                  background:#ef4444;
                  box-shadow:0 0 8px rgba(239,68,68,.9);
                  margin-left:5px;
                "></span>`
              : "";

          return `
            <div style="
              display:flex;
              align-items:center;
              gap:7px;
              padding:5px 8px;
              max-width:250px;
              ${group.length > 1 ? "border-bottom:1px solid rgba(125,211,252,.18);" : ""}
            ">
              <div style="display:flex; flex-shrink:0;">${photos}</div>

              <div style="
                min-width:0;
                overflow:hidden;
                line-height:1.1;
              ">
                <div style="
                  font-size:10px;
                  font-weight:900;
                  letter-spacing:.04em;
                  text-transform:uppercase;
                  color:#e0f2fe;
                  white-space:normal;
                  overflow:visible;
                  text-overflow:clip;
                  max-width:220px;
                ">
                  ${a.state ? `${a.state}/` : ""}${a.title}${liveDot}
                </div>

                <div style="
                  font-size:9px;
                  color:#7dd3fc;
                  font-weight:700;
                  white-space:normal;
                  overflow:visible;
                  text-overflow:clip;
                  max-width:220px;
                ">
                  ${reporterNames}
                </div>
              </div>
            </div>
          `;
        })
        .join("");

wrapper.innerHTML = `
  <div style="
    display:flex;
    flex-direction:column;
    gap:6px;
    align-items:flex-start;
  ">
    ${group
      .map((item) => {
        const allReportersForMap = [
          ...realPeopleByRole(item, "reporter").map((p) => p.contacts),
          ...realPeopleByRole(item, "reporter_producer").map((p) => p.contacts),
        ];

        const reportersForMap = allReportersForMap
          .filter(
            (reporter, index, self) =>
              reporter &&
              self.findIndex((r) => r.id === reporter.id) === index
          )
          .slice(0, 3);

        const reporterNames = reportersForMap
          .map((r) => r.full_name.split(" ").slice(-1)[0])
          .join(" / ");

        return `
          <div
            data-assignment-id="${item.id}"
            style="
            display:flex;
            align-items:center;
            gap:8px;
            background:linear-gradient(135deg, rgba(15,23,42,.96), rgba(30,41,59,.94));
            border:1px solid rgba(125,211,252,.8);
            box-shadow:0 0 18px rgba(56,189,248,.35), inset 0 0 12px rgba(14,165,233,.12);
            color:white;
            border-radius:999px;
            padding:6px 12px 6px 6px;
            font-family:Arial, sans-serif;
            min-width:180px;
            max-width:280px;
          ">
            <div style="display:flex; margin-right:2px;">
              ${reportersForMap
                .map((r, index) => {
                  const initials = r.full_name
                    .split(" ")
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  const headshot = r.headshot_url?.trim() || "";

                  return headshot
                    ? `<img src="${headshot}" style="
                        width:34px;
                        height:34px;
                        border-radius:999px;
                        object-fit:cover;
                        border:2px solid rgba(125,211,252,.95);
                        box-shadow:0 0 10px rgba(125,211,252,.65);
                        margin-left:${index === 0 ? "0" : "-10px"};
                        background:#0f172a;
                      "/>`
                    : `<div style="
                        width:34px;
                        height:34px;
                        border-radius:999px;
                        display:flex;
                        align-items:center;
                        justify-content:center;
                        background:#0f172a;
                        border:2px solid rgba(125,211,252,.95);
                        font-size:11px;
                        font-weight:800;
                        margin-left:${index === 0 ? "0" : "-10px"};
                      ">${initials || "R"}</div>`;
                })
                .join("")}
            </div>

            <div style="line-height:1.15; overflow:hidden;">
              <div style="
                font-size:11px;
                font-weight:900;
                letter-spacing:.04em;
                text-transform:uppercase;
                color:#e0f2fe;
                white-space:normal;
                overflow:visible;
              ">
                ${item.state}/${item.title}
              </div>

              <div style="
                font-size:10px;
                color:#7dd3fc;
                font-weight:700;
                white-space:normal;
              ">
                ${reporterNames || item.location_label || ""}
              </div>
            </div>

            ${
              showLiveDots && isTxWindowOpen(item)
                ? `<span style="
                    width:10px;
                    height:10px;
                    border-radius:999px;
                    background:#ef4444;
                    border:2px solid white;
                    box-shadow:0 0 10px rgba(239,68,68,.9);
                    flex-shrink:0;
                  "></span>`
                : ""
            }
          </div>
        `;
      })
      .join("")}
  </div>
`;
wrapper.querySelectorAll("[data-assignment-id]").forEach((card) => {
  card.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();

    const assignmentId = (card as HTMLElement).dataset.assignmentId;
    const clickedAssignment = group.find((item) => item.id === assignmentId);

    if (clickedAssignment) {
      onOpenRem(clickedAssignment);
    }
  });
  card.addEventListener("dblclick", (event) => {
    event.preventDefault();
    event.stopPropagation();

    const assignmentId = (card as HTMLElement).dataset.assignmentId;
    const clickedAssignment = group.find((item) => item.id === assignmentId);
    if (!clickedAssignment || !map.current) return;

    const crew = combinedCrewEntries(clickedAssignment)
      .map(({ contact, label }) => `<div>${label}: ${htmlContact(contact)}</div>`)
      .join("");
    const details = clickedAssignment.special_type === "custom_remote"
      ? String(clickedAssignment.special_payload?.custom_html || "")
      : crew;
    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: true, offset: 18, maxWidth: "none" })
      .setLngLat([Number(clickedAssignment.longitude), Number(clickedAssignment.latitude)])
      .setHTML(`
        <div style="font-family:Arial,sans-serif;font-size:13px;line-height:1.55;min-width:560px;white-space:nowrap;">
          <div style="font-weight:700;text-decoration:underline;">${clickedAssignment.state ? `${clickedAssignment.state}/` : ""}${clickedAssignment.title}</div>
          <div>Location: ${workOrderLocation(clickedAssignment)}</div>
          ${clickedAssignment.assignment_day_type === "live" ? `<div>On Site: ${onSiteTimeForAssignment(clickedAssignment)} ${localTzByState[clickedAssignment.state || ""] || "ET"}</div><div>Live Ready: ${formatTime(clickedAssignment.live_ready_time_et)} ET</div>` : `<div>Roll Time: ${formatTime(clickedAssignment.roll_time_et)} ET</div>`}
          ${details}
          ${displayTxWindow(clickedAssignment) ? `<div>TX Window: ${displayTxWindow(clickedAssignment)}</div>` : ""}
        </div>`)
      .addTo(map.current);
    const popupContent = popup.getElement()?.querySelector(".mapboxgl-popup-content") as HTMLElement | null;
    if (popupContent) {
      popupContent.style.background = "#0f172a";
      popupContent.style.color = "#f8fafc";
      popupContent.style.border = "1px solid #334155";
      popupContent.style.borderRadius = "10px";
      popupContent.style.boxShadow = "0 16px 40px rgba(0,0,0,.55)";
      popupContent.style.maxWidth = "none";
      popupContent.style.padding = "12px 16px";
    }
    const popupTip = popup.getElement()?.querySelector(".mapboxgl-popup-tip") as HTMLElement | null;
    if (popupTip) popupTip.style.borderTopColor = "#0f172a";
    map.current.once("click", () => popup.remove());
  });
});
      markers.push(
        new mapboxgl.Marker({
          element: wrapper,
          anchor: "center",
          offset: [0, 0],
        })
          .setLngLat([Number(anchor.longitude), Number(anchor.latitude)])
          .addTo(map.current!)
      );
    });

    return () => markers.forEach((marker) => marker.remove());
  }, [assignments, showLiveDots]);

  return (
    <div className={`relative overflow-hidden rounded-xl border border-slate-700 ${fillAvailableHeight ? "h-full min-h-0" : "mb-4"}`}>
      <div ref={mapContainer} className={fillAvailableHeight ? "h-full w-full" : "h-[900px] w-full"} />
    </div>
  );
}

const assignmentSortTime = (a: Assignment) => {
  if (a.assignment_day_type === "newsgathering") return "99:99";
  return formatTime(a.live_ready_time_et) || "99:98";
};

const assignmentPriority = (a: Assignment) => {
  const title = a.title.toLowerCase();
  const location = (smartLocation(a.location_label, a.city, a.state)).toLowerCase();

  if (title.includes("white house") || location.includes("white house")) return 0;
  if (title.includes("capitol hill") || location.includes("capitol hill")) return 1;
  if (a.state === "INTL") return 3;
  if (isStandbyAssignment(a)) return 4;
  // Non-live transmission shoots belong below all operational coverage.
  if (noTxWindowNeeded(a)) return 6;
  if (a.assignment_day_type === "newsgathering") return 5;
  return 2;
};

const sortAssignmentsForCoverage = (items: Assignment[]) =>
  [...items].sort((a, b) => {
    const pa = assignmentPriority(a);
    const pb = assignmentPriority(b);

    if (pa !== pb) return pa - pb;

    return assignmentSortTime(a).localeCompare(assignmentSortTime(b));
  });

export default function Home() {
  const [activeTab, setActiveTab] = useState<"today" | "tomorrow" | "planning" | "archive">(
    "today"
  );

  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(
    null
  );

  const [session, setSession] = useState<any>(null);
const [loginEmail, setLoginEmail] = useState("");
const [loginPassword, setLoginPassword] = useState("");
const [loginError, setLoginError] = useState("");
type MissionControlUserType = "admin" | "logistics" | "desk";
type MissionControlPortalRole = MissionControlUserType | "field_ops" | "dc_field_ops" | "west_coast_field_ops" | "producer" | "reporter" | "staff_photog";

type MissionControlUserRow = {
  user_id: string;
  email: string;
  display_name?: string | null;
  user_type: MissionControlUserType;
  created_at?: string | null;
};

type ClientCommsRecipient = {
  id: string;
  client: string;
  display_name?: string | null;
  email: string;
};

const [userType, setUserType] = useState<MissionControlUserType | null>(null);
const [portalRole, setPortalRole] = useState<MissionControlPortalRole | null>(null);
const [showDeskView, setShowDeskView] = useState(false);
const [isFieldOpsView, setIsFieldOpsView] = useState(false);
const [fieldOpsCalendarMode, setFieldOpsCalendarMode] = useState<"month" | "week">("month");
const [fieldOpsCalendarMonth, setFieldOpsCalendarMonth] = useState(() => new Date());
const [fieldOpsWeekStart, setFieldOpsWeekStart] = useState(() => new Date().toISOString().slice(0, 10));
const [fieldOpsSelectedDate, setFieldOpsSelectedDate] = useState<string | null>(null);
const [fieldOpsMapDate, setFieldOpsMapDate] = useState(() => new Date().toISOString().slice(0, 10));
const [mobileSection, setMobileSection] = useState<"assignments" | "map" | "rems" | "more">("assignments");
const [manageUsersOpen, setManageUsersOpen] = useState(false);
const [adminSection, setAdminSection] = useState<"home" | "users" | "personnel" | "client_comms" | "reports">("home");
const [managedUsers, setManagedUsers] = useState<MissionControlUserRow[]>([]);
const [managedUserNamesByEmail, setManagedUserNamesByEmail] = useState<Record<string, string>>({});
const [manageUsersLoading, setManageUsersLoading] = useState(false);
const [newUserName, setNewUserName] = useState("");
const [newUserEmail, setNewUserEmail] = useState("");
const [newUserType, setNewUserType] = useState<MissionControlUserType>("desk");
const [addingUser, setAddingUser] = useState(false);
const [editingManagedUserId, setEditingManagedUserId] = useState<string | null>(null);
const [editingManagedUserName, setEditingManagedUserName] = useState("");
const [editingManagedUserEmail, setEditingManagedUserEmail] = useState("");
const [savingManagedUser, setSavingManagedUser] = useState(false);
const [passwordResetSending, setPasswordResetSending] = useState(false);
const [passwordResetSent, setPasswordResetSent] = useState(false);
const [personnelSearch, setPersonnelSearch] = useState("");
const [clientCommsRecipients, setClientCommsRecipients] = useState<ClientCommsRecipient[]>([]);
const [clientCommsClient, setClientCommsClient] = useState<AssignmentClient>("MS NOW");
const [clientCommsName, setClientCommsName] = useState("");
const [clientCommsEmail, setClientCommsEmail] = useState("");

useEffect(() => {
  supabase.auth.getSession().then(({ data }) => {
    setSession(data.session);
  });

  const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
    setSession(session);
  });

  return () => listener.subscription.unsubscribe();
}, []);

useEffect(() => {
  const loadUserType = async () => {
    if (!session?.user?.id) {
      setUserType(null);
      setPortalRole(null);
      return;
    }

    const { data, error } = await supabase
      .from("mission_control_users")
      .select("user_type, portal_role")
      .eq("user_id", session.user.id)
      .maybeSingle();

    if (error) {
      console.error("User type load error:", error);
      // Fail closed: users without a readable logistics role get desk-only access.
      setUserType("desk");
      setPortalRole("desk");
      return;
    }

    const loadedType = data?.user_type as MissionControlUserType | undefined;
    const loadedPortalRole = data?.portal_role as MissionControlPortalRole | undefined;
    const fieldOpsRoute = new URLSearchParams(window.location.search).get("view") === "fieldops";
    const fieldOpsRole = ["field_ops", "dc_field_ops", "west_coast_field_ops"].includes(loadedPortalRole || "");
    const canOpenFieldOps = fieldOpsRole || loadedType === "admin" || loadedType === "logistics";
    setIsFieldOpsView(fieldOpsRoute && canOpenFieldOps);
    setUserType(
      fieldOpsRoute && canOpenFieldOps
        ? "logistics"
        : loadedType === "admin" || loadedType === "logistics" || loadedType === "desk"
        ? loadedType
        : "desk"
    );
    setPortalRole(
      ["admin", "logistics", "desk", "field_ops", "dc_field_ops", "west_coast_field_ops", "producer", "reporter", "staff_photog"].includes(loadedPortalRole || "")
        ? loadedPortalRole!
        : (loadedType === "admin" || loadedType === "logistics" || loadedType === "desk" ? loadedType : "desk")
    );
  };

  loadUserType();
}, [session?.user?.id]);

useEffect(() => {
  if (!portalRole || ["admin", "logistics", "desk"].includes(portalRole)) return;
  if (new URLSearchParams(window.location.search).get("view") === "fieldops") return;
  // Producer/reporter request links intentionally open the existing request
  // workflow rather than bouncing straight back into their portal.
  if (new URLSearchParams(window.location.search).get("v2") === "request") return;
  if (new URLSearchParams(window.location.search).get("edit")) return;
  window.location.assign("/operations");
}, [portalRole]);

useEffect(() => {
  if (userType === "admin" && new URLSearchParams(window.location.search).get("view") === "desk") {
    setShowDeskView(true);
  }
}, [userType]);

const loadManagedUsers = async () => {
  if (userType !== "admin") return;

  setManageUsersLoading(true);

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error("Your Mission Control session expired. Log in again.");

    const response = await fetch("/api/admin/invite-user", {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload?.error || "Could not load Mission Control users.");

    setManagedUsers((payload?.users || []) as MissionControlUserRow[]);
  } catch (error: any) {
    console.error("Manage users load error:", error);
    window.alert(error?.message || "Could not load Mission Control users.");
  } finally {
    setManageUsersLoading(false);
  }
};

const loadManagedUserDirectory = async () => {
  if (userType !== "admin" && userType !== "logistics") return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return;
    const response = await fetch("/api/admin/user-directory", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) return;
    const payload = await response.json().catch(() => ({}));
    const names = Object.fromEntries(
      (payload?.users || [])
        .filter((row: MissionControlUserRow) => row.email)
        .map((row: MissionControlUserRow) => [
          row.email.toLowerCase(),
          row.display_name || row.email.split("@")[0],
        ])
    );
    setManagedUserNamesByEmail(names);
  } catch (error) {
    console.warn("User directory load error:", error);
  }
};

useEffect(() => {
  loadManagedUserDirectory();
}, [userType, session?.access_token]);

const openManageUsers = async () => {
  setAdminSection("home");
  setManageUsersOpen(true);
};

const setManagedUserType = async (userId: string, nextType: MissionControlUserType) => {
  const { error } = await supabase
    .from("mission_control_users")
    .update({
      user_type: nextType,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);

  if (error) {
    console.error("Manage users update error:", error);
    window.alert("Could not update user access: " + error.message);
    return;
  }

  setManagedUsers((rows) =>
    rows.map((row) =>
      row.user_id === userId ? { ...row, user_type: nextType } : row
    )
  );

  setStatus("User access updated ✅");
};

const startEditingManagedUser = (row: MissionControlUserRow) => {
  setEditingManagedUserId(row.user_id);
  setEditingManagedUserName(row.display_name || "");
  setEditingManagedUserEmail(row.email || "");
};

const saveManagedUserDetails = async (row: MissionControlUserRow) => {
  const name = editingManagedUserName.trim();
  const email = editingManagedUserEmail.trim().toLowerCase();
  if (!email) {
    window.alert("Enter an email address.");
    return;
  }

  setSavingManagedUser(true);
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error("Your Mission Control session expired. Log in again.");

    const response = await fetch("/api/admin/update-user", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ userId: row.user_id, name, email }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        payload?.error ||
          `User update route returned ${response.status}. Confirm app/api/admin/update-user/route.ts is deployed.`
      );
    }

    setManagedUsers((rows) => rows.map((existing) =>
      existing.user_id === row.user_id
        ? { ...existing, display_name: name || null, email }
        : existing
    ));
    setEditingManagedUserId(null);
    setStatus("Mission Control user updated ✅");
  } catch (error: any) {
    console.error("Manage user update error:", error);
    window.alert(error?.message || "Could not update Mission Control user.");
  } finally {
    setSavingManagedUser(false);
  }
};

const deleteMissionControlUser = async (row: MissionControlUserRow) => {
  if (row.user_id === session?.user?.id) {
    window.alert("You cannot delete your own Mission Control account while signed in.");
    return;
  }

  if (!window.confirm(`Delete ${row.email} from Mission Control? This removes their login and access.`)) {
    return;
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error("Your Mission Control session expired. Log in again.");

    const response = await fetch("/api/admin/invite-user", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ userId: row.user_id }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload?.error || "Could not delete Mission Control user.");

    setManagedUsers((rows) => rows.filter((existing) => existing.user_id !== row.user_id));
    setStatus("Mission Control user deleted ✅");
  } catch (error: any) {
    console.error("Delete Mission Control user error:", error);
    window.alert(error?.message || "Could not delete Mission Control user.");
  }
};

const sendPasswordReset = async () => {
  const email = loginEmail.trim();

  if (!email) {
    setLoginError("Enter your email address first.");
    return;
  }

  setPasswordResetSending(true);
  setPasswordResetSent(false);
  setLoginError("");

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });

  setPasswordResetSending(false);

  if (error) {
    setLoginError(error.message);
    return;
  }

  setPasswordResetSent(true);
};

const addMissionControlUser = async () => {
  const email = newUserEmail.trim().toLowerCase();

  if (!email) {
    window.alert("Enter an email address.");
    return;
  }

  setAddingUser(true);

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;

    if (!accessToken) {
      throw new Error("Your Mission Control session expired. Log in again.");
    }

    const response = await fetch("/api/admin/invite-user", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        name: newUserName.trim(),
        email,
        userType: newUserType,
      }),
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(payload?.error || "Could not add Mission Control user.");
    }

    setNewUserName("");
    setNewUserEmail("");
    setNewUserType("desk");
    await loadManagedUsers();
    window.alert(`Invite sent to ${email}`);
  } catch (error: any) {
    console.error("Add Mission Control user error:", error);
    window.alert(error?.message || "Could not add Mission Control user.");
  } finally {
    setAddingUser(false);
  }
};

const [assignmentNotes, setAssignmentNotes] = useState("");

const [archiveDate, setArchiveDate] = useState("");
const [archivePersonId, setArchivePersonId] = useState("");
const [archivePersonSearch, setArchivePersonSearch] = useState("");
const [archivePersonSuggestions, setArchivePersonSuggestions] = useState<string[]>([]);
const [archiveAssignmentSearch, setArchiveAssignmentSearch] = useState("");
const [archiveLocationSearch, setArchiveLocationSearch] = useState("");
const [archiveLocationSuggestions, setArchiveLocationSuggestions] = useState<string[]>([]);
const [archiveClient, setArchiveClient] = useState("");
const [archiveResults, setArchiveResults] = useState<Assignment[]>([]);
const [archiveHasSearched, setArchiveHasSearched] = useState(false);
const [pendingAssignmentsCollapsed, setPendingAssignmentsCollapsed] = useState(true);
const [reportStartDate, setReportStartDate] = useState(() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
});
const [reportEndDate, setReportEndDate] = useState(() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
});

const [shootDetails, setShootDetails] = useState("");

const [activeRemAssignment, setActiveRemAssignment] = useState<Assignment | null>(null);
const [deskSelectedRem, setDeskSelectedRem] = useState<{ label: string; remId: string; url: string } | null>(null);
const [airFeedUrl] = useState(
  ""
);

const mutedFeedUrl = (url?: string | null) => {
  if (!url) return "";

  try {
    const parsed = new URL(url);
    parsed.searchParams.set("autoplay", "true");
    parsed.searchParams.set("mute", "true");
    parsed.searchParams.set("subtitle", "none");
    parsed.searchParams.set("captions", "false");
    parsed.searchParams.set("cc", "off");
    return parsed.toString();
  } catch {
    return url;
  }
};

const mobileFeedUrl = (url?: string | null) => {
  if (!url) return "";

  try {
    const parsed = new URL(url);
    parsed.searchParams.set("autoplay", "true");
    parsed.searchParams.set("mute", "true");
    parsed.searchParams.set("subtitle", "none");
    parsed.searchParams.set("captions", "false");
    parsed.searchParams.set("cc", "off");
    parsed.searchParams.set("playsinline", "true");

    if (
      typeof navigator !== "undefined" &&
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      parsed.pathname.toLowerCase().includes("play.html")
    ) {
      parsed.searchParams.set("forcetype", "hls");
    }

    return parsed.toString();
  } catch {
    return url;
  }
};


  const [crewRequestPanelOpen, setCrewRequestPanelOpen] = useState(false);
const [nativeRequestOpen, setNativeRequestOpen] = useState(false);
const [nativeRequestEditingId, setNativeRequestEditingId] = useState<string | null>(null);
const [nativeRequestEditingRequestId, setNativeRequestEditingRequestId] = useState<string | null>(null);
const [nativeRequestEditingGroupId, setNativeRequestEditingGroupId] = useState<string | null>(null);
const [nativeRequestTalentIds, setNativeRequestTalentIds] = useState<string[]>([]);
const [nativeRequestProducerIds, setNativeRequestProducerIds] = useState<string[]>([]);
const [nativeRequestNotifyIds, setNativeRequestNotifyIds] = useState<string[]>([]);
const [nativeRequestContactSearches, setNativeRequestContactSearches] = useState<Record<string, string>>({});
const [nativeRequestCoverageDates, setNativeRequestCoverageDates] = useState<Record<string, string[]>>({});
const [nativeRequestCoverageEditing, setNativeRequestCoverageEditing] = useState<string[]>([]);
const [nativeRequestDrone, setNativeRequestDrone] = useState(false);
const [nativeRequestDroneDates, setNativeRequestDroneDates] = useState<string[]>([]);
const [nativeRequestAudioDates, setNativeRequestAudioDates] = useState<string[]>([]);
const [nativeRequestSecurityDates, setNativeRequestSecurityDates] = useState<string[]>([]);
const [nativeRequestTransmission, setNativeRequestTransmission] = useState<string>("liveu");
const [nativeRequestOtherTransmission, setNativeRequestOtherTransmission] = useState("");
const [nativeRequestSubmitting, setNativeRequestSubmitting] = useState(false);
const [nativeRequestType, setNativeRequestType] = useState<"live" | "newsgathering">("live");
const [nativeRequestLiveReady, setNativeRequestLiveReady] = useState("");
const [nativeRequestRollTime, setNativeRequestRollTime] = useState("");
const [nativeRequestFirmness, setNativeRequestFirmness] = useState<"firm" | "tentative">("firm");
const [nativeRequestCameraCount, setNativeRequestCameraCount] = useState(1);
const [nativeRequestSpecialGear, setNativeRequestSpecialGear] = useState("");
const [nativeResourceDatesOpen, setNativeResourceDatesOpen] = useState<"audio" | "drone" | "security" | null>(null);

  useEffect(() => {
    if (!crewRequestPanelOpen || typeof window === "undefined" || window.innerWidth >= 768) return;
    const timer = window.setTimeout(() => {
      document.getElementById("assignment-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [crewRequestPanelOpen]);

  const [title, setTitle] = useState("");
  const [isMultiDay, setIsMultiDay] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dayBlocks, setDayBlocks] = useState<DayBlock[]>([]);
  const [dateRangePickerOpen, setDateRangePickerOpen] = useState(false);
  const [dateRangePickerMonth, setDateRangePickerMonth] = useState(() => new Date());
  const [pendingDateRangeStart, setPendingDateRangeStart] = useState<string | null>(null);
  const selectDateRangeDate = (nextDate: string) => {
    if (!pendingDateRangeStart) {
      setPendingDateRangeStart(nextDate);
      return;
    }
    const previousDates = dayBlocks.map((day) => day.date).filter(Boolean);
    const nextStart = nextDate < pendingDateRangeStart ? nextDate : pendingDateRangeStart;
    const nextEnd = nextDate < pendingDateRangeStart ? pendingDateRangeStart : nextDate;
    carryFinalDayCoverageToExtendedDates(previousDates, datesBetween(nextStart, nextEnd));
    setStartDate(nextStart);
    setEndDate(nextEnd);
    setIsMultiDay(nextEnd !== nextStart);
    setDateRangePickerOpen(false);
    setPendingDateRangeStart(null);
  };

  useEffect(() => {
    if (!nativeRequestOpen) return;
    const openResourceDates = (event: MouseEvent) => {
      if (datesBetween(startDate, endDate || startDate).length <= 1) return;
      const button = (event.target as HTMLElement).closest("button");
      const label = button?.textContent?.replace("✓", "").trim();
      if (label === "Audio Op" && nativeRequestAudioDates.length === 0) setNativeResourceDatesOpen("audio");
      if (label === "Drone" && nativeRequestDroneDates.length === 0) setNativeResourceDatesOpen("drone");
      if (label === "Security" && nativeRequestSecurityDates.length === 0) setNativeResourceDatesOpen("security");
    };
    document.addEventListener("click", openResourceDates, true);
    return () => document.removeEventListener("click", openResourceDates, true);
  }, [nativeRequestOpen, startDate, endDate, nativeRequestAudioDates.length, nativeRequestDroneDates.length, nativeRequestSecurityDates.length]);

  const [assignmentCity, setAssignmentCity] = useState("");
  const [assignmentState, setAssignmentState] = useState("");
  const [assignmentLat, setAssignmentLat] = useState<number | null>(null);
  const [assignmentLng, setAssignmentLng] = useState<number | null>(null);

  const [locationQuery, setLocationQuery] = useState("");
  const [locationResults, setLocationResults] = useState<LocationFeature[]>([]);
  const [selectedLocationLabel, setSelectedLocationLabel] = useState("");
  const locationSearchSequenceRef = useRef(0);

  const [workOrderNumber, setWorkOrderNumber] = useState("");
  const [assignmentClient, setAssignmentClient] = useState<AssignmentClient>("MS NOW");
  const [status, setStatus] = useState("");
  // An assignment save performs several related writes. Block overlapping
  // clicks/events so they cannot leave a second, partially saved request.
  const assignmentSaveInFlightRef = useRef(false);
  const [assignmentSaving, setAssignmentSaving] = useState(false);

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  useEffect(() => {
    if (!isFieldOpsView) return;
    const availableDates = [...new Set(assignments.map((assignment) => assignment.coverage_date).filter((date): date is string => Boolean(date)))].sort();
    if (availableDates.length && !availableDates.includes(fieldOpsMapDate)) setFieldOpsMapDate(availableDates[0]);
  }, [isFieldOpsView, assignments, fieldOpsMapDate]);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [freelancerProfiles, setFreelancerProfiles] = useState<Record<string, FreelancerProfile>>({});
  const [editingFreelancerProfile, setEditingFreelancerProfile] = useState<FreelancerProfile | null>(null);
  const [freelancerImporting, setFreelancerImporting] = useState(false);
  const [collaborations, setCollaborations] = useState<Collaboration[]>([]);

  const [reporters, setReporters] = useState<CrewRow[]>([]);
  const [producers, setProducers] = useState<CrewRow[]>([]);
  const [photogs, setPhotogs] = useState<CrewRow[]>([]);
  const [audios, setAudios] = useState<CrewRow[]>([]);
  const [crewContactSearches, setCrewContactSearches] = useState<Record<string, string>>({});
  const [customCrew, setCustomCrew] = useState<CustomCrewRow[]>([]);
  const [customCrewSearches, setCustomCrewSearches] = useState<Record<string, string>>({});
  const [additionalRoleModalOpen, setAdditionalRoleModalOpen] = useState(false);
  const [additionalRoleLabel, setAdditionalRoleLabel] = useState("");
  const [additionalRoleSearch, setAdditionalRoleSearch] = useState("");
  const [additionalRoleContactId, setAdditionalRoleContactId] = useState("");
  const [additionalRoleManual, setAdditionalRoleManual] = useState(false);
  const [additionalRoleName, setAdditionalRoleName] = useState("");
  const [additionalRolePhone, setAdditionalRolePhone] = useState("");
  const [additionalRoleEmail, setAdditionalRoleEmail] = useState("");
  const [additionalRolesBeforeAudio, setAdditionalRolesBeforeAudio] = useState(false);
  const [additionalTransmissionUnits, setAdditionalTransmissionUnits] = useState<AdditionalTransmissionUnit[]>([]);

  const [finderOpen, setFinderOpen] = useState(false);
  const [finderRole, setFinderRole] = useState<"photog" | "audio">("photog");
  const [finderRowId, setFinderRowId] = useState("");
  const [finderNeedsLiveU, setFinderNeedsLiveU] = useState(false);
  const [finderNeedsDrone, setFinderNeedsDrone] = useState(false);
  const [freelancerSearch, setFreelancerSearch] = useState("");

  const [finderAddOpen, setFinderAddOpen] = useState(false);
const [finderAddName, setFinderAddName] = useState("");
const [finderAddPhone, setFinderAddPhone] = useState("");
const [finderAddEmail, setFinderAddEmail] = useState("");
const [finderAddLocation, setFinderAddLocation] = useState("");
const [finderAddLocationResults, setFinderAddLocationResults] = useState<LocationFeature[]>([]);
const [finderAddLat, setFinderAddLat] = useState<number | null>(null);
const [finderAddLng, setFinderAddLng] = useState<number | null>(null);
const [finderAddLiveU, setFinderAddLiveU] = useState("");
const [finderAddDrone, setFinderAddDrone] = useState(false);

const [editingContact, setEditingContact] = useState<Contact | null>(null);
const [contactEditRole, setContactEditRole] = useState<"reporter" | "producer" | "photog" | "audio" | null>(null);
const [contactEditLocation, setContactEditLocation] = useState("");
const [contactEditLocationResults, setContactEditLocationResults] = useState<any[]>([]);
const [contactEditSaving, setContactEditSaving] = useState(false);
const [headshotUploading, setHeadshotUploading] = useState(false);
const [isMultiCity, setIsMultiCity] = useState(false);

const [whiteHouseOpen, setWhiteHouseOpen] = useState(false);
const [whCameraPosition, setWhCameraPosition] = useState<"WHNL Tent" | "WHWW Driveway">("WHNL Tent");
const [whUseLiveU, setWhUseLiveU] = useState(false);
const [whOverrideLiveU, setWhOverrideLiveU] = useState(false);
const [whEditingHoursFor, setWhEditingHoursFor] = useState<string | null>(null);
const [whCustomSingleHours, setWhCustomSingleHours] = useState<Record<string, boolean>>({});
const [beatPoolManagerOpen, setBeatPoolManagerOpen] = useState(false);
const [beatPoolManagerBeat, setBeatPoolManagerBeat] = useState<"white_house" | "capitol_hill">("white_house");

const [whReporterAm, setWhReporterAm] = useState("");
const [whReporterAmStart, setWhReporterAmStart] = useState("09:00");
const [whReporterAmEnd, setWhReporterAmEnd] = useState("13:00");
const [whReporterPm, setWhReporterPm] = useState("");
const [whReporterPmStart, setWhReporterPmStart] = useState("13:00");
const [whReporterPmEnd, setWhReporterPmEnd] = useState("17:00");
const [whProducerAm, setWhProducerAm] = useState("");
const [whProducerAmStart, setWhProducerAmStart] = useState("08:00");
const [whProducerAmEnd, setWhProducerAmEnd] = useState("16:00");
const [whProducerPm, setWhProducerPm] = useState("");
const [whProducerPmStart, setWhProducerPmStart] = useState("11:00");
const [whProducerPmEnd, setWhProducerPmEnd] = useState("19:00");
const [whPhotogAm, setWhPhotogAm] = useState("");
const [whPhotogPm, setWhPhotogPm] = useState("");
const [whLiveUOverride, setWhLiveUOverride] = useState("");

const [dcStbyOpen, setDcStbyOpen] = useState(false);
const [dcStbyPhotog, setDcStbyPhotog] = useState("");
const [stbyMarket, setStbyMarket] = useState<"DC" | "NY">("DC");
const [stbyAddPhotogOpen, setStbyAddPhotogOpen] = useState(false);
const [stbyAddPhotogName, setStbyAddPhotogName] = useState("");
const [stbyAddPhotogPhone, setStbyAddPhotogPhone] = useState("");
const [stbyAddPhotogEmail, setStbyAddPhotogEmail] = useState("");
const [stbyAddPhotogLiveU, setStbyAddPhotogLiveU] = useState("");
const [stbyAddPhotogType, setStbyAddPhotogType] =
  useState<"staff" | "freelance">("staff");

const [remFeeds, setRemFeeds] = useState<RemFeed[]>([]);
const [remPickerAssignment, setRemPickerAssignment] = useState<Assignment | null>(null);
const [selectedRemId, setSelectedRemId] = useState("");
const [selectedRemIds, setSelectedRemIds] = useState<string[]>([]);

  const [omsPickerAssignment, setOmsPickerAssignment] = useState<Assignment | null>(null);
  const [omsNumbersByAssignmentId, setOmsNumbersByAssignmentId] = useState<Record<string, string>>({});
  const [txWindowEditingDayIds, setTxWindowEditingDayIds] = useState<string[]>([]);
  const [onSiteEditingDayIds, setOnSiteEditingDayIds] = useState<string[]>([]);
  const [hardOutEditingDayIds, setHardOutEditingDayIds] = useState<string[]>([]);
  const [crewCoverageEditingRowIds, setCrewCoverageEditingRowIds] = useState<string[]>([]);
  const [dayLocationResults, setDayLocationResults] = useState<Record<string, LocationFeature[]>>({});
const [isMultiTitle, setIsMultiTitle] = useState(false);
  
const [liveNotice, setLiveNotice] = useState("");

const [currentEditLockId, setCurrentEditLockId] = useState<string | null>(null);

const acquireEditLock = async (assignment: Assignment) => {
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;

  if (!user) {
    setStatus("You must be logged in to edit.");
    return false;
  }

  const lockId = assignment.crew_request_group_id || assignment.id;
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  const { data: existingLock } = await supabase
    .from("assignment_edit_locks")
    .select("*")
    .eq("assignment_id", lockId)
    .maybeSingle();

  if (
    existingLock &&
    existingLock.expires_at > new Date().toISOString() &&
    existingLock.locked_by !== user.id
  ) {
    setStatus(
      `This assignment is currently being edited by ${
        existingLock.locked_by_email || "another user"
      }.`
    );
    return false;
  }

  const { error } = await supabase.from("assignment_edit_locks").upsert({
    assignment_id: lockId,
    locked_by: user.id,
    locked_by_email: user.email,
    locked_at: new Date().toISOString(),
    expires_at: expiresAt,
  });

  if (error) {
    setStatus("Could not lock assignment for editing.");
    return false;
  }

  setCurrentEditLockId(lockId);
  return true;
};

const releaseEditLock = async () => {
  if (!currentEditLockId) return;

  const lockId = currentEditLockId;

  setCurrentEditLockId(null);

  const { error } = await supabase
    .from("assignment_edit_locks")
    .delete()
    .eq("assignment_id", lockId);

  if (error) {
    console.error("Release lock error:", error);
  }
};

useEffect(() => {
  const handleBeforeUnload = () => {
    if (currentEditLockId) {
      navigator.sendBeacon(
        "/api/release-lock",
        JSON.stringify({ assignment_id: currentEditLockId })
      );
    }
  };

  window.addEventListener("beforeunload", handleBeforeUnload);

  return () => {
    window.removeEventListener("beforeunload", handleBeforeUnload);
  };
}, [currentEditLockId]);

useEffect(() => {
  const channel = supabase
    .channel("mission-control-live-updates")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "assignments",
      },
      async () => {
        await fetchAssignments();
        fetchCollaborations();
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "assignment_personnel",
      },
      async () => {
        await fetchAssignments();
        fetchCollaborations();
      }
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "activity_log",
      },
      async (payload) => {
        const row: any = payload.new;

        setLiveNotice(
          `Updates made to ${row.assignment_title || "Assignment"} (${
            row.actor_name || row.actor_email || "Someone"
          })`);

        await fetchAssignments();
        await fetchActivityLog();
        fetchCollaborations();

        window.setTimeout(() => setLiveNotice(""), 5000);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}, []);

const openWhiteHouseEdit = (assignment: Assignment) => {
  setEditingAssignmentId(assignment.id);
  setSpecialRemoteDate(assignment.coverage_date || assignment.start_date || tomorrowStr);

  setWhCameraPosition(
    assignment.location_label === "WHWW Driveway" ? "WHWW Driveway" : "WHNL Tent"
  );

  const transmissionLines = (assignment.transmission_details || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const liveUIsPrimary =
    transmissionLines.some((line) => /^LiveU:/i.test(line) && /\(Primary\)/i.test(line)) ||
    (transmissionLines.some((line) => /^LiveU:/i.test(line)) &&
      !transmissionLines.some((line) => /^Fiber:/i.test(line)));

  setWhUseLiveU(liveUIsPrimary);

  const savedWhLiveU = transmissionLines
    .map((line) =>
      line.match(/^LiveU:\s*(.*?)(?:\s+\((?:Primary|Secondary)\))?$/i)?.[1]?.trim()
    )
    .find(Boolean) || "";

  const hasOverride = Boolean(savedWhLiveU && savedWhLiveU !== "DC-6");
  setWhOverrideLiveU(hasOverride);
  setWhLiveUOverride(hasOverride ? savedWhLiveU : "");
  setWhEditingHoursFor(null);

  const crew = assignment.assignment_personnel || [];

  const reporterRows = crew
    .filter((p) => p.role === "reporter")
    .sort((a, b) => (a.shift_start_et || "").localeCompare(b.shift_start_et || ""));

  const producerRows = crew
    .filter((p) => p.role === "producer")
    .sort((a, b) => (a.shift_start_et || "").localeCompare(b.shift_start_et || ""));

  const photogRows = crew.filter((p) => p.role === "photog");

  const reporterAm =
    reporterRows.find((p) => p.display_label === "Talent AM" || p.display_label === "Reporter AM") || reporterRows[0];
  const reporterPm =
    reporterRows.find((p) => p.display_label === "Talent PM" || p.display_label === "Reporter PM") || reporterRows[1];

  const producerAm =
    producerRows.find((p) => p.display_label === "Producer AM") || producerRows[0];
  const producerPm =
    producerRows.find((p) => p.display_label === "Producer PM") || producerRows[1];

  const photogAm =
    photogRows.find((p) => p.display_label === "Photog AM") || photogRows[0];
  const photogPm =
    photogRows.find((p) => p.display_label === "Photog PM") || photogRows[1];

  const reporterAmStart = reporterAm?.shift_start_et?.slice(0, 5) || "09:00";
  const reporterAmEnd = reporterAm?.shift_end_et?.split("/")[0]?.slice(0, 5) || (reporterRows.length === 1 ? "17:00" : "13:00");
  const producerAmStart = producerAm?.shift_start_et?.slice(0, 5) || (producerRows.length === 1 ? "09:00" : "08:00");
  const producerAmEnd = producerAm?.shift_end_et?.split("/")[0]?.slice(0, 5) || (producerRows.length === 1 ? "17:00" : "16:00");

  setWhReporterAm(reporterAm?.contact_id || "");
  setWhReporterAmStart(reporterAmStart);
  setWhReporterAmEnd(reporterAmEnd);
  setWhReporterPm(reporterPm?.contact_id || "");
  setWhReporterPmStart(reporterPm?.shift_start_et?.slice(0, 5) || "13:00");
  setWhReporterPmEnd(reporterPm?.shift_end_et?.split("/")[0]?.slice(0, 5) || "17:00");

  setWhProducerAm(producerAm?.contact_id || "");
  setWhProducerAmStart(producerAmStart);
  setWhProducerAmEnd(producerAmEnd);
  setWhProducerPm(producerPm?.contact_id || "");
  setWhProducerPmStart(producerPm?.shift_start_et?.slice(0, 5) || "11:00");
  setWhProducerPmEnd(producerPm?.shift_end_et?.split("/")[0]?.slice(0, 5) || "19:00");

  setWhCustomSingleHours({
    reporterAm:
      reporterRows.length === 1 &&
      Boolean(reporterAm) &&
      (reporterAmStart !== "09:00" || reporterAmEnd !== "17:00"),
    producerAm:
      producerRows.length === 1 &&
      Boolean(producerAm) &&
      (producerAmStart !== "09:00" || producerAmEnd !== "17:00"),
  });

  setWhPhotogAm(photogAm?.contact_id || "");
  setWhPhotogPm(photogPm?.contact_id || "");

  setWhiteHouseOpen(true);
};

const createWhiteHouseRemote = async () => {
  setStatus("");
  const actor = await currentAssignmentActor();

  const fiber =
    whCameraPosition === "WHNL Tent" ? "WH NORTH LAWN 1" : "WH DRIVE 1";

  const whLiveU = whLiveUOverride.trim() || "DC-6";

  const transmissionDetails = whUseLiveU
    ? `LiveU: ${whLiveU}`
    : [`Fiber: ${fiber} (Primary)`, `LiveU: ${whLiveU} (Secondary)`].join("\n");

  const { data: assignment, error } = await supabase
    .from("assignments")
    .insert([
      {
        title: "White House",
        start_date: specialRemoteDate,
end_date: specialRemoteDate,
coverage_date: specialRemoteDate,
        city: "Washington",
        state: "DC",
        location_label: whCameraPosition,
        latitude: 38.8977,
        longitude: -77.0365,
        assignment_type: "live",
        assignment_day_type: "live",
        live_ready_time_et: "09:00",
        tx_window_start_et: "08:45",
        tx_window_end_et: "18:00",
        transmission_type: whUseLiveU ? "liveu" : "fiber",
        transmission_details: transmissionDetails,
        special_payload: withAssignmentAttribution({}, actor),
        status: "fulfilled",
        missing_fields: [],
      },
    ])
    .select()
    .single();

  if (error || !assignment) {
    setStatus("White House error: " + error?.message);
    return;
  }

  await insertWhiteHousePersonnel(assignment.id);

  resetWhiteHouseState();
  setStatus("White House added ✅");
  fetchAssignments();
};

async function saveWhiteHouseRemote() {
  if (!editingAssignmentId) return;

  setStatus("");
  const actor = await currentAssignmentActor();
  const existingPayload = assignments.find((assignment) => assignment.id === editingAssignmentId)?.special_payload || {};
 
  const fiber =
    whCameraPosition === "WHNL Tent" ? "WH NORTH LAWN 1" : "WH DRIVE 1";

  const whLiveU = whLiveUOverride.trim() || "DC-6";

  const transmissionDetails = whUseLiveU
    ? `LiveU: ${whLiveU}`
    : [`Fiber: ${fiber} (Primary)`, `LiveU: ${whLiveU} (Secondary)`].join("\n");

  const { error } = await supabase
    .from("assignments")
    .update({
      start_date: specialRemoteDate,
      end_date: specialRemoteDate,
      coverage_date: specialRemoteDate,
      location_label: whCameraPosition,
      latitude: 38.8977,
      longitude: -77.0365,
      transmission_type: whUseLiveU ? "liveu" : "fiber",
      transmission_details: transmissionDetails,
      special_payload: withAssignmentAttribution(existingPayload, actor),
      live_ready_time_et: "09:00",
      tx_window_start_et: "08:45",
      tx_window_end_et: "18:00",
      status: "fulfilled",
      missing_fields: [],
    })
    .eq("id", editingAssignmentId);

  if (error) {
    setStatus("White House update error: " + error.message);
    return;
  }

  await supabase
    .from("assignment_personnel")
    .delete()
    .eq("assignment_id", editingAssignmentId);

  await insertWhiteHousePersonnel(editingAssignmentId);

  setWhiteHouseOpen(false);
  setEditingAssignmentId(null);
  setStatus("White House saved ✅");
  fetchAssignments();
}

const insertWhiteHousePersonnel = async (assignmentId: string) => {
  const people: any[] = [];

  const reporterIds = [whReporterAm, whReporterPm].filter(Boolean);
  const producerIds = [whProducerAm, whProducerPm].filter(Boolean);
  const photogIds = [whPhotogAm, whPhotogPm].filter(Boolean);
  const oneReporterOnly = new Set(reporterIds).size === 1;
  const oneProducerOnly = new Set(producerIds).size === 1;
  const onePhotogOnly = new Set(photogIds).size === 1;

  if (whReporterAm) {
    people.push({
      assignment_id: assignmentId,
      contact_id: whReporterAm,
      role: "reporter",
      display_label: oneReporterOnly ? "Talent" : "Talent AM",
      shift_start_et: oneReporterOnly && !whCustomSingleHours.reporterAm ? "09:00" : whReporterAmStart,
      shift_end_et: oneReporterOnly && !whCustomSingleHours.reporterAm ? "17:00" : whReporterAmEnd,
    });
  }

  if (whReporterPm && whReporterPm !== whReporterAm) {
    people.push({
      assignment_id: assignmentId,
      contact_id: whReporterPm,
      role: "reporter",
      display_label: oneReporterOnly ? "Talent" : "Talent PM",
      shift_start_et: oneReporterOnly ? "09:00" : whReporterPmStart,
      shift_end_et: oneReporterOnly ? "17:00" : whReporterPmEnd,
    });
  }

  if (whProducerAm) {
    people.push({
      assignment_id: assignmentId,
      contact_id: whProducerAm,
      role: "producer",
      display_label: oneProducerOnly ? "Producer" : "Producer AM",
      shift_start_et: oneProducerOnly && !whCustomSingleHours.producerAm ? "09:00" : whProducerAmStart,
      shift_end_et: oneProducerOnly && !whCustomSingleHours.producerAm ? "17:00" : whProducerAmEnd,
    });
  }

  if (whProducerPm && whProducerPm !== whProducerAm) {
    people.push({
      assignment_id: assignmentId,
      contact_id: whProducerPm,
      role: "producer",
      display_label: oneProducerOnly ? "Producer" : "Producer PM",
      shift_start_et: oneProducerOnly ? "09:00" : whProducerPmStart,
      shift_end_et: oneProducerOnly ? "17:00" : whProducerPmEnd,
    });
  }

  if (whPhotogAm) {
    people.push({
      assignment_id: assignmentId,
      contact_id: whPhotogAm,
      role: "photog",
      display_label: onePhotogOnly ? "Photog" : "Photog AM",
    });
  }

  if (whPhotogPm && whPhotogPm !== whPhotogAm) {
    people.push({
      assignment_id: assignmentId,
      contact_id: whPhotogPm,
      role: "photog",
      display_label: onePhotogOnly ? "Photog" : "Photog PM",
    });
  }

  if (people.length > 0) {
    const { error } = await supabase
      .from("assignment_personnel")
      .insert(people);

    if (error) {
      setStatus("Crew error: " + error.message);
    }
  }
};

const resetWhiteHouseState = () => {
  setWhiteHouseOpen(false);
  setEditingAssignmentId(null);
  setWhReporterAm("");
  setWhReporterAmStart("09:00");
  setWhReporterAmEnd("13:00");
  setWhReporterPm("");
  setWhReporterPmStart("13:00");
  setWhReporterPmEnd("17:00");
  setWhProducerAm("");
  setWhProducerAmStart("08:00");
  setWhProducerAmEnd("16:00");
  setWhProducerPm("");
  setWhProducerPmStart("11:00");
  setWhProducerPmEnd("19:00");
  setWhPhotogAm("");
  setWhPhotogPm("");
  setWhUseLiveU(false);
  setWhOverrideLiveU(false);
  setWhLiveUOverride("");
  setWhEditingHoursFor(null);
  setWhCustomSingleHours({});
  setWhCameraPosition("WHNL Tent");
};

  const reporterContacts = contacts.filter((c) => c.role_type === "reporter");

  const producerContacts = contacts.filter(
    (c) => c.role_type === "producer" || c.role_type === "producer_photog"
  );

  const staffPhotogContacts = contacts.filter(
    (c) =>
      (c.role_type === "photog" || c.role_type === "producer_photog") &&
      c.staff_or_freelance === "staff"
  ).sort((a, b) => {
    const market = (c: Contact) => ({ EC: 0, DC: 1, LA: 2 }[String(c.default_liveu || "").slice(0, 2).toUpperCase()] ?? 3);
    return market(a) - market(b) || a.full_name.localeCompare(b.full_name);
  });

  const allStbyPhotogs = contacts.filter(
    (c) =>
      (c.role_type === "photog" || c.role_type === "producer_photog") &&
      (c.staff_or_freelance === "staff" ||
        c.staff_or_freelance === "freelance")
  );

  // NY STBY pool is determined by LiveU, not home market:
  // any staff or freelance photog whose default LiveU begins with "EC".
  const nyStbyPhotogs = allStbyPhotogs.filter((c) =>
    (c.default_liveu || "").trim().toUpperCase().startsWith("EC")
  );

  const freelancePhotogContacts = contacts.filter(
    (c) =>
      (c.role_type === "photog" || c.role_type === "producer_photog") &&
      c.staff_or_freelance === "freelance"
  );

  const freelanceAudioContacts = contacts.filter(
    (c) => c.role_type === "audio" && c.staff_or_freelance === "freelance"
  );

  const selectedPartnerIds = useMemo(
    () =>
      [
        ...reporters.map((r) => r.contactId),
        ...producers.map((p) => p.contactId).filter((id) => id !== "self"),
      ].filter(Boolean),
    [reporters, producers]
  );

const calendarDate = (assignment: Assignment) =>
  String(assignment.coverage_date || assignment.start_date || "").slice(0, 10);

const etDateString = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value || "";

  return `${value("year")}-${value("month")}-${value("day")}`;
};

const todayStr = etDateString();

const tomorrowDate = new Date();
tomorrowDate.setDate(tomorrowDate.getDate() + 1);
const tomorrowStr = etDateString(tomorrowDate);

const rawCrewRequests = assignments.filter(
  (a) => a.status === "draft" || a.status === "needs_crew"
);

const crewRequests = rawCrewRequests.filter((assignment, index, all) => {
  const key = assignment.crew_request_group_id || assignment.id;
  return index === all.findIndex(
    (other) => (other.crew_request_group_id || other.id) === key
  );
});

const isNativeCrewRequest = (assignment: Assignment) =>
  assignment.special_payload?.request_source === "mission_control";

const nativeCrewRequests = crewRequests.filter(isNativeCrewRequest);
const slackPendingAssignments = crewRequests.filter((assignment) => !isNativeCrewRequest(assignment));
const myNativeCrewRequests = assignments
  .filter((assignment) =>
    isNativeCrewRequest(assignment) &&
    assignment.status === "needs_crew" &&
    Boolean(session?.user?.email) &&
    assignment.special_payload?.submitted_by_email === session?.user?.email
  )
  .filter((assignment, index, all) => {
    const key = assignment.crew_request_group_id || assignment.id;
    return index === all.findIndex((other) => (other.crew_request_group_id || other.id) === key);
  });

const crewRequestDateRange = (request: Assignment) => {
  const related = assignments
    .filter((assignment) => request.crew_request_group_id
      ? assignment.crew_request_group_id === request.crew_request_group_id
      : assignment.work_order_number === request.work_order_number)
    .map((assignment) => assignment.coverage_date || assignment.start_date)
    .filter(Boolean)
    .sort();
  if (!related.length) return "No date";
  const first = formatPickerDate(related[0]);
  const last = formatPickerDate(related[related.length - 1]);
  return first === last ? first : `${first} – ${last}`;
};

const fulfilledAssignments = assignments.filter(
  (assignment) => assignment.status?.toLowerCase() === "fulfilled"
);

const todayAssignments = sortAssignmentsForCoverage(
  fulfilledAssignments.filter(
    (assignment) => calendarDate(assignment) === todayStr
  )
);

const tomorrowAssignments = sortAssignmentsForCoverage(
  fulfilledAssignments.filter(
    (assignment) => calendarDate(assignment) === tomorrowStr
  )
);

const planningAssignments = sortAssignmentsForCoverage(
  fulfilledAssignments.filter(
    (assignment) => calendarDate(assignment) > tomorrowStr
  )
);

 const specialSortPriority = (a: Assignment) => {
  const title = a.title.toLowerCase();

  if (title === "white house") return 0;
  if (title === "capitol hill") return 1;
  if (title === "stby" && (a.state === "DC" || a.state === "NY")) return 2;

  return 10;
};

  const tomorrowHasStby = tomorrowAssignments.some((a) => isStandbyAssignment(a));

const addAndSelectStbyPhotog = async () => {
  if (!stbyAddPhotogName.trim()) {
    setStatus("Photog name is required.");
    return;
  }

  const baseCity = stbyMarket === "DC" ? "Washington" : "New York";
  const baseState = stbyMarket;

  const { data, error } = await supabase
    .from("contacts")
    .insert([
      {
        full_name: stbyAddPhotogName.trim(),
        phone: stbyAddPhotogPhone.trim() || null,
        email: stbyAddPhotogEmail.trim() || null,
        role_type: "photog",
        staff_or_freelance: stbyAddPhotogType,
        vendor_status: stbyAddPhotogType === "staff" ? "approved" : "unknown",
        base_city: baseCity,
        base_state: baseState,
        default_liveu: stbyAddPhotogLiveU.trim() || null,
        has_liveu: Boolean(stbyAddPhotogLiveU.trim()),
        has_drone: false,
      },
    ])
    .select()
    .single();

  if (error || !data) {
    setStatus("Add STBY photog error: " + (error?.message || "Unknown error"));
    return;
  }

  await fetchContacts();
  setDcStbyPhotog(data.id);
  setStbyAddPhotogOpen(false);
  setStbyAddPhotogName("");
  setStbyAddPhotogPhone("");
  setStbyAddPhotogEmail("");
  setStbyAddPhotogLiveU("");
  setStbyAddPhotogType("staff");
  setStatus(`${data.full_name} added and selected ✅`);
};

const createDcStbyRemote = async () => {
  if (!dcStbyPhotog) {
    setStatus(`Select a ${stbyMarket} photog first.`);
    return;
  }

  const photog = getContactById(dcStbyPhotog);
  const isDC = stbyMarket === "DC";
  const actor = await currentAssignmentActor();

  const { data: assignment, error } = await supabase
    .from("assignments")
    .insert([
      {
        title: "STBY",
        start_date: specialRemoteDate,
        end_date: specialRemoteDate,
        coverage_date: specialRemoteDate,
        city: isDC ? "Washington" : "New York",
        state: stbyMarket,
        location_label: isDC ? "Washington, DC" : "New York, NY",
        latitude: isDC ? 38.9072 : 40.7128,
        longitude: isDC ? -77.0369 : -74.006,
        assignment_type: "live",
        assignment_day_type: "live",
        live_ready_time_et: null,
        roll_time_et: null,
        tx_window_start_et: "08:00",
        tx_window_end_et: "18:00",
        transmission_type: "liveu",
        transmission_details: `LiveU: ${photog?.default_liveu || "TBD"}`,
        special_payload: withAssignmentAttribution({}, actor),
        status: "fulfilled",
        missing_fields: [],
      },
    ])
    .select()
    .single();

  if (error || !assignment) {
    setStatus(`${stbyMarket}/STBY error: ` + error?.message);
    return;
  }

  const { error: crewError } = await supabase.from("assignment_personnel").insert([
    {
      assignment_id: assignment.id,
      contact_id: dcStbyPhotog,
      role: "photog",
      display_label: "Photog",
      liveu_override: photog?.default_liveu || null,
    },
  ]);

  if (crewError) {
    setStatus(`${stbyMarket}/STBY crew error: ` + crewError.message);
    return;
  }

  setDcStbyOpen(false);
  setDcStbyPhotog("");
  setStatus(`${stbyMarket}/STBY added ✅`);
  fetchAssignments();
};

 const [specialRemoteDate, setSpecialRemoteDate] = useState(tomorrowStr);

const [customRemoteOpen, setCustomRemoteOpen] = useState(false);
const [customRemoteEditingId, setCustomRemoteEditingId] = useState<string | null>(null);
const [customRemoteTitle, setCustomRemoteTitle] = useState("");
const [customRemoteDate, setCustomRemoteDate] = useState(tomorrowStr);
const [customRemoteEndDate, setCustomRemoteEndDate] = useState("");
const [customRemoteLocationQuery, setCustomRemoteLocationQuery] = useState("");
const [customRemoteLocationResults, setCustomRemoteLocationResults] = useState<LocationFeature[]>([]);
const [customRemoteLocationLabel, setCustomRemoteLocationLabel] = useState("");
const [customRemoteCity, setCustomRemoteCity] = useState("");
const [customRemoteState, setCustomRemoteState] = useState("");
const [customRemoteLat, setCustomRemoteLat] = useState<number | null>(null);
const [customRemoteLng, setCustomRemoteLng] = useState<number | null>(null);
const [customRemoteHtml, setCustomRemoteHtml] = useState("");
const [customRemoteRecipientIds, setCustomRemoteRecipientIds] = useState<string[]>([]);
const [customRemoteRecipientQuery, setCustomRemoteRecipientQuery] = useState("");
const customRemoteEditorRef = useRef<HTMLDivElement | null>(null);

  const DEFAULT_WHITE_HOUSE_REPORTERS = [
    "Laura Barrón-López",
    "Jackie Alemany",
    "Akayla Gardner",
    "Vaughn Hillyard",
    "Jake Traylor",
  ];

  const DEFAULT_WHITE_HOUSE_PRODUCERS = [
    "Soorin Kim",
    "Lindsey Pipia",
    "Emily Hung",
    "Simone Perez",
    "Peggy Helman",
    "Nora McKee",
  ];

  const whiteHouseReporters = reporterContacts.filter((c) =>
    c.white_house_reporter_pool === true ||
    (c.white_house_reporter_pool == null && DEFAULT_WHITE_HOUSE_REPORTERS.includes(c.full_name))
  );

  const whiteHouseProducers = producerContacts.filter((c) =>
    c.white_house_producer_pool === true ||
    (c.white_house_producer_pool == null && DEFAULT_WHITE_HOUSE_PRODUCERS.includes(c.full_name))
  );

  const whiteHousePhotogs = staffPhotogContacts.filter((c) =>
    c.white_house_photog_pool === true ||
    (c.white_house_photog_pool == null && c.base_state === "DC")
  );

  const tomorrowHasWhiteHouse = tomorrowAssignments.some(
    (a) => a.title.toLowerCase() === "white house"
  );

 const planningByDate = planningAssignments.reduce<Record<string, Assignment[]>>(
  (acc, assignment) => {
    const date = assignment.coverage_date || assignment.start_date;
    if (!acc[date]) acc[date] = [];
    acc[date].push(assignment);
    return acc;
  },
  {}
);

const [capitolOpen, setCapitolOpen] = useState(false);

const [capitolReporterAli, setCapitolReporterAli] = useState("");
const [capitolReporterAliStart, setCapitolReporterAliStart] = useState("06:00");
const [capitolReporterAliEnd, setCapitolReporterAliEnd] = useState("12:30");

const [capitolReporterKevin, setCapitolReporterKevin] = useState("");
const [capitolReporterKevinStart, setCapitolReporterKevinStart] = useState("09:00");
const [capitolReporterKevinEnd, setCapitolReporterKevinEnd] = useState("16:00");

const [capitolReporterMychael, setCapitolReporterMychael] = useState("");
const [capitolReporterMychaelStart, setCapitolReporterMychaelStart] = useState("09:00");
const [capitolReporterMychaelEnd, setCapitolReporterMychaelEnd] = useState("16:00");

const [capitolProducerIds, setCapitolProducerIds] = useState<string[]>([]);

const [capitolPositions, setCapitolPositions] = useState<CapitolPositionBlock[]>([]);

const [capitolReporterAliBureau, setCapitolReporterAliBureau] = useState(false);
const [capitolReporterKevinBureau, setCapitolReporterKevinBureau] = useState(false);
const [capitolReporterMychaelBureau, setCapitolReporterMychaelBureau] = useState(false);

const [capitolMapAssignment, setCapitolMapAssignment] = useState<Assignment | null>(null);

const [capitolRemPickerAssignment, setCapitolRemPickerAssignment] =
  useState<Assignment | null>(null);

const [capitolRemPickerAssignmentId, setCapitolRemPickerAssignmentId] =
  useState<string | null>(null);

const [capitolRemPickerPositionId, setCapitolRemPickerPositionId] =
  useState<string | null>(null);

const DEFAULT_CAPITOL_REPORTERS = ["Ali Vitali", "Mychael Schnell", "Kevin Frey"];
const DEFAULT_CAPITOL_PRODUCERS = [
  "Syedah Asghar",
  "Jack Fitzpatrick",
  "Lillie Boudreaux",
  "Nora McKee",
  "Peggy Helman",
];

const capitolReporters = reporterContacts.filter((c) =>
  c.capitol_hill_reporter_pool === true ||
  (c.capitol_hill_reporter_pool == null && DEFAULT_CAPITOL_REPORTERS.includes(c.full_name))
);

const capitolProducers = producerContacts.filter((c) =>
  c.capitol_hill_producer_pool === true ||
  (c.capitol_hill_producer_pool == null && DEFAULT_CAPITOL_PRODUCERS.includes(c.full_name))
);

const capitolPhotogs = contacts.filter(
  (c) =>
    (c.role_type === "photog" || c.role_type === "producer_photog") &&
    c.staff_or_freelance === "staff" &&
    (c.capitol_hill_photog_pool === true ||
      (c.capitol_hill_photog_pool == null && c.base_state === "DC"))
);

const tomorrowHasCapitolHill = tomorrowAssignments.some(
  (a) => a.title.toLowerCase() === "capitol hill"
);

const capitolFiberForPosition = (position: CapitolPositionName) => {
  if (position === "Russell Rotunda") return "CAP RUSS 1";
  if (position === "Cannon Rotunda") return "CAP CANN 1";
  return "";
};

const orderedCapitolPositions = (positions: CapitolPositionBlock[]) => {
  const sorted = [...positions].sort((a, b) =>
    (a.liveReady || "99:99").localeCompare(b.liveReady || "99:99")
  );
  const counts = new Map<string, number>();
  sorted.forEach((position) =>
    counts.set(position.position, (counts.get(position.position) || 0) + 1)
  );
  const seen = new Map<string, number>();
  return sorted.map((position) => {
    const occurrence = (seen.get(position.position) || 0) + 1;
    seen.set(position.position, occurrence);
    return {
      ...position,
      displayName:
        (counts.get(position.position) || 0) > 1
          ? `${position.position} #${occurrence}`
          : position.position,
    };
  });
};

const emptyCapitolPosition = (
  position: CapitolPositionName = "Russell Rotunda"
): CapitolPositionBlock => ({
  id: crypto.randomUUID(),
  position,
  liveReady: "09:00",
  txStart: "08:45",
  txEnd: "18:00",
  useLiveU: false,
  photogAm: "",
  photogPm: "",
  rem_id: "",
  rem_url: "",
});

const getContactById = (id: string) => contacts.find((c) => c.id === id);

const withSelectedContacts = (pool: Contact[], selectedIds: string[]) => {
  const selected = contacts.filter((c) => selectedIds.includes(c.id));
  return [...pool, ...selected].filter(
    (contact, index, all) => all.findIndex((c) => c.id === contact.id) === index
  );
};

const toggleBeatPoolContact = async (
  contact: Contact,
  beat: "white_house" | "capitol_hill",
  role: "reporter" | "producer" | "photog"
) => {
  const column = `${beat}_${role}_pool` as
    | "white_house_reporter_pool"
    | "white_house_producer_pool"
    | "white_house_photog_pool"
    | "capitol_hill_reporter_pool"
    | "capitol_hill_producer_pool"
    | "capitol_hill_photog_pool";

  const rawCurrent = contact[column];
  const defaultCurrent = beat === "white_house"
    ? role === "reporter"
      ? DEFAULT_WHITE_HOUSE_REPORTERS.includes(contact.full_name)
      : role === "producer"
      ? DEFAULT_WHITE_HOUSE_PRODUCERS.includes(contact.full_name)
      : contact.base_state === "DC"
    : role === "reporter"
    ? DEFAULT_CAPITOL_REPORTERS.includes(contact.full_name)
    : role === "producer"
    ? DEFAULT_CAPITOL_PRODUCERS.includes(contact.full_name)
    : contact.base_state === "DC";

  const effectiveCurrent = rawCurrent == null ? defaultCurrent : Boolean(rawCurrent);
  const nextValue = !effectiveCurrent;

  const { error } = await supabase
    .from("contacts")
    .update({ [column]: nextValue })
    .eq("id", contact.id);

  if (error) {
    window.alert(`Could not update ${beat === "white_house" ? "White House" : "Capitol Hill"} roster: ${error.message}`);
    return;
  }

  setContacts((rows) =>
    rows.map((row) =>
      row.id === contact.id ? { ...row, [column]: nextValue } : row
    )
  );
};

const getLiveUForPhotog = (contactId: string) => {
  const contact = getContactById(contactId);
  return contact?.default_liveu || "";
};

const resetCapitolState = () => {
  setCapitolOpen(false);
  setEditingAssignmentId(null);

  setCapitolReporterAli("");
  setCapitolReporterAliStart("06:00");
  setCapitolReporterAliEnd("12:30");

  setCapitolReporterKevin("");
  setCapitolReporterKevinStart("09:00");
  setCapitolReporterKevinEnd("16:00");

  setCapitolReporterMychael("");
  setCapitolReporterMychaelStart("09:00");
  setCapitolReporterMychaelEnd("16:00");

  setCapitolReporterAliBureau(false);
  setCapitolReporterKevinBureau(false);
  setCapitolReporterMychaelBureau(false);

  setCapitolProducerIds([]);
  setCapitolPositions([]);
};

const toggleCapitolProducer = (contactId: string) => {
  setCapitolProducerIds((ids) =>
    ids.includes(contactId)
      ? ids.filter((id) => id !== contactId)
      : [...ids, contactId]
  );
};

const buildCapitolPayload = () => ({
  reporters: [
    capitolReporterAli
      ? {
          contact_id: capitolReporterAli,
          shift_start_et: capitolReporterAliStart,
          shift_end_et: capitolReporterAliEnd,
          via_bureau: capitolReporterAliBureau, 
        }
      : null,
    capitolReporterKevin
      ? {
          contact_id: capitolReporterKevin,
          shift_start_et: capitolReporterKevinStart,
          shift_end_et: capitolReporterKevinEnd,
          via_bureau: capitolReporterKevinBureau, 
        }
      : null,
    capitolReporterMychael
      ? {
          contact_id: capitolReporterMychael,
          shift_start_et: capitolReporterMychaelStart,
          shift_end_et: capitolReporterMychaelEnd,
          via_bureau: capitolReporterMychaelBureau, 
        }
      : null,
  ].filter(Boolean),

  producer_ids: capitolProducerIds,

  positions: capitolPositions.map((position) => ({
  ...position,
  txStart: capitolTxStartFromLiveReady(position.liveReady),
  txEnd: capitolTxEndFromPosition(position),
})),
});

const insertCapitolPersonnel = async (assignmentId: string) => {
  const people: any[] = [];

  if (capitolReporterAli) {
    people.push({
      assignment_id: assignmentId,
      contact_id: capitolReporterAli,
      role: "reporter",
      display_label: "Talent",
      shift_start_et: capitolReporterAliStart,
      shift_end_et: capitolReporterAliEnd,
    });
  }

  if (capitolReporterKevin) {
    people.push({
      assignment_id: assignmentId,
      contact_id: capitolReporterKevin,
      role: "reporter",
      display_label: "Talent",
      shift_start_et: capitolReporterKevinStart,
      shift_end_et: capitolReporterKevinEnd,
    });
  }

  if (capitolReporterMychael) {
    people.push({
      assignment_id: assignmentId,
      contact_id: capitolReporterMychael,
      role: "reporter",
      display_label: "Talent",
      shift_start_et: capitolReporterMychaelStart,
      shift_end_et: capitolReporterMychaelEnd,
    });
  }

  capitolProducerIds.forEach((contactId) => {
    people.push({
      assignment_id: assignmentId,
      contact_id: contactId,
      role: "producer",
      display_label: "Producer",
    });
  });

  capitolPositions.forEach((position) => {
    if (position.photogAm) {
      people.push({
        assignment_id: assignmentId,
        contact_id: position.photogAm,
        role: "photog",
        display_label: position.photogPm ? "Photog AM" : "Photog",
      });
    }

    if (position.photogPm && position.photogPm !== position.photogAm) {
      people.push({
        assignment_id: assignmentId,
        contact_id: position.photogPm,
        role: "photog",
        display_label: "Photog PM",
      });
    }
  });

  if (people.length > 0) {
    const { error } = await supabase.from("assignment_personnel").insert(people);

    if (error) {
      setStatus("Capitol Hill crew error: " + error.message);
    }
  }
};

const createCapitolHillRemote = async () => {
  try {
    setStatus("Creating Capitol Hill...");

    console.log("CREATE CAPITOL CLICKED");
    console.log("capitolPositions", capitolPositions);
    console.log("tomorrowStr", tomorrowStr);

    const actor = await currentAssignmentActor();
    const payload = withAssignmentAttribution(buildCapitolPayload(), actor);

    const { data: assignment, error } = await supabase
      .from("assignments")
      .insert([
        {
          title: "Capitol Hill",
          start_date: specialRemoteDate,
end_date: specialRemoteDate,
coverage_date: specialRemoteDate,
          city: "Washington",
          state: "DC",
          location_label: "Capitol Hill",
          latitude: 38.8899,
          longitude: -77.0091,
          assignment_type: "live",
          assignment_day_type: "live",
          live_ready_time_et: "09:00",
          tx_window_start_et: "08:45",
          tx_window_end_et: "18:00",
          transmission_type: "liveu",
          transmission_details: "Capitol Hill positions",
          special_type: "capitol_hill",
          special_payload: payload,
          status: "fulfilled",
          missing_fields: [],
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Capitol assignment insert error:", error);
      setStatus("Capitol Hill error: " + error.message);
      return;
    }

    if (!assignment) {
      setStatus("Capitol Hill error: no assignment returned.");
      return;
    }

    console.log("Created Capitol assignment", assignment);

    await insertCapitolPersonnel(assignment.id);

    resetCapitolState();
    setStatus("Capitol Hill added ✅");
    await fetchAssignments();
  } catch (err: any) {
    console.error("Capitol create crash:", err);
    setStatus("Capitol Hill crash: " + (err?.message || String(err)));
  }
};

const openDcStbyEdit = (assignment: Assignment) => {
  setEditingAssignmentId(assignment.id);
  setSpecialRemoteDate(assignment.coverage_date || assignment.start_date || tomorrowStr);
  setStbyMarket(assignment.state === "NY" ? "NY" : "DC");

  const photog = (assignment.assignment_personnel || []).find(
    (p) => p.role === "photog"
  );

  setDcStbyPhotog(photog?.contact_id || "");
  setDcStbyOpen(true);
};

const saveDcStbyRemote = async () => {
  if (!editingAssignmentId || !dcStbyPhotog) return;

  const photog = getContactById(dcStbyPhotog);
  const isDC = stbyMarket === "DC";
  const actor = await currentAssignmentActor();
  const existingPayload = assignments.find((assignment) => assignment.id === editingAssignmentId)?.special_payload || {};

  const { error } = await supabase
    .from("assignments")
    .update({
      title: "STBY",
      start_date: specialRemoteDate,
      end_date: specialRemoteDate,
      coverage_date: specialRemoteDate,
      city: isDC ? "Washington" : "New York",
      state: stbyMarket,
      location_label: isDC ? "Washington, DC" : "New York, NY",
      latitude: isDC ? 38.9072 : 40.7128,
      longitude: isDC ? -77.0369 : -74.006,
      live_ready_time_et: null,
      roll_time_et: null,
      tx_window_start_et: "08:00",
      tx_window_end_et: "18:00",
      transmission_details: `LiveU: ${photog?.default_liveu || "TBD"}`,
      special_payload: withAssignmentAttribution(existingPayload, actor),
    })
    .eq("id", editingAssignmentId);

  if (error) {
    setStatus(`${stbyMarket}/STBY update error: ` + error.message);
    return;
  }

  await supabase
    .from("assignment_personnel")
    .delete()
    .eq("assignment_id", editingAssignmentId);

  await supabase.from("assignment_personnel").insert([
    {
      assignment_id: editingAssignmentId,
      contact_id: dcStbyPhotog,
      role: "photog",
      display_label: "Photog",
      liveu_override: photog?.default_liveu || null,
    },
  ]);

  setDcStbyOpen(false);
  setEditingAssignmentId(null);
  setDcStbyPhotog("");
  setStatus(`${stbyMarket}/STBY saved ✅`);
  fetchAssignments();
};

const openCapitolHillEdit = (assignment: Assignment) => {
  setEditingAssignmentId(assignment.id);
  setSpecialRemoteDate(assignment.coverage_date || assignment.start_date || tomorrowStr);

  const payload: any = assignment.special_payload || {};
  const savedPersonnel = assignment.assignment_personnel || [];
  const payloadReporters = Array.isArray(payload.reporters)
    ? payload.reporters.filter((reporter: any) => reporter?.contact_id)
    : [];
  const savedReporters = savedPersonnel
    .filter(
      (person) =>
        person.role === "reporter" &&
        person.contact_id &&
        person.contacts?.full_name?.trim().toLowerCase() !== "n/a"
    )
    .map((person) => ({
      contact_id: person.contact_id,
      shift_start_et: person.shift_start_et || "09:00",
      shift_end_et: person.shift_end_et || "17:00",
      via_bureau: false,
    }));
  // Older Capitol assignments (and some prior edits) have the crew rows but
  // not the matching payload list. Merge the two so opening an assignment
  // never drops already-saved Talent from the form.
  const reporters = [
    ...payloadReporters,
    ...savedReporters.filter(
      (saved: any) =>
        !payloadReporters.some(
          (payloadReporter: any) => payloadReporter.contact_id === saved.contact_id
        )
    ),
  ];
  const positions = payload.positions || [];

  const sortedReporterRows = [...reporters].sort((a: any, b: any) =>
    (a.shift_start_et || "").localeCompare(b.shift_start_et || "")
  );

  const aliRow = sortedReporterRows[0];
  const kevinRow = sortedReporterRows[1];
  const mychaelRow = sortedReporterRows[2];

  setCapitolReporterAliBureau(Boolean(aliRow?.via_bureau));
  setCapitolReporterKevinBureau(Boolean(kevinRow?.via_bureau));
  setCapitolReporterMychaelBureau(Boolean(mychaelRow?.via_bureau));

  setCapitolReporterAli(aliRow?.contact_id || "");
  setCapitolReporterAliStart(aliRow?.shift_start_et || "06:00");
  setCapitolReporterAliEnd(aliRow?.shift_end_et || "12:30");

  setCapitolReporterKevin(kevinRow?.contact_id || "");
  setCapitolReporterKevinStart(kevinRow?.shift_start_et || "09:00");
  setCapitolReporterKevinEnd(kevinRow?.shift_end_et || "16:00");

  setCapitolReporterMychael(mychaelRow?.contact_id || "");
  setCapitolReporterMychaelStart(mychaelRow?.shift_start_et || "09:00");
  setCapitolReporterMychaelEnd(mychaelRow?.shift_end_et || "16:00");

  const payloadProducerIds = Array.isArray(payload.producer_ids)
    ? payload.producer_ids.filter(Boolean)
    : [];
  const savedProducerIds = savedPersonnel
    .filter(
      (person) =>
        person.role === "producer" &&
        person.contact_id &&
        person.contacts?.full_name?.trim().toLowerCase() !== "n/a"
    )
    .map((person) => person.contact_id);
  setCapitolProducerIds([
    ...new Set([...payloadProducerIds, ...savedProducerIds]),
  ]);
  setCapitolPositions(positions.length ? positions : []);

  setCapitolOpen(true);
};

async function saveCapitolHillRemote() {
  if (!editingAssignmentId) return;

  setStatus("");
  const actor = await currentAssignmentActor();
  const existingPayload = assignments.find((assignment) => assignment.id === editingAssignmentId)?.special_payload || {};

  const { error } = await supabase
    .from("assignments")
    .update({
      start_date: specialRemoteDate,
      end_date: specialRemoteDate,
      coverage_date: specialRemoteDate,
      location_label: "Capitol Hill",
      latitude: 38.8899,
      longitude: -77.0091,
      assignment_type: "live",
      assignment_day_type: "live",
      live_ready_time_et: "09:00",
      tx_window_start_et: "08:45",
      tx_window_end_et: "18:00",
      transmission_type: "liveu",
      transmission_details: "Capitol Hill positions",
      special_type: "capitol_hill",
      special_payload: withAssignmentAttribution({ ...existingPayload, ...buildCapitolPayload() }, actor),
      status: "fulfilled",
      notes: assignmentNotes || null,
      missing_fields: [],
    })
    .eq("id", editingAssignmentId);

  if (error) {
    setStatus("Capitol Hill update error: " + error.message);
    return;
  }

  await supabase
    .from("assignment_personnel")
    .delete()
    .eq("assignment_id", editingAssignmentId);

  await insertCapitolPersonnel(editingAssignmentId);

  resetCapitolState();
  setStatus("Capitol Hill saved ✅");
  fetchAssignments();
};

const addFinderFreelancer = async () => {
  if (!finderAddName.trim()) {
    setStatus("Freelancer name is required.");
    return;
  }

  const { data, error } = await supabase
    .from("contacts")
    .insert([
      {
        full_name: finderAddName.trim(),
        phone: finderAddPhone || null,
        email: finderAddEmail || null,
        role_type: finderRole,
        staff_or_freelance: "freelance",
        vendor_status: "unknown",
        base_city: assignmentCity || null,
        base_state: assignmentState || null,
        latitude: finderAddLat,
        longitude: finderAddLng,
        default_liveu: finderAddLiveU || null,
        has_liveu: Boolean(finderAddLiveU),
        has_drone: finderAddDrone,
      },
    ])
    .select()
    .single();

  if (error || !data) {
    setStatus("Add freelancer error: " + error?.message);
    return;
  }

  await fetchContacts();

  selectFreelancer(data.id);

  setFinderAddOpen(false);
  setFinderAddName("");
  setFinderAddPhone("");
  setFinderAddEmail("");
  setFinderAddLocation("");
  setFinderAddLat(null);
  setFinderAddLng(null);
  setFinderAddLiveU("");
  setFinderAddDrone(false);

  setStatus("Freelancer added ✅");
};

const openContactEditor = (
  contact: Contact,
  role: "reporter" | "producer" | "photog" | "audio"
) => {
  const profile = freelancerProfiles[contact.id];
  const liveuUnits = normalizeLiveUUnits(profile?.liveu_serials?.length ? profile.liveu_serials : profile?.liveu_serial || contact.default_liveu);
  const combinedNotes = [
    profile?.intake_notes ? `Freelancer intake: ${profile.intake_notes}` : "",
    contact.notes ? `Mission Control: ${contact.notes}` : "",
  ].filter(Boolean).join("\n\n");
  setEditingContact({
    ...contact,
    has_liveu: profile?.has_liveu ?? contact.has_liveu ?? (liveuUnits.length > 0),
    has_drone: profile?.has_drone ?? contact.has_drone,
    default_liveu: liveuUnits[0] || null,
    notes: combinedNotes || null,
  });
  setEditingFreelancerProfile(
    contact.staff_or_freelance === "freelance"
      ? { ...(profile || { contact_id: contact.id }), liveu_serials: liveuUnits, liveu_serial: liveuUnits[0] || null, intake_notes: null }
      : null
  );
  setContactEditRole(role);
  setContactEditLocation(
    [contact.base_city, contact.base_state].filter(Boolean).join(", ")
  );
};

const openNewContactEditor = (
  role: "reporter" | "producer" | "photog" | "audio",
  staffOrFreelance: "staff" | "freelance" = "staff"
) => {
  setEditingContact({
    id: "__new__",
    full_name: "",
    role_type: role,
    phone: null,
    email: null,
    default_liveu: null,
    staff_or_freelance: staffOrFreelance,
    vendor_status: staffOrFreelance === "freelance" ? "pending" : "approved",
    base_city: null,
    base_state: null,
    has_liveu: false,
    has_drone: false,
    latitude: null,
    longitude: null,
    notes: null,
    recommendation_status: staffOrFreelance === "freelance" ? "neutral" : null,
    headshot_url: null,
  });
  setEditingFreelancerProfile(
    staffOrFreelance === "freelance" ? { contact_id: "" } : null
  );
  setContactEditRole(role);
  setContactEditLocation("");
};

const geocodeContactEditLocation = async () => {
  if (!editingContact || !contactEditLocation.trim()) return;

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) {
    setStatus("Mapbox token unavailable.");
    return;
  }

  const url = `https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(
    contactEditLocation.trim()
  )}&limit=1&access_token=${token}`;

  const response = await fetch(url);
  const json = await response.json();
  const feature = json.features?.[0];

  if (!feature?.geometry?.coordinates) {
    setStatus("Could not find that contact location.");
    return;
  }

  const [lng, lat] = feature.geometry.coordinates;
  const props = feature.properties || {};
  const context = props.context || {};

  const city =
    context.place?.name ||
    context.locality?.name ||
    props.name ||
    editingContact.base_city ||
    "";

  const state = normalizeState(
    context.region?.region_code ||
      context.region?.name ||
      editingContact.base_state ||
      ""
  );

  setEditingContact({
    ...editingContact,
    base_city: city || null,
    base_state: state || null,
    latitude: lat,
    longitude: lng,
  });

  setContactEditLocation([city, state].filter(Boolean).join(", "));
  setStatus("Contact location updated on map ✅");
};

const searchContactEditLocations = async (query: string) => {
  setContactEditLocation(query);
  if (query.trim().length < 3) { setContactEditLocationResults([]); return; }
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;
  const response = await fetch(`https://api.mapbox.com/search/searchbox/v1/suggest?q=${encodeURIComponent(query)}&limit=6&language=en&session_token=msnow-contact-location&access_token=${token}`);
  const json = await response.json();
  setContactEditLocationResults(json.suggestions || []);
};

const selectContactEditLocation = async (feature: any) => {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token || !editingContact) return;
  const response = await fetch(`https://api.mapbox.com/search/searchbox/v1/retrieve/${feature.mapbox_id}?session_token=msnow-contact-location&access_token=${token}`);
  const json = await response.json();
  const result = json.features?.[0];
  if (!result?.geometry?.coordinates) return;
  const [lng, lat] = result.geometry.coordinates;
  const context = result.properties?.context || {};
  const city = context.place?.name || context.locality?.name || result.properties?.name || "";
  const state = normalizeState(context.region?.region_code || context.region?.name || "");
  setEditingContact({ ...editingContact, base_city: city, base_state: state, latitude: lat, longitude: lng });
  setContactEditLocation(city && state ? `${city}, ${state}` : feature.full_address || feature.name || "");
  setContactEditLocationResults([]);
};

const uploadContactHeadshot = async (file: File) => {
  if (!editingContact) return;

  if (editingContact.id === "__new__") { setStatus("Save the new contact first, then add its photo."); return; }

  if (!file.type.startsWith("image/")) {
    setStatus("Headshot must be an image file.");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    setStatus("Headshot must be smaller than 5 MB.");
    return;
  }

  setHeadshotUploading(true);

  const extension =
    file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ||
    (file.type === "image/png" ? "png" : "jpg");
  const objectPath = `${editingContact.id}/${Date.now()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("headshots")
    .upload(objectPath, file, {
      cacheControl: "3600",
      contentType: file.type || "image/jpeg",
      upsert: true,
    });

  if (uploadError) {
    setHeadshotUploading(false);
    setStatus("Headshot upload error: " + uploadError.message);
    return;
  }

  const { data } = supabase.storage.from("headshots").getPublicUrl(objectPath);
  const rawPublicUrl = data.publicUrl;

  // Add a version query so the browser/map never reuses a stale image.
  const publicUrl = `${rawPublicUrl}${rawPublicUrl.includes("?") ? "&" : "?"}v=${Date.now()}`;

  // Confirm the uploaded object is actually publicly readable before claiming success.
  // If this fails, the Storage bucket is almost certainly still private.
  try {
    const imageCheck = await fetch(publicUrl, { method: "GET", cache: "no-store" });
    if (!imageCheck.ok) {
      setHeadshotUploading(false);
      setStatus(
        `Headshot uploaded, but the image cannot be displayed (${imageCheck.status}). Run the headshots bucket SQL to make the bucket public.`
      );
      return;
    }
  } catch {
    setHeadshotUploading(false);
    setStatus(
      "Headshot uploaded, but Mission Control could not read the image back. Run the headshots bucket SQL and try again."
    );
    return;
  }

  // Save through a tightly scoped SECURITY DEFINER RPC instead of a direct
  // contacts UPDATE. This avoids contacts-table RLS silently swallowing the
  // write while still restricting the operation to Admin/Logistics users.
  let { data: savedHeadshotUrl, error: saveError } = await supabase.rpc(
    "mission_control_set_contact_headshot",
    {
      p_contact_id: editingContact.id,
      p_headshot_url: publicUrl,
    }
  );

  setHeadshotUploading(false);

  if (saveError) {
    // Older projects may not yet have the optional RPC installed. Contact
    // editing already has permission to update this record, so use that
    // normal path as a backwards-compatible fallback.
    const directSave = await supabase
      .from("contacts")
      .update({ headshot_url: publicUrl })
      .eq("id", editingContact.id)
      .select("headshot_url")
      .single();
    savedHeadshotUrl = directSave.data?.headshot_url || null;
    saveError = directSave.error;
  }

  if (saveError) {
    const message = "Headshot save error: " + saveError.message;
    setStatus(message);
    window.alert(message);
    return;
  }

  if (!savedHeadshotUrl) {
    const message =
      "Headshot file uploaded, but the contact record did not save the URL.";
    setStatus(message);
    window.alert(message);
    return;
  }
  setEditingContact({ ...editingContact, headshot_url: savedHeadshotUrl });

  // Update the already-loaded assignment personnel immediately so map cards
  // reflect the new headshot without waiting on a second relational fetch.
  setAssignments((current) =>
    current.map((assignment) => ({
      ...assignment,
      assignment_personnel: (assignment.assignment_personnel || []).map((person) =>
        person.contact_id === editingContact.id
          ? {
              ...person,
              contacts: {
                ...person.contacts,
                headshot_url: savedHeadshotUrl,
              },
            }
          : person
      ),
    }))
  );

  setStatus("Headshot uploaded ✅");
  await fetchContacts();
  await fetchAssignments();
};

const removeContactHeadshot = async () => {
  if (!editingContact) return;

  const { error } = await supabase.rpc(
    "mission_control_set_contact_headshot",
    {
      p_contact_id: editingContact.id,
      p_headshot_url: null,
    }
  );

  if (error) {
    const message = "Headshot remove error: " + error.message;
    setStatus(message);
    window.alert(message);
    return;
  }

  setEditingContact({ ...editingContact, headshot_url: null });

  // Keep map-card assignment data in sync immediately when a headshot is removed.
  setAssignments((current) =>
    current.map((assignment) => ({
      ...assignment,
      assignment_personnel: (assignment.assignment_personnel || []).map((person) =>
        person.contact_id === editingContact.id
          ? {
              ...person,
              contacts: {
                ...person.contacts,
                headshot_url: null,
              },
            }
          : person
      ),
    }))
  );

  setStatus("Headshot removed ✅");
  await fetchContacts();
  await fetchAssignments();
};

const saveEditedContact = async () => {
  if (!editingContact) return;

  if (!editingContact.full_name.trim()) {
    setStatus("Contact name is required.");
    return;
  }

  const isStaffPhotog =
    contactEditRole === "photog" &&
    editingContact.staff_or_freelance === "staff";

  if (isStaffPhotog && !editingContact.default_liveu?.trim()) {
    setStatus("Staff photogs must have a LiveU assigned.");
    return;
  }

  setContactEditSaving(true);

  const normalizedFreelancerLiveUUnits = editingFreelancerProfile
    ? normalizeLiveUUnits(editingFreelancerProfile.liveu_serials)
    : [];

  const contactPayload = {
    full_name: editingContact.full_name.trim(),
    role_type: editingContact.role_type,
    phone: editingContact.phone?.trim() || null,
    email: editingContact.email?.trim() || null,
    default_liveu:
      editingContact.staff_or_freelance === "freelance"
        ? normalizedFreelancerLiveUUnits[0] || null
        : editingContact.default_liveu?.trim() || null,
    staff_or_freelance: editingContact.staff_or_freelance,
    vendor_status: editingContact.vendor_status,
    base_city: editingContact.base_city?.trim() || null,
    base_state: editingContact.base_state?.trim() || null,
    has_liveu:
      editingContact.staff_or_freelance === "freelance"
        ? Boolean(editingContact.has_liveu)
        : Boolean(editingContact.default_liveu?.trim()) || Boolean(editingContact.has_liveu),
    has_drone: Boolean(editingContact.has_drone),
    latitude: editingContact.latitude ?? null,
    longitude: editingContact.longitude ?? null,
    notes: editingContact.notes?.trim() || null,
    recommendation_status:
      editingContact.staff_or_freelance === "freelance"
        ? editingContact.recommendation_status || "neutral"
        : null,
    headshot_url: editingContact.headshot_url?.trim() || null,
    field_ops_region:
      editingContact.role_type === "photog" && editingContact.staff_or_freelance === "staff"
        ? editingContact.field_ops_region || null
        : null,
  };

  const result =
    editingContact.id === "__new__"
      ? await supabase.from("contacts").insert(contactPayload).select("id").single()
      : await supabase.from("contacts").update(contactPayload).eq("id", editingContact.id);

  setContactEditSaving(false);

  if (result.error) {
    setStatus(
      `${editingContact.id === "__new__" ? "Contact add" : "Contact update"} error: ${result.error.message}`
    );
    return;
  }

  const savedContactId = editingContact.id === "__new__"
    ? (result.data as any)?.id
    : editingContact.id;
  if (editingFreelancerProfile && savedContactId) {
    const profileToSave = {
      ...editingFreelancerProfile,
      contact_id: savedContactId,
      has_liveu: Boolean(editingContact.has_liveu),
      liveu_serial: normalizedFreelancerLiveUUnits[0] || null,
      liveu_serials: normalizedFreelancerLiveUUnits,
      has_drone: Boolean(editingContact.has_drone),
      // The intake response is folded into the editable Mission Control Notes
      // field when opened, so future saves do not show duplicate note blocks.
      intake_notes: null,
      updated_at: new Date().toISOString(),
    };
    const { error: profileError } = await supabase
      .from("freelancer_profiles")
      .upsert(profileToSave, { onConflict: "contact_id" });
    if (profileError) {
      setStatus("Freelancer profile save error: " + profileError.message);
      return;
    }
  }

  setEditingContact(null);
  setContactEditRole(null);
  setEditingFreelancerProfile(null);
  setContactEditLocation("");
  setStatus("Contact updated ✅");
  await fetchContacts();
  await fetchFreelancerProfiles();
  await fetchAssignments();
};

const deleteEditedContact = async () => {
  if (!editingContact) return;

  const confirmed = window.confirm(`Remove ${editingContact.full_name} from active Mission Control contact choices? Historical assignments will remain intact.`);

  if (!confirmed) return;

  setContactEditSaving(true);

  const { error } = await supabase
    .from("contacts")
    .update({ is_active: false })
    .eq("id", editingContact.id);

  setContactEditSaving(false);

  if (error) {
    setStatus("Contact delete error: " + error.message);
    return;
  }

  setEditingContact(null);
  setContactEditRole(null);
  setContactEditLocation("");
  setStatus("Contact removed from active choices ✅");
  await fetchContacts();
  await fetchAssignments();
};

const searchFinderLocations = async (query: string) => {
  setFinderAddLocation(query);

  if (query.length < 3) {
    setFinderAddLocationResults([]);
    return;
  }

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;

  const url = `https://api.mapbox.com/search/searchbox/v1/suggest?q=${encodeURIComponent(query)}&limit=6&language=en&session_token=msnow-freelancer-location&access_token=${token}`;

  const response = await fetch(url);
  const json = await response.json();
  setFinderAddLocationResults(json.suggestions || []);
};

const selectFinderLocation = async (feature: any) => {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;
  const response = await fetch(`https://api.mapbox.com/search/searchbox/v1/retrieve/${feature.mapbox_id}?session_token=msnow-freelancer-location&access_token=${token}`);
  const json = await response.json();
  const result = json.features?.[0];
  if (!result?.geometry?.coordinates) return;

  const [lng, lat] = result.geometry.coordinates;
  const props = result.properties || {};
  const context = props.context || {};
  const city = context.place?.name || context.locality?.name || props.name || "";
  const state = normalizeState(context.region?.region_code || context.region?.name || "");
  const label = city && state ? `${city}, ${state}` : feature.full_address || feature.name || city;
  setFinderAddLocation(label);
  setFinderAddLat(lat);
  setFinderAddLng(lng);
  setFinderAddLocationResults([]);
};

  const tabAssignments =
  activeTab === "today"
    ? todayAssignments
    : activeTab === "tomorrow"
    ? tomorrowAssignments
    : activeTab === "planning"
    ? planningAssignments
    : archiveResults;


const mobileRemItems =
  activeTab === "today" || activeTab === "tomorrow"
    ? tabAssignments.flatMap((assignment) => {
        const isCapitolHill =
          assignment.special_type === "capitol_hill" ||
          assignment.title.toLowerCase() === "capitol hill";

        if (isCapitolHill) {
          const positions: CapitolPositionBlock[] = assignment.special_payload?.positions || [];
          return orderedCapitolPositions(positions)
            .filter((position) => position.rem_url)
            .map((position) => ({
              key: `${assignment.id}-${position.id}`,
              assignmentId: assignment.id,
              label: `DC/Capitol Hill - ${position.displayName || position.position}`,
              remId: position.rem_id || "",
              url: position.rem_url || "",
            }));
        }

        return assignmentRemSelections(assignment).map((feed, index) => ({
          key: `${assignment.id}-${feed.rem_id}`,
          assignmentId: assignment.id,
          label: `${assignment.state ? `${assignment.state}/` : ""}${assignment.title}${assignmentRemSelections(assignment).length > 1 ? ` — LiveU ${index + 1}` : ""}`,
          remId: feed.rem_id,
          url: feed.rem_url,
        }));
      })
    : [];

const fetchRemFeeds = async () => {
  const { data, error } = await supabase
    .from("rem_feeds")
    .select("*")
    .order("rem_id", { ascending: true });

  console.log("REM FEEDS DATA:", data);
  console.log("REM FEEDS ERROR:", error);

  if (error) {
    setStatus("REM feed load error: " + error.message);
    return;
  }

  setRemFeeds(data || []);
};

const fetchArchive = async () => {
  const hasArchiveFilter = Boolean(
    archiveDate ||
      archivePersonId ||
      archivePersonSearch.trim() ||
      archiveAssignmentSearch.trim() ||
      archiveLocationSearch.trim() ||
      archiveClient
  );

  // Never load the entire historical archive just because the Archive tab opened.
  if (!hasArchiveFilter) {
    setArchiveResults([]);
    setArchiveHasSearched(false);
    setStatus("Choose at least one Archive filter, then search.");
    return;
  }

  let query = supabase
    .from("assignments")
    .select("*, assignment_personnel(*, contacts(*))")
    .lt("coverage_date", todayStr)
    .order("coverage_date", { ascending: false });

  if (archiveDate) query = query.eq("coverage_date", archiveDate);
  if (archiveClient) query = query.eq("client", archiveClient);
  if (archiveLocationSearch.trim()) {
    query = query.ilike("location_label", `%${archiveLocationSearch.trim()}%`);
  }

  const { data, error } = await query;

  if (error) {
    setStatus("Archive error: " + error.message);
    return;
  }

  const personNeedle = archivePersonSearch.trim().toLowerCase();
  const assignmentNeedle = archiveAssignmentSearch.trim().toLowerCase();
  const locationNeedle = archiveLocationSearch.trim().toLowerCase();

  const filtered = (data || []).filter((a) => {
    const matchesPerson = archivePersonId
      ? a.assignment_personnel?.some((p: Personnel) => p.contact_id === archivePersonId)
      : !personNeedle ||
        a.assignment_personnel?.some((p: Personnel) =>
          (p.contacts?.full_name || "").toLowerCase().includes(personNeedle)
        );

    const matchesAssignment =
      !assignmentNeedle || (a.title || "").toLowerCase().includes(assignmentNeedle);

    const matchesLocation =
      !locationNeedle ||
      [a.location_label, a.city, a.state]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(locationNeedle);

    return matchesPerson && matchesAssignment && matchesLocation;
  });

  setArchiveResults(filtered);
  setArchiveHasSearched(true);
  setStatus("");
};

const searchArchivePeople = async (value: string) => {
  setArchivePersonSearch(value);
  // Archive person search deliberately uses names, not a single contact ID:
  // duplicate records for the same person must return one combined history.
  setArchivePersonId("");

  if (!value.trim()) {
    setArchivePersonSuggestions([]);
    return;
  }

  const { data, error } = await supabase
    .from("contacts")
    .select("full_name")
    .ilike("full_name", `%${value.trim()}%`)
    .limit(50);

  if (error) {
    setArchivePersonSuggestions([]);
    return;
  }

  const names = [...new Map(
    (data || [])
      .map((contact: Pick<Contact, "full_name">) => contact.full_name?.trim())
      .filter(Boolean)
      .map((name) => [name!.toLowerCase(), name!] as const)
  ).values()]
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 10);

  setArchivePersonSuggestions(names);
};

const searchArchiveLocations = async (value: string) => {
  setArchiveLocationSearch(value);

  if (!value.trim()) {
    setArchiveLocationSuggestions([]);
    return;
  }

  const { data, error } = await supabase
    .from("assignments")
    .select("location_label, city, state")
    .ilike("location_label", `%${value.trim()}%`)
    .limit(30);

  if (error) return;

  const suggestions = [...new Set(
    (data || [])
      .map((assignment: any) =>
        assignment.location_label ||
        [assignment.city, assignment.state].filter(Boolean).join(", ")
      )
      .filter(Boolean)
  )]
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 10);

  setArchiveLocationSuggestions(suggestions);
};

const archiveLocationInput = (inputClassName: string, compact = false) => (
  <div className="relative">
    <input
      type="text"
      className={inputClassName}
      value={archiveLocationSearch}
      onChange={(e) => searchArchiveLocations(e.target.value)}
      placeholder="Location"
    />
    {archiveLocationSearch.trim() && archiveLocationSuggestions.length > 0 && (
      <div className={`${compact ? "mt-1" : "absolute z-20 mt-1"} max-h-52 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl`}>
        {archiveLocationSuggestions.map((location) => (
          <button
            key={location}
            type="button"
            onClick={() => {
              setArchiveLocationSearch(location);
              setArchiveLocationSuggestions([]);
            }}
            className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-800"
          >
            {location}
          </button>
        ))}
      </div>
    )}
  </div>
);

// Refresh only an Archive search the user has explicitly run. This keeps edited
// Archive cards current without ever loading the entire historical archive on tab open.
useEffect(() => {
  if (activeTab !== "archive" || !archiveHasSearched) return;
  fetchArchive();
}, [assignments]);

  const fetchAssignments = async () => {
    const pageSize = 1000;
    const allAssignments: Assignment[] = [];

    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from("assignments")
        .select("*, assignment_personnel(*, contacts(*))")
        .order("coverage_date", { ascending: true })
        .range(from, from + pageSize - 1);

      if (error) {
        setStatus("Fetch error: " + error.message);
        return;
      }

      const page = (data || []) as Assignment[];
      allAssignments.push(...page);

      if (page.length < pageSize) break;
    }

    setAssignments(allAssignments);
  };

  const fetchActivityLog = async () => {
    const { data, error } = await supabase
      .from("activity_log")
      .select("id, assignment_id, assignment_title, action, actor_email, actor_name, created_at")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) {
      console.warn("Activity log load error:", error.message);
      return;
    }
    setActivityLog((data || []) as ActivityLogEntry[]);
  };

  const activityForAssignment = (assignment: Assignment, action?: string) => {
    const groupIds = new Set(
      assignmentGroupMembers(assignment, assignments).map((member) => member.id)
    );
    return activityLog.find(
      (entry) =>
        Boolean(entry.assignment_id && groupIds.has(entry.assignment_id)) &&
        (!action || entry.action === action)
    );
  };

  const activityActor = (entry?: ActivityLogEntry) =>
    (entry?.actor_email && managedUserNamesByEmail[entry.actor_email.toLowerCase()]) ||
    entry?.actor_name ||
    entry?.actor_email?.split("@")[0] ||
    "";

  const canViewAssignmentAttribution =
    !showDeskView && (userType === "admin" || userType === "logistics");

  const lastEditedBy = (assignment: Assignment) => {
    const activity = activityForAssignment(assignment);
    return assignment.special_payload?.last_edited_by_name ||
      assignment.special_payload?.last_edited_by_email ||
      activityActor(activity) ||
      assignment.special_payload?.submitted_by_name ||
      assignment.special_payload?.submitted_by_email ||
      "";
  };

  const fulfilledBy = (assignment: Assignment) =>
    assignment.special_payload?.fulfilled_by_name ||
    assignment.special_payload?.fulfilled_by_email ||
    activityActor(activityForAssignment(assignment, "fulfilled")) ||
    "";

  const usesLastEditOnlyAttribution = (assignment: Assignment) =>
    assignment.title.toLowerCase() === "white house" ||
    assignment.special_type === "capitol_hill" ||
    assignment.title.toLowerCase() === "capitol hill" ||
    isStandbyAssignment(assignment);

  const fulfilledButtonLabel = (assignment: Assignment) =>
    !usesLastEditOnlyAttribution(assignment) && canViewAssignmentAttribution && fulfilledBy(assignment)
      ? `Fulfilled by ${fulfilledBy(assignment)}`
      : "Sent";

  const fetchContacts = async () => {
    const { data, error } = await supabase
      .from("contacts")
      .select("*")
      .eq("is_active", true)
      .order("full_name", { ascending: true });

    if (error) {
      setStatus("Contacts error: " + error.message);
      return;
    }

    setContacts(data || []);
  };

  const fetchFreelancerProfiles = async () => {
    const { data, error } = await supabase.from("freelancer_profiles").select("*");
    if (error) {
      // The table is added by the accompanying one-time SQL migration. Keep
      // the rest of Mission Control usable until that migration is run.
      console.warn("Freelancer profiles load error:", error.message);
      return;
    }
    setFreelancerProfiles(Object.fromEntries((data || []).map((profile: FreelancerProfile) => [profile.contact_id, profile])));
  };

  const parseFreelancerCsv = (text: string) => {
    const rows: string[][] = [];
    let row: string[] = [], value = "", quoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (char === '"') {
        if (quoted && text[index + 1] === '"') { value += '"'; index += 1; }
        else quoted = !quoted;
      } else if (char === "," && !quoted) { row.push(value); value = ""; }
      else if ((char === "\n" || char === "\r") && !quoted) {
        if (char === "\r" && text[index + 1] === "\n") index += 1;
        row.push(value); if (row.some((cell) => cell.trim())) rows.push(row); row = []; value = "";
      } else value += char;
    }
    if (value || row.length) { row.push(value); rows.push(row); }
    const [headers = [], ...data] = rows;
    return data.map((cells) => Object.fromEntries(headers.map((header, index) => [header.trim(), (cells[index] || "").trim()])));
  };

  const importFreelancerIntakeCsv = async (file: File) => {
    setFreelancerImporting(true);
    try {
      const parsed = parseFreelancerCsv(await file.text());
      // Include inactive records when matching so importing the current intake
      // never creates a second contact for someone with assignment history.
      const { data: allContactRows, error: allContactsError } = await supabase
        .from("contacts")
        .select("*");
      if (allContactsError) throw new Error(allContactsError.message);
      const byIdentity = new Map<string, Record<string, string>>();
      parsed.forEach((entry) => {
        const email = (entry.Email || "").trim().toLowerCase();
        const name = (entry.Name || "").trim().toLowerCase();
        const isAssignmentDesk = email === "pc@assignmentdesk.com";
        const key = isAssignmentDesk ? `ad:${name}` : email ? `email:${email}` : `name:${name}`;
        const prior = byIdentity.get(key);
        if (!prior || new Date(entry.Timestamp || 0).getTime() >= new Date(prior.Timestamp || 0).getTime()) byIdentity.set(key, entry);
      });

      let created = 0, matched = 0, skipped = 0;
      const contactIndex = (allContactRows || contacts) as Contact[];
      for (const entry of byIdentity.values()) {
        const name = (entry.Name || "").trim();
        const email = (entry.Email || "").trim().toLowerCase();
        if (!name) { skipped += 1; continue; }
        const isAssignmentDesk = email === "pc@assignmentdesk.com";
        const candidates = isAssignmentDesk
          ? contactIndex.filter((candidate) => candidate.full_name.trim().toLowerCase() === name.toLowerCase())
          : contactIndex.filter((candidate) => (candidate.email || "").trim().toLowerCase() === email);
        if (candidates.length > 1) {
          skipped += 1;
          continue;
        }
        let contact = candidates[0];
        if (!contact) {
          const crewType = (entry["Crew Type (select all that apply)"] || "").toLowerCase();
          const role = crewType.includes("photog") || crewType.includes("video") ? "photog" : "audio";
          const locationParts = (entry.Location || "").split(",").map((part) => part.trim()).filter(Boolean);
          const { data, error } = await supabase.from("contacts").insert({
            full_name: name,
            email: isAssignmentDesk ? null : email || null,
            phone: isAssignmentDesk ? null : (entry["Phone Number"] || "").trim() || null,
            role_type: role,
            staff_or_freelance: "freelance",
            vendor_status: "pending",
            base_city: locationParts[0] || null,
            base_state: locationParts[1] || null,
            has_liveu: (entry["Do you have a LiveU?"] || "").toLowerCase() === "yes",
            has_drone: (entry["Do you have a drone?"] || "").toLowerCase() === "yes",
            is_active: true,
            recommendation_status: "neutral",
          }).select().single();
          if (error || !data) { skipped += 1; continue; }
          contact = data as Contact;
          contactIndex.push(contact);
          created += 1;
        } else matched += 1;

        const travel = entry["Willingness to Travel (select all that apply)"] || "";
        const profile: FreelancerProfile = {
          contact_id: contact.id,
          source_response_at: entry.Timestamp && !Number.isNaN(new Date(entry.Timestamp).getTime()) ? new Date(entry.Timestamp).toISOString() : null,
          source_location_raw: entry.Location || null,
          travel_response_raw: travel || null,
          can_drive_local: /local shoot|under 100 miles/i.test(travel),
          can_drive_long_distance: /long distances|overnight/i.test(travel),
          can_fly_domestic: /fly to different cities|fly/i.test(travel),
          can_travel_international: /international/i.test(travel),
          has_liveu: (entry["Do you have a LiveU?"] || "").toLowerCase() === "yes",
          liveu_serial: (entry["If you selected yes above, what is your LiveU S/N?"] || "").replace(/^n\/a$/i, "").trim() || null,
          liveu_serials: normalizeLiveUUnits(entry["If you selected yes above, what is your LiveU S/N?"]),
          has_drone: (entry["Do you have a drone?"] || "").toLowerCase() === "yes",
          gear_notes: entry["List your available gear below. Please separate gear by line."] || null,
          carnet_available: (entry["Do you have a carnet for your gear?"] || "").toLowerCase() === "yes",
          carnet_details: entry["If you selected yes above, please list out the countries and expiration of your carnet."] || null,
          vendor_onboarded: (entry["Have you been onboarded as a Versant freelance vendor?"] || "").toLowerCase() === "yes",
          intake_notes: entry["Anything else you would like us to know?"] || null,
          assignment_desk_network: isAssignmentDesk,
        };
        const { error: profileError } = await supabase.from("freelancer_profiles").upsert(profile, { onConflict: "contact_id" });
        if (profileError) throw new Error(profileError.message);
      }
      await fetchContacts();
      await fetchFreelancerProfiles();
      setStatus(`Freelancer intake imported: ${matched} matched, ${created} added, ${skipped} skipped.`);
    } catch (error: any) {
      setStatus("Freelancer intake import error: " + (error?.message || "Unknown error"));
    } finally {
      setFreelancerImporting(false);
    }
  };

  const fetchCollaborations = async () => {
    const { data } = await supabase
      .from("crew_collaboration_history")
      .select("*");

    setCollaborations(data || []);
  };

  const loadClientCommsRecipients = async () => {
    const { data, error } = await supabase
      .from("client_comms_recipients")
      .select("id, client, display_name, email")
      .order("client", { ascending: true });
    if (error) {
      console.error("Client comms recipients load error:", error);
      setStatus("Could not load Client Comms Recipients: " + error.message);
      return;
    }
    setClientCommsRecipients((data || []) as ClientCommsRecipient[]);
  };

  const addClientCommsRecipient = async () => {
    const email = clientCommsEmail.trim().toLowerCase();
    if (!email) return;
    const { error } = await supabase.from("client_comms_recipients").insert({
      client: clientCommsClient,
      display_name: clientCommsName.trim() || null,
      email,
    });
    if (error) {
      setStatus("Client Comms save error: " + error.message);
      return;
    }
    setClientCommsName("");
    setClientCommsEmail("");
    await loadClientCommsRecipients();
  };

  const removeClientCommsRecipient = async (id: string) => {
    const { error } = await supabase.from("client_comms_recipients").delete().eq("id", id);
    if (error) { setStatus("Client Comms remove error: " + error.message); return; }
    await loadClientCommsRecipients();
  };

  useEffect(() => {
    fetchAssignments();
    fetchActivityLog();
    fetchContacts();
    fetchFreelancerProfiles();
    fetchCollaborations();
    fetchRemFeeds();
    loadClientCommsRecipients();
  }, []);

  useEffect(() => {
    if (!startDate) {
      return;
    }

    const dates = datesBetween(
      startDate,
      isMultiDay ? endDate || startDate : startDate
    );

    setDayBlocks((existing) =>
      dates.map((date) => {
        const current = existing.find((d) => d.date === date);

        return (
          current || {
            id: crypto.randomUUID(),
            date,
            title,
            type: "live",
            liveReady: "09:00",
            rollTime: "09:00",
            onSite: defaultOnSiteLocal("09:00", assignmentState),
            onSiteOverride: false,
            txStart: "08:00",
            txEnd: "18:00",
            locationQuery: selectedLocationLabel || locationQuery || "",
            locationLabel: selectedLocationLabel || locationQuery || "",
            city: assignmentCity || "",
            state: assignmentState || "",
            latitude: assignmentLat,
            longitude: assignmentLng,
            newsgatheringLabel: "newsgathering",
            securityRequested: false,
          }
        );
      })
    );
  }, [startDate, endDate, isMultiDay]);

  useEffect(() => {
    if (!nativeRequestOpen || !dayBlocks.length) return;
    const hasLiveDay = dayBlocks.some((day) => day.type === "live");
    setNativeRequestType(hasLiveDay ? "live" : "newsgathering");
    if (hasLiveDay && !["liveu", "fiber"].includes(nativeRequestTransmission)) {
      setNativeRequestTransmission("liveu");
    }
  }, [nativeRequestOpen, dayBlocks, nativeRequestTransmission]);

const sanitizeCustomRemoteHtml = (html: string) => {
  if (typeof window === "undefined") return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed").forEach((node) => node.remove());
  doc.body.querySelectorAll("*").forEach((node) => {
    [...node.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (node.tagName.toLowerCase() === "a" && name === "href") return;
      node.removeAttribute(attr.name);
    });
    if (node.tagName.toLowerCase() === "a") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
  return doc.body.innerHTML;
};

const customRoleDefault = (contact?: Contact) => {
  if (!contact) return "";
  if (contact.role_type === "reporter") return "Talent";
  if (contact.role_type === "producer") return "Producer";
  if (contact.role_type === "photog") return "Photog";
  if (contact.role_type === "audio") return "Audio";
  return contact.role_type || "Crew";
};

const resetCustomRemote = () => {
  setCustomRemoteEditingId(null);
  setCustomRemoteTitle("");
  setCustomRemoteDate(activeTab === "planning" ? addDays(tomorrowStr, 1) : tomorrowStr);
  setCustomRemoteEndDate("");
  setCustomRemoteLocationQuery("");
  setCustomRemoteLocationResults([]);
  setCustomRemoteLocationLabel("");
  setCustomRemoteCity("");
  setCustomRemoteState("");
  setCustomRemoteLat(null);
  setCustomRemoteLng(null);
  setCustomRemoteHtml("");
  setCustomRemoteRecipientIds([]);
  setCustomRemoteRecipientQuery("");
};

const searchCustomRemoteLocations = async (query: string) => {
  setCustomRemoteLocationQuery(query);
  if (query.length < 3) {
    setCustomRemoteLocationResults([]);
    return;
  }
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;
  const url = `https://api.mapbox.com/search/searchbox/v1/suggest?q=${encodeURIComponent(query)}&limit=6&language=en&session_token=msnow-custom-remote-location&access_token=${token}`;
  const response = await fetch(url);
  const json = await response.json();
  setCustomRemoteLocationResults(json.suggestions || []);
};

const selectCustomRemoteLocation = async (feature: any) => {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;
  const retrieveUrl = `https://api.mapbox.com/search/searchbox/v1/retrieve/${feature.mapbox_id}?session_token=msnow-custom-remote-location&access_token=${token}`;
  const response = await fetch(retrieveUrl);
  const json = await response.json();
  const result = json.features?.[0];
  if (!result) return;
  const [lng, lat] = result.geometry.coordinates;
  const props = result.properties || {};
  const context = props.context || {};
  const countryName = context.country?.name || feature.properties?.country || "";
  const countryCode = context.country?.country_code || context.country?.country_code_alpha_2 || "";
  const isUS = countryCode.toUpperCase() === "US";
  const state = isUS ? normalizeState(context.region?.region_code || context.region?.name || "") : "INTL";
  const city = context.place?.name || context.locality?.name || props.name || "";
  const name = feature.name || feature.text || feature.properties?.name || city;
  const isCityOnly = !name || name.toLowerCase() === city.toLowerCase();
  const country = context.country?.name || context.country?.country_code || "";
  const label = isUS
    ? isCityOnly ? `${city}, ${state}` : `${name} | ${city}, ${state}`
    : isCityOnly ? `${city}, ${countryName}` : `${name} | ${city}, ${countryName}`;
  setCustomRemoteLocationLabel(label);
  setCustomRemoteLocationQuery(label);
  setCustomRemoteCity(city);
  setCustomRemoteState(state);
  setCustomRemoteLat(lat);
  setCustomRemoteLng(lng);
  setCustomRemoteLocationResults([]);
};

const customRemoteDates = (startDate: string, endDate?: string) => {
  if (!startDate) return [];
  const last = endDate && endDate >= startDate ? endDate : startDate;
  const dates: string[] = [];
  let cursor = new Date(`${startDate}T12:00:00Z`);
  const finish = new Date(`${last}T12:00:00Z`);
  while (cursor <= finish) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000);
  }
  return dates;
};

const saveCustomRemote = async () => {
  const richHtml = sanitizeCustomRemoteHtml(customRemoteEditorRef.current?.innerHTML || customRemoteHtml);
  if (!customRemoteTitle.trim()) { setStatus("Assignment name is required."); return; }
  if (!customRemoteDate) { setStatus("Start date is required."); return; }
  if (customRemoteEndDate && customRemoteEndDate < customRemoteDate) { setStatus("End date cannot be before start date."); return; }
  if (!customRemoteLocationLabel && !customRemoteLocationQuery.trim()) { setStatus("Location is required."); return; }

  const dates = customRemoteDates(customRemoteDate, customRemoteEndDate);
  const existing = customRemoteEditingId
    ? assignments.find((item) => item.id === customRemoteEditingId)
    : null;
  const groupId = existing?.crew_request_group_id || crypto.randomUUID();

  if (customRemoteEditingId) {
    let idsToDelete = [customRemoteEditingId];
    if (existing?.crew_request_group_id) {
      const { data } = await supabase
        .from("assignments")
        .select("id")
        .eq("crew_request_group_id", existing.crew_request_group_id);
      if (data?.length) idsToDelete = data.map((row: any) => row.id);
    }
    await supabase.from("assignment_personnel").delete().in("assignment_id", idsToDelete);
    const { error: deleteError } = await supabase.from("assignments").delete().in("id", idsToDelete);
    if (deleteError) { setStatus("Custom Remote update error: " + deleteError.message); return; }
  }

  const rows = dates.map((date) => ({
    title: customRemoteTitle.trim(),
    start_date: customRemoteDate,
    end_date: customRemoteEndDate || customRemoteDate,
    coverage_date: date,
    city: customRemoteCity || null,
    state: customRemoteState || null,
    location_label: customRemoteLocationLabel || customRemoteLocationQuery.trim(),
    latitude: customRemoteLat,
    longitude: customRemoteLng,
    assignment_type: "custom",
    assignment_day_type: "custom",
    newsgathering_label: null,
    live_ready_time_et: null,
    roll_time_et: null,
    tx_window_start_et: null,
    tx_window_end_et: null,
    client: "MS NOW",
    special_type: "custom_remote",
    special_payload: { custom_html: richHtml },
    crew_request_group_id: groupId,
    status: "fulfilled",
    missing_fields: [],
  }));

  const { data: savedRows, error } = await supabase
    .from("assignments")
    .insert(rows)
    .select("id");
  if (error) { setStatus("Custom Remote error: " + error.message); return; }

  const recipientLinks = (savedRows || []).flatMap((row) =>
    customRemoteRecipientIds.map((contactId) => ({
      assignment_id: row.id,
      contact_id: contactId,
      role: "email_recipient",
      display_label: "Email Recipient",
    }))
  );

  if (recipientLinks.length > 0) {
    const { error: recipientError } = await supabase
      .from("assignment_personnel")
      .insert(recipientLinks);
    if (recipientError) {
      setStatus("Custom Remote recipient error: " + recipientError.message);
      return;
    }
  }

  const wasEditing = Boolean(customRemoteEditingId);
  setCustomRemoteHtml(richHtml);
  setCustomRemoteOpen(false);
  resetCustomRemote();
  setStatus(wasEditing ? "Custom Remote saved ✅" : "Custom Remote added ✅");
  await fetchAssignments();
};

const openCustomRemoteEdit = async (a: Assignment) => {
  let group: Assignment[] = [a];
  if (a.crew_request_group_id) {
    const { data } = await supabase
      .from("assignments")
      .select("*, assignment_personnel(*, contacts(*))")
      .eq("crew_request_group_id", a.crew_request_group_id)
      .order("coverage_date", { ascending: true });
    if (data?.length) group = data as Assignment[];
  }
  const first = group[0];
  const last = group[group.length - 1];
  setCustomRemoteEditingId(a.id);
  setCustomRemoteTitle(first.title || "");
  setCustomRemoteDate(first.coverage_date || first.start_date || tomorrowStr);
  setCustomRemoteEndDate(group.length > 1 ? (last.coverage_date || last.end_date || "") : "");
  const loc = first.location_label || [first.city, first.state].filter(Boolean).join(", ");
  setCustomRemoteLocationQuery(loc);
  setCustomRemoteLocationLabel(loc);
  setCustomRemoteCity(first.city || "");
  setCustomRemoteState(first.state || "");
  setCustomRemoteLat(first.latitude ?? null);
  setCustomRemoteLng(first.longitude ?? null);
  setCustomRemoteHtml(first.special_payload?.custom_html || "");
  setCustomRemoteRecipientIds(
    Array.from(
      new Set(
        group.flatMap((assignment) =>
          (assignment.assignment_personnel || [])
            .filter((person) => person.role === "email_recipient")
            .map((person) => person.contact_id)
        )
      )
    )
  );
  setCustomRemoteRecipientQuery("");
  setCustomRemoteOpen(true);
  setTimeout(() => {
    if (customRemoteEditorRef.current) customRemoteEditorRef.current.innerHTML = first.special_payload?.custom_html || "";
  }, 0);
};

const richTextCommand = (command: string) => {
  customRemoteEditorRef.current?.focus();
  if (command === "createLink") {
    const url = window.prompt("Link URL");
    if (!url) return;
    document.execCommand("createLink", false, url);
  } else {
    document.execCommand(command, false);
  }
};

const searchLocations = async (query: string) => {
  setLocationQuery(query);
  const requestSequence = ++locationSearchSequenceRef.current;

  if (query.length < 3) {
    setLocationResults([]);
    return;
  }

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;

const url = `https://api.mapbox.com/search/searchbox/v1/suggest?q=${encodeURIComponent(
  query
)}&limit=6&language=en&session_token=msnow-location-search&access_token=${token}`;

  const response = await fetch(url);
  const json = await response.json();

  // Ignore a delayed result for a previous query; otherwise an old location
  // list can overwrite the current typed city (e.g. Los Angeles).
  if (requestSequence === locationSearchSequenceRef.current) {
    setLocationResults(json.suggestions || []);
  }
};

  const saveManualLocation = () => {
    setSelectedLocationLabel(locationQuery);
    setAssignmentCity(locationQuery);
    setAssignmentState("");
    setAssignmentLat(null);
    setAssignmentLng(null);
    setDayBlocks((days) =>
      days.map((day) =>
        day.onSiteOverride
          ? day
          : { ...day, onSite: defaultOnSiteLocal(day.liveReady, "") }
      )
    );
    setLocationResults([]);
  };

const selectLocation = async (feature: any) => {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;

  const selectedName =
  feature.name ||
  feature.text ||
  feature.properties?.name ||
  "";

  const retrieveUrl = `https://api.mapbox.com/search/searchbox/v1/retrieve/${feature.mapbox_id}?session_token=msnow-location-search&access_token=${token}`;

  const response = await fetch(retrieveUrl);
  const json = await response.json();

  const result = json.features?.[0];
  if (!result) return;

  const [lng, lat] = result.geometry.coordinates;
  const props = result.properties || {};
  const context = props.context || {};

const countryName =
  context.country?.name ||
  feature.properties?.country ||
  "";

const countryCode =
  context.country?.country_code ||
  context.country?.country_code_alpha_2 ||
  "";

const isUS = countryCode.toUpperCase() === "US";

const state = isUS
  ? normalizeState(context.region?.region_code || context.region?.name || "")
  : "INTL";

const rawCity =
  context.place?.name ||
  context.locality?.name ||
  feature.properties?.name ||
  "";
const city = /^new york city$/i.test(rawCity) ? "New York" : rawCity;

const name =
  feature.name ||
  feature.text ||
  feature.properties?.name ||
  "";

const isCityOnly =
  name.toLowerCase() === city.toLowerCase() ||
  (/^new york city$/i.test(name) && city === "New York") ||
  !name;

const label = isUS
  ? isCityOnly
    ? `${city}, ${state}`
    : `${name} | ${city}, ${state}`
  : isCityOnly
  ? `${city}, ${countryName}`
    : `${name}, ${city}, ${countryName}`;

  setSelectedLocationLabel(label);
  setLocationQuery(label);
  setAssignmentCity(city);
  setAssignmentState(normalizeState(state));
  setAssignmentLat(lat);
  setAssignmentLng(lng);
  setDayBlocks((days) =>
    days.map((day) =>
      day.onSiteOverride
        ? day
        : { ...day, onSite: defaultOnSiteLocal(day.liveReady, normalizeState(state)) }
    )
  );
  setLocationResults([]);
};

  const updateCrewRow = (
    group: CrewRow[],
    setGroup: (rows: CrewRow[]) => void,
    rowId: string,
    field: keyof CrewRow,
    value: CrewRow[keyof CrewRow]
  ) => {
    setGroup(
      group.map((row) =>
        row.id === rowId ? { ...row, [field]: value } : row
      )
    );
  };

  // Extending a shoot inherits the actual final-day crew. A Tuesday-only Audio
  // row, for example, does not follow a Monday-Wednesday shoot into Thursday;
  // a person covering Wednesday does. Full Shoot Coverage remains open-ended.
  const carryFinalDayCoverageToExtendedDates = (
    previousDates: string[],
    nextDates: string[]
  ) => {
    const orderedPreviousDates = [...previousDates].sort();
    const previousFinalDate = orderedPreviousDates[orderedPreviousDates.length - 1];
    const addedEndDates = nextDates.filter(
      (date) => !previousDates.includes(date) && (!previousFinalDate || date > previousFinalDate)
    );
    if (!previousFinalDate || !addedEndDates.length) return;

    const carry = <T extends CrewRow>(rows: T[]): T[] =>
      rows.map((row) => {
      const selected = normalizedCoverageDates(row.coverageDates);
        // [] represents Full Shoot Coverage and automatically includes added
        // dates without needing a concrete date list.
        if (!selected.length) return row;
        return selected.includes(previousFinalDate)
          ? { ...row, coverageDates: [...new Set([...selected, ...addedEndDates])].sort() }
          : row;
      }) as T[];

    setReporters(carry);
    setProducers(carry);
    setPhotogs(carry);
    setAudios(carry);
    setCustomCrew((rows) => carry(rows));
  };

  const updateManualCrewField = (
    group: CrewRow[],
    setGroup: (rows: CrewRow[]) => void,
    rowId: string,
    field: keyof CrewRow,
    value: string
  ) => {
    setGroup(
      group.map((row) =>
        row.id === rowId ? { ...row, mode: "manual", [field]: value } : row
      )
    );
  };

  const addCrewRow = (
    group: CrewRow[],
    setGroup: (rows: CrewRow[]) => void
  ) => {
    setGroup([...group, emptyCrewRow()]);
  };

  const removeCrewRow = (
    group: CrewRow[],
    setGroup: (rows: CrewRow[]) => void,
    rowId: string
  ) => {
    setGroup(group.filter((row) => row.id !== rowId));
  };

  const freelancerDistance = (contact: Contact) => {
    const miles = distanceMiles(
      assignmentLat,
      assignmentLng,
      contact.latitude,
      contact.longitude
    );

    return miles == null ? null : Math.round(miles);
  };

  const getWorkedWith = (contact: Contact) => {
    const hits = collaborations
      .filter(
        (c) =>
          c.crew_contact_id === contact.id &&
          selectedPartnerIds.includes(c.partner_contact_id)
      )
      .sort((a, b) => b.times_worked_together - a.times_worked_together)
      .slice(0, 3);

    return hits
      .map((h) => `${h.partner_name} (${h.times_worked_together}x)`)
      .join(", ");
  };

  const freelancerProfileFor = (contact: Contact) => freelancerProfiles[contact.id];
  const freelancerHasLiveU = (contact: Contact) =>
    freelancerProfileFor(contact)?.has_liveu ?? contact.has_liveu ?? false;
  const freelancerLiveUUnits = (contact: Contact) =>
    normalizeLiveUUnits(
      freelancerProfileFor(contact)?.liveu_serials?.length
        ? freelancerProfileFor(contact)?.liveu_serials
        : freelancerProfileFor(contact)?.liveu_serial || contact.default_liveu
    );
  const freelancerHasDrone = (contact: Contact) =>
    freelancerProfileFor(contact)?.has_drone ?? contact.has_drone ?? false;

  const freelancerTravelEligible = (contact: Contact) => {
    const profile = freelancerProfileFor(contact);
    // Legacy contacts without an intake profile remain selectable. Once a
    // profile exists, its declared travel availability is an eligibility rule.
    if (!profile) return true;
    if (assignmentState === "INTL") return profile.can_travel_international === true;
    const miles = freelancerDistance(contact);
    if (miles == null) return true;
    if (miles <= 100) return profile.can_drive_local !== false;
    if (miles <= 500) return profile.can_drive_long_distance === true || profile.can_fly_domestic === true;
    return profile.can_fly_domestic === true;
  };

  const freelancerIsAlreadyAssigned = (contact: Contact) => {
    const requestedDates = new Set(dayBlocks.map((day) => day.date).filter(Boolean));
    if (!requestedDates.size) return false;
    const currentlyEditing = assignments.find((assignment) => assignment.id === editingAssignmentId);
    const currentGroupId = currentlyEditing?.crew_request_group_id;

    return assignments.some((assignment) => {
      if (assignment.id === editingAssignmentId) return false;
      if (currentGroupId && assignment.crew_request_group_id === currentGroupId) return false;
      if (String(assignment.status || "").toLowerCase().includes("cancel")) return false;
      const assignmentDate = assignmentDateValue(assignment);
      if (!assignmentDate || !requestedDates.has(assignmentDate)) return false;
      return (assignment.assignment_personnel || []).some((person) => person.contact_id === contact.id);
    });
  };

  const scoreFreelancer = (contact: Contact) => {
    let score = 0;
    const miles = freelancerDistance(contact);

    if (miles != null) {
      score += Math.max(0, 150 - miles);
    } else {
      if (
        assignmentCity &&
        contact.base_city?.toLowerCase() === assignmentCity.toLowerCase()
      ) {
        score += 100;
      }

      if (
        assignmentState &&
        contact.base_state?.toLowerCase() === assignmentState.toLowerCase()
      ) {
        score += 40;
      }
    }

    if ((freelancerProfileFor(contact)?.vendor_onboarded ?? (contact.vendor_status === "approved"))) score += 20;
    if (freelancerHasLiveU(contact)) score += 10;
    if (freelancerHasDrone(contact)) score += 5;
    if (freelancerProfileFor(contact)?.carnet_available) score += assignmentState === "INTL" ? 30 : 3;
    if (getWorkedWith(contact)) score += 25;

    // Editorial/operations preference from the freelancer master contact card.
    // Recommended freelancers rise to the top; Do Not Recommend stays searchable
    // but is pushed to the bottom of the recommendation list/map.
    if (contact.recommendation_status === "recommend") score += 30;
    if (contact.recommendation_status === "do_not_recommend") score -= 10000;

    return Math.round(score);
  };

  const rankedFreelancers = (role: "photog" | "audio") => {
    const pool = role === "photog" ? freelancePhotogContacts : freelanceAudioContacts;

    return pool
      .filter((c) => {
        if (finderNeedsLiveU && !freelancerHasLiveU(c)) return false;
        if (finderNeedsDrone && !freelancerHasDrone(c)) return false;
        if (!freelancerTravelEligible(c)) return false;
        if (freelancerIsAlreadyAssigned(c)) return false;

        if (
          freelancerSearch &&
          !c.full_name.toLowerCase().includes(freelancerSearch.toLowerCase())
        ) {
          return false;
        }

        return true;
      })
      .sort((a, b) => scoreFreelancer(b) - scoreFreelancer(a));
  };

  const FREELANCE_RATES = {
    photogLaborDay: 900,
    photogOtHourly: 135,
    audioLaborDay: 650,
    audioOtHourly: 97.5,
    cameraPackageDay: 875,
    liveUDay: 600,
    droneDay: 500,
  } as const;

  const freelancerBillableDays = (row: CrewRow) => {
    const selectedDates = normalizedCoverageDates(row.coverageDates);
    return Math.max(1, selectedDates.length || dayBlocks.length || 1);
  };

  const estimateFreelancerCost = (row: CrewRow, role: "photog" | "audio") => {
    const laborPerDay = role === "photog" ? FREELANCE_RATES.photogLaborDay : FREELANCE_RATES.audioLaborDay;
    const gearPerDay = role === "photog" && row.includeFreelancerGear !== false ? FREELANCE_RATES.cameraPackageDay : 0;
    const liveUPerDay = row.useFreelancerLiveU ? FREELANCE_RATES.liveUDay : 0;
    const dronePerDay = row.useFreelancerDrone ? FREELANCE_RATES.droneDay : 0;
    const dailyTotal = laborPerDay + gearPerDay + liveUPerDay + dronePerDay;
    return { laborPerDay, gearPerDay, liveUPerDay, dronePerDay, dailyTotal, total: dailyTotal * freelancerBillableDays(row) };
  };

  const selectedFreelancerEstimates = [
    ...photogs.map((row) => ({ row, role: "photog" as const })),
    ...audios.map((row) => ({ row, role: "audio" as const })),
  ].filter(({ row }) => {
    const contact = contacts.find((c) => c.id === row.contactId);
    return Boolean(contact && contact.staff_or_freelance === "freelance");
  });

  const comprehensiveFreelanceEstimate = selectedFreelancerEstimates.reduce(
    (sum, item) => sum + estimateFreelancerCost(item.row, item.role).total,
    0
  );

  const updateFreelancerEstimate = (
    group: CrewRow[],
    setGroup: (rows: CrewRow[]) => void,
    rowId: string,
    patch: Partial<CrewRow>
  ) => {
    setGroup(group.map((row) => (row.id === rowId ? { ...row, ...patch } : row)));
  };

  const validateFulfillment = () => {
    const missing: string[] = [];

    const hasLiveU = photogs.some((row) => {
  const contact = contacts.find((c) => c.id === row.contactId);

  return Boolean(
    row.liveuOverride ||
      row.liveuSn ||
      contact?.default_liveu
  );
});

    const dayUsesFiber = (day: DayBlock) => day.transmissionMode === "fiber";

    // A serial number is required only for an actual LiveU transmission.
    const requiresLiveU =
      !dayBlocks.length ||
      dayBlocks.some(
        (day) => (day.transmissionMode || "liveu") === "liveu"
      );

    if (requiresLiveU && !hasLiveU) {
  missing.push("LiveU");
}

    if (!title) missing.push("story slug");
    if (isMultiCity) {
      dayBlocks.forEach((day) => {
        if (!day.locationLabel && !day.locationQuery) {
          missing.push(`${formatLongDate(day.date)} location`);
        }
      });
    } else if (!selectedLocationLabel && !locationQuery) {
      missing.push("location");
    }
    if (!startDate) missing.push("date");

    dayBlocks.forEach((day) => {
      if (day.type === "live" && !day.liveReady) {
        missing.push(`${formatLongDate(day.date)} live ready`);
      }

      const hasFiberCode = photogs.some((row) => {
        const coverage = normalizedCoverageDates(row.coverageDates);
        return (
          (!coverage.length || coverage.includes(day.date)) &&
          Boolean((row.liveuOverride || row.liveuSn || "").trim())
        );
      }) || additionalTransmissionUnits.some((unit) => Boolean(unit.value.trim()));
      if (dayUsesFiber(day) && !hasFiberCode) {
        missing.push(`${formatLongDate(day.date)} fiber code`);
      }

      if (day.type === "newsgathering" && !day.rollTime) {
        missing.push(`${formatLongDate(day.date)} roll time`);
      }
    });

    if (!reporters.some((r) => r.contactId || r.name)) missing.push("talent");
    if (!producers.some((p) => p.contactId || p.name || p.contactId === "self")) {
      missing.push("producer");
    }
    if (!photogs.some((p) => p.contactId || p.name)) missing.push("photog");
    const selectedPhotogRows = photogs.filter((p) => p.contactId || p.name);

const copyTomorrowForReview = async () => {
  const html = `
    <strong>MS NOW Field CVG | ${formatLongDate(tomorrowStr)}</strong><br>
    MS NOW Assignment Desk: 646-832-1010<br>
    Slack Home: <a href="https://versantmedia.enterprise.slack.com/docs/T08T89577JA/F09K3FPT45R">#ms-assignmentdesk</a><br><br>
    NOTE: Crews call into Versant Transmission at 201-735-4300. To feed video into WG-A, please call Ingest at 201-735-3333.<br><br>
    <em>For updates or questions, please reach out to MS NOW Newsgathering Logistics at <a href="mailto:logistics@ms.now">logistics@ms.now</a> or 646-832-1020.</em>
    <br><br>
    ${tomorrowAssignments
      .map((a) => exactAssignmentBlock(a))
      .join("<br><br>")}
    <br><br>## ## ##
  `;

  const plain = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  await navigator.clipboard.write([
    new ClipboardItem({
      "text/html": new Blob([html], { type: "text/html" }),
      "text/plain": new Blob([plain], { type: "text/plain" }),
    }),
  ]);

  setStatus("Tomorrow remotes copied for review ✅");
};

const hasAnyPhotogLiveU = selectedPhotogRows.some((row) => {
  const contact = contacts.find((c) => c.id === row.contactId);

  return Boolean(
    row.liveuOverride ||
      row.liveuSn ||
      contact?.default_liveu ||
      contact?.has_liveu
  );
});

    return missing;
  };

  const createManualContact = async (
    row: CrewRow,
    role: "reporter" | "producer" | "photog" | "audio" | "other",
    freelance: boolean
  ) => {
    const { data, error } = await supabase
      .from("contacts")
      .insert([
        {
          full_name: row.name,
          phone: row.phone || null,
          email: row.email || null,
          role_type: role,
          staff_or_freelance: freelance ? "freelance" : "staff",
          vendor_status: freelance ? "unknown" : "approved",
          base_city: freelance ? assignmentCity || null : null,
          base_state: freelance ? assignmentState || null : null,
          default_liveu: row.liveuSn || null,
          has_liveu: Boolean(row.liveuSn),
        },
      ])
      .select()
      .single();

    if (error || !data) throw new Error(error?.message || "Contact error");

    return data.id as string;
  };

  const addAdditionalRole = async () => {
    if (!additionalRoleLabel.trim()) {
      setStatus("Enter a role before adding it.");
      return;
    }
    let contactId = additionalRoleContactId;
    let manualName = "";
    if (!contactId) {
      if (!additionalRoleManual || !additionalRoleName.trim()) {
        setStatus("Select a contact or enter a new person's name.");
        return;
      }
      const { data, error } = await supabase
        .from("contacts")
        .insert({
          full_name: additionalRoleName.trim(),
          phone: additionalRolePhone.trim() || null,
          email: additionalRoleEmail.trim() || null,
          role_type: "other",
          staff_or_freelance: "staff",
          vendor_status: "approved",
        })
        .select()
        .single();
      if (error || !data) {
        setStatus("Could not add the new contact: " + (error?.message || "Unknown error"));
        return;
      }
      contactId = data.id;
      manualName = data.full_name;
      setContacts((current) => [...current, data as Contact]);
    }
    setCustomCrew((crew) => [
      ...crew,
      {
        ...emptyCrewRow(),
        contactId,
        name: manualName,
        roleLabel: additionalRoleLabel.trim(),
        isAdded: true,
      },
    ]);
    setAdditionalRoleModalOpen(false);
    setAdditionalRoleLabel("");
    setAdditionalRoleSearch("");
    setAdditionalRoleContactId("");
    setAdditionalRoleManual(false);
    setAdditionalRoleName("");
    setAdditionalRolePhone("");
    setAdditionalRoleEmail("");
  };

const insertPersonnel = async (
  assignmentId: string,
  previousShootDates: string[] = [],
  manualContactIds = new Map<string, string>()
) => {
  const peopleToInsert: any[] = [];
  // An empty coverage_dates array means Full Shoot Coverage. This keeps full
  // crew assignments attached when dates are subsequently added to a shoot;
  // only explicit partial coverage stores a concrete date list.
  const coverageFor = (row: CrewRow) => {
    const allDates = dayBlocks.map((day) => day.date).filter(Boolean);
    const selectedDates = normalizedCoverageDates(row.coverageDates);
    const orderedPreviousDates = [...previousShootDates].sort();
    const previousFinalDate = orderedPreviousDates[orderedPreviousDates.length - 1];
    const addedEndDates = allDates.filter(
      (date) => !previousShootDates.includes(date) && (!previousFinalDate || date > previousFinalDate)
    );
    const isFullCoverage =
      selectedDates.length === 0 ||
      (selectedDates.length === allDates.length &&
        allDates.every((date) => selectedDates.includes(date))) ||
      // Existing rows that covered every former day remain full coverage when
      // this save extends the shoot with additional days.
      (previousShootDates.length > 0 &&
        allDates.length > previousShootDates.length &&
        selectedDates.length === previousShootDates.length &&
        previousShootDates.every((date) => selectedDates.includes(date)));
    if (isFullCoverage) return [];
    return previousFinalDate && selectedDates.includes(previousFinalDate)
      ? [...new Set([...selectedDates, ...addedEndDates])].sort()
      : selectedDates;
  };

  // A new manually-entered person can be attached to every day of a
  // multi-day shoot. Resolve that person once per save, then reuse their ID
  // for the remaining daily assignment records.
  const resolveManualContact = async (
    row: CrewRow,
    role: "reporter" | "producer" | "photog" | "audio" | "other",
    freelance: boolean
  ) => {
    const cached = manualContactIds.get(row.id);
    if (cached) return cached;
    const contactId = await createManualContact(row, role, freelance);
    manualContactIds.set(row.id, contactId);
    return contactId;
  };

  for (const row of reporters) {
    let contactId = row.contactId;

    // Keep the N/A contact link on the assignment so Save Draft preserves
    // the user's explicit N/A selection. Display/email helpers already
    // suppress N/A from crew output.
    if (row.mode === "manual" && !contactId && row.name) {
      contactId = await resolveManualContact(row, "reporter", false);
    }

    if (contactId) {
      peopleToInsert.push({
        assignment_id: assignmentId,
        contact_id: contactId,
        role: "reporter",
        coverage_dates: coverageFor(row),
      });
    }
  }

  for (const row of producers) {
    let contactId = row.contactId;

    // Keep the N/A contact link on the assignment so Save Draft preserves
    // the user's explicit N/A selection. Display/email helpers already
    // suppress N/A from crew output.
    if (contactId === "self") {
      for (const reporter of reporters) {
        const reporterContact = contacts.find((c) => c.id === reporter.contactId);

        if (
          reporter.contactId &&
          reporterContact?.full_name?.trim().toLowerCase() !== "n/a"
        ) {
          peopleToInsert.push({
            assignment_id: assignmentId,
            contact_id: reporter.contactId,
            role: "reporter_producer",
            coverage_dates: coverageFor(reporter),
          });
        }
      }
    } else {
      if (row.mode === "manual" && !contactId && row.name) {
        contactId = await resolveManualContact(row, "producer", false);
      }

      if (contactId) {
        peopleToInsert.push({
          assignment_id: assignmentId,
          contact_id: contactId,
          role: "producer",
          coverage_dates: coverageFor(row),
        });
      }
    }
  }

for (const row of photogs) {
  let contactId = row.contactId;

  if (row.mode === "manual" && !contactId && row.name) {
    contactId = await resolveManualContact(row, "photog", true);
  }

  if (row.mode === "database" && !contactId && row.name) {
    contactId = await resolveManualContact(row, "photog", false);
  }

  if (contactId) {
    const contact = contacts.find((c) => c.id === contactId);

    const activePhotogCount = photogs.filter(
      (p) => p.contactId || p.name
    ).length;

    const isDroneOp = Boolean(row.isDroneOperator);

    peopleToInsert.push({
      assignment_id: assignmentId,
      contact_id: contactId,
      role: "photog",
      coverage_dates: coverageFor(row),
      display_label: isDroneOp
        ? activePhotogCount === 1
          ? "Photog/Drone Op"
          : "Drone Op"
        : "Photog",
      liveu_override:
        row.liveuOverride ||
        (dayBlocks.some((day) => day.transmissionMode === "fiber")
          ? null
          : contact?.default_liveu || row.liveuSn || null),
      selected_via:
        row.selectedVia ||
        (contact?.staff_or_freelance === "freelance"
          ? "freelancer_finder"
          : "staff_dropdown"),
      distance_miles: contact ? freelancerDistance(contact) : null,
      selected_reason: row.selectedReason || null,
      freelancer_gear_used:
        contact?.staff_or_freelance === "freelance"
          ? row.includeFreelancerGear !== false
          : null,
      freelancer_liveu_used:
        contact?.staff_or_freelance === "freelance"
          ? Boolean(row.useFreelancerLiveU)
          : null,
      freelancer_drone_used:
        contact?.staff_or_freelance === "freelance"
          ? Boolean(row.useFreelancerDrone)
          : null,
    });
  }
}

    for (const row of audios) {
      let contactId = row.contactId;

      if (row.mode === "manual" && !contactId && row.name) {
        contactId = await resolveManualContact(row, "audio", true);
      }

      if (contactId) {
        const contact = contacts.find((c) => c.id === contactId);

        peopleToInsert.push({
          assignment_id: assignmentId,
          contact_id: contactId,
          role: "audio",
          coverage_dates: coverageFor(row),
          liveu_override:
            row.liveuOverride || contact?.default_liveu || row.liveuSn || null,
          selected_via: "freelancer_finder",
          distance_miles: contact ? freelancerDistance(contact) : null,
          selected_reason: row.selectedReason || null,
          freelancer_gear_used: false,
          freelancer_liveu_used: Boolean(row.useFreelancerLiveU),
          freelancer_drone_used: false,
        });
      }
    }

    for (const row of customCrew) {
      if (!row.isAdded || !row.roleLabel.trim()) continue;
      let contactId = row.contactId;
      if (row.mode === "manual" && !contactId && row.name) {
        contactId = await resolveManualContact(row, "other", false);
      }
      if (!contactId) continue;
      peopleToInsert.push({ assignment_id: assignmentId, contact_id: contactId, role: "other", display_label: row.roleLabel.trim(), coverage_dates: coverageFor(row) });
    }

    // Native requests can include people who should receive the work order
    // without being assigned a crew role. Preserve them when Logistics fulfills
    // or edits that request.
    nativeRequestNotifyIds.forEach((contactId) => {
      if (contactId) peopleToInsert.push({ assignment_id: assignmentId, contact_id: contactId, role: "email_recipient", coverage_dates: nativeRequestCoverageDates[`notify:${contactId}`] || [] });
    });

    if (peopleToInsert.length > 0) {
      const { error } = await supabase
        .from("assignment_personnel")
        .insert(peopleToInsert);

      if (error) throw new Error(error.message);
    }
  };

  const resetForm = () => {
    setEditingAssignmentId(null);
    setTitle("");
    setIsMultiDay(false);
    setStartDate("");
    setEndDate("");
    setDayBlocks([]);
    setCustomCrew([]);
    setCustomCrewSearches({});
    setAdditionalTransmissionUnits([]);
    setIsMultiCity(false);
    setIsMultiTitle(false);
    setAssignmentCity("");
    setAssignmentState("");
    setAssignmentLat(null);
    setAssignmentLng(null);
    setLocationQuery("");
    setLocationResults([]);
    setSelectedLocationLabel("");
    setWorkOrderNumber("");
    setAssignmentClient("MS NOW");
    setReporters([]);
    setProducers([]);
    setPhotogs([]);
    setAudios([]);
    setNativeRequestNotifyIds([]);
    setNativeRequestCoverageDates({});
    setNativeRequestCoverageEditing([]);
    setCrewContactSearches({});
    setCrewRequestPanelOpen(false);
    setAssignmentNotes("");
    setShootDetails("");
    setTxWindowEditingDayIds([]);
    setOnSiteEditingDayIds([]);
    setHardOutEditingDayIds([]);
    setCrewCoverageEditingRowIds([]);
  };

  const openNativeCrewRequest = () => {
    resetForm();
    setNativeRequestEditingId(null);
    setNativeRequestEditingRequestId(null);
    setNativeRequestEditingGroupId(null);
    setNativeRequestTalentIds([]);
    setNativeRequestProducerIds([]);
    setNativeRequestNotifyIds([]);
    setNativeRequestContactSearches({});
    setNativeRequestCoverageDates({});
    setNativeRequestCoverageEditing([]);
    setNativeRequestDrone(false);
    setNativeRequestDroneDates([]);
    setNativeRequestAudioDates([]);
    setNativeRequestSecurityDates([]);
    setNativeRequestTransmission("liveu");
    setNativeRequestOtherTransmission("");
    setNativeRequestType("live");
    setNativeRequestLiveReady("");
    setNativeRequestRollTime("");
    setNativeRequestFirmness("firm");
    setNativeRequestCameraCount(1);
    setNativeRequestSpecialGear("");
    setNativeResourceDatesOpen(null);
    setNativeRequestOpen(true);
  };

  const isEmbeddedCrewRequest = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("embed") === "1";
  const closeNativeCrewRequest = () => {
    setNativeRequestOpen(false);
    if (isEmbeddedCrewRequest && window.parent !== window) {
      window.parent.postMessage({ type: "mission-control-crew-request-closed" }, window.location.origin);
    }
  };

  // Producer and reporter portals intentionally link back to the single,
  // canonical request form.  The old route kept the query string but never
  // opened the form, so it looked like a redirect to Logistics.
  useEffect(() => {
    if (!session?.user?.id) return;
    if (new URLSearchParams(window.location.search).get("v2") !== "request") return;

    openNativeCrewRequest();
    window.history.replaceState({}, "", window.location.pathname);
  }, [session?.user?.id]);

  const openNativeCrewRequestForEdit = async (request: Assignment) => {
    setStatus("");
    resetForm();
    let requestDays: Assignment[] = [request];
    const { data, error } = request.crew_request_group_id
      ? await supabase.from("assignments").select("*, assignment_personnel(*, contacts(*))").eq("crew_request_group_id", request.crew_request_group_id).order("coverage_date", { ascending: true })
      : await supabase.from("assignments").select("*, assignment_personnel(*, contacts(*))").eq("id", request.id).order("coverage_date", { ascending: true });
    if (error) {
      setStatus(`Could not open crew request: ${error.message}`);
      return;
    }
    if (data?.length) requestDays = data as Assignment[];
    const first = requestDays[0];
    const details = first.special_payload || {};
    const firstDate = first.coverage_date || first.start_date || "";
    const lastDate = requestDays[requestDays.length - 1]?.coverage_date || requestDays[requestDays.length - 1]?.end_date || firstDate;
    const location = first.location_label || [first.city, first.state].filter(Boolean).join(", ");
    const personnel = requestDays.flatMap((day) => day.assignment_personnel || []);
    const idsForRole = (role: string, fallback: string[] = []) => {
      const ids = personnel.filter((person) => person.role === role).map((person) => person.contact_id).filter(Boolean);
      return [...new Set(ids.length ? ids : fallback)];
    };
    const coverageForRole = (role: string, prefix: string) => Object.fromEntries(
      personnel.filter((person) => person.role === role && person.contact_id).map((person) => [`${prefix}:${person.contact_id}`, person.coverage_dates || []])
    );

    setNativeRequestEditingId(first.id);
    setNativeRequestEditingRequestId(first.work_order_number || null);
    setNativeRequestEditingGroupId(first.crew_request_group_id || null);
    setTitle(first.title || "");
    setStartDate(firstDate);
    setEndDate(requestDays.length > 1 ? lastDate : "");
    setIsMultiDay(requestDays.length > 1);
    setAssignmentClient((first.client || "MS NOW") as AssignmentClient);
    setLocationQuery(location);
    setSelectedLocationLabel(location);
    setAssignmentCity(first.city || "");
    setAssignmentState(first.state || "");
    setAssignmentLat(first.latitude ?? null);
    setAssignmentLng(first.longitude ?? null);
    setIsMultiCity(new Set(requestDays.map((day) => day.location_label || [day.city, day.state].filter(Boolean).join(", "))).size > 1);
    setDayBlocks(requestDays.map((day) => ({
      id: day.id,
      date: day.coverage_date || day.start_date,
      title: day.title || "",
      type: day.assignment_day_type === "newsgathering" ? "newsgathering" : "live",
      liveReady: day.live_ready_time_et?.slice(0, 5) || "09:00",
      rollTime: day.roll_time_et?.slice(0, 5) || "09:00",
      onSite: day.special_payload?.on_site_time_local || "",
      onSiteOverride: Boolean(day.special_payload?.on_site_overridden),
      txStart: "", txEnd: "", hardOut: "", transmissionMode: "liveu", transmissionOther: "",
      locationQuery: day.location_label || [day.city, day.state].filter(Boolean).join(", "),
      locationLabel: day.location_label || [day.city, day.state].filter(Boolean).join(", "),
      city: day.city || "", state: day.state || "", latitude: day.latitude ?? null, longitude: day.longitude ?? null,
      newsgatheringLabel: day.newsgathering_label === "hfr" ? "hfr" : "newsgathering",
      securityRequested: Boolean(day.special_payload?.security_requested),
    })));
    setNativeRequestTalentIds(idsForRole("reporter", Array.isArray(details.requested_talent_ids) ? details.requested_talent_ids : []));
    setNativeRequestProducerIds(idsForRole("producer", Array.isArray(details.requested_producer_ids) ? details.requested_producer_ids : []));
    setNativeRequestNotifyIds(idsForRole("email_recipient", Array.isArray(details.additional_notify_ids) ? details.additional_notify_ids : []));
    setNativeRequestCoverageDates({ ...coverageForRole("reporter", "talent"), ...coverageForRole("producer", "producer"), ...coverageForRole("email_recipient", "notify") });
    setNativeRequestFirmness(details.request_firmness === "tentative" ? "tentative" : "firm");
    setNativeRequestCameraCount(Number(details.requested_camera_count) || 1);
    setNativeRequestTransmission(String(details.requested_transmission || first.transmission_type || "liveu"));
    setNativeRequestOtherTransmission(details.requested_other_transmission || (first.transmission_type === "other" ? first.transmission_details || "" : ""));
    setNativeRequestType(requestDays.some((day) => day.assignment_day_type === "live") ? "live" : "newsgathering");
    setNativeRequestDrone(Boolean(details.requested_drone));
    setNativeRequestDroneDates(Array.isArray(details.requested_drone_dates) ? details.requested_drone_dates : []);
    setNativeRequestAudioDates(Array.isArray(details.requested_audio_dates) ? details.requested_audio_dates : []);
    setNativeRequestSecurityDates(Array.isArray(details.requested_security_dates) ? details.requested_security_dates : []);
    setNativeRequestSpecialGear(details.requested_special_gear || "");
    setShootDetails(first.shoot_details || "");
    setAssignmentNotes(first.notes || "");
    setNativeRequestOpen(true);
  };

  const submitNativeCrewRequest = async () => {
    const requestDates = datesBetween(startDate, endDate || startDate);
    if (!title.trim() || !startDate || !requestDates.length || !locationQuery.trim()) {
      setStatus("Request needs a slug, start date, and selected location.");
      return;
    }

    setNativeRequestSubmitting(true);
    try {
      const idAlphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const idBytes = crypto.getRandomValues(new Uint32Array(10));
      const requestId = nativeRequestEditingRequestId || `Rec${Array.from(idBytes, (value) => idAlphabet[value % idAlphabet.length]).join("")}`;
      const groupId = nativeRequestEditingGroupId || (requestDates.length > 1 ? crypto.randomUUID() : null);
      const submittedByName =
        session?.user?.user_metadata?.full_name ||
        session?.user?.email ||
        "Mission Control user";
      const submittedByEmail = session?.user?.email || "";
      const transmissionDetails =
        nativeRequestTransmission === "liveu"
          ? null
          : nativeRequestTransmission === "other"
            ? nativeRequestOtherTransmission.trim() || "Other transmission"
          : nativeRequestTransmission === "fiber" ? "Fiber" : null;

      const requestRows = requestDates.map((date) => {
        const day = dayBlocks.find((item) => item.date === date);
        const dayType = day?.type || nativeRequestType;
        const dayLocation = isMultiCity && day
          ? day.locationLabel || day.locationQuery || locationQuery.trim()
          : selectedLocationLabel || locationQuery.trim();
        const dayState = isMultiCity && day ? day.state || assignmentState : assignmentState;
        const dayLiveReady = day?.liveReady || nativeRequestLiveReady;
        const dayRollTime = day?.rollTime || nativeRequestRollTime;
        const onSite = dayType === "live"
          ? day?.onSite || defaultOnSiteLocal(dayLiveReady, dayState)
          : null;
        return {
        title: title.trim(),
        start_date: date,
        end_date: date,
        coverage_date: date,
        crew_request_group_id: groupId,
        city: isMultiCity && day ? day.city || assignmentCity || null : assignmentCity || null,
        state: dayState || null,
        location_label: dayLocation,
        latitude: isMultiCity && day ? day.latitude : assignmentLat,
        longitude: isMultiCity && day ? day.longitude : assignmentLng,
        assignment_type: dayType,
        assignment_day_type: dayType,
        newsgathering_label: dayType === "newsgathering" ? day?.newsgatheringLabel || "newsgathering" : null,
        client: assignmentClient,
        live_ready_time_et: dayType === "live" ? dayLiveReady || null : null,
        roll_time_et: dayType === "newsgathering" ? dayRollTime || null : null,
        transmission_type: nativeRequestTransmission === "liveu" ? "liveu" : nativeRequestTransmission === "fiber" ? "fiber" : "other",
        transmission_details: transmissionDetails,
        work_order_number: requestId,
        status: "needs_crew",
        missing_fields: ["photog"],
        shoot_details: shootDetails || null,
        notes: assignmentNotes || null,
        special_payload: {
          request_source: "mission_control",
          submitted_by_name: submittedByName,
          submitted_by_email: submittedByEmail,
          submitted_at: new Date().toISOString(),
          last_edited_by_name: submittedByName,
          last_edited_by_email: submittedByEmail || null,
          last_edited_at: new Date().toISOString(),
          request_firmness: nativeRequestFirmness,
          requested_camera_count: nativeRequestCameraCount,
          requested_liveu: nativeRequestTransmission === "liveu",
          requested_drone: nativeRequestDrone,
          requested_drone_dates: nativeRequestDroneDates,
          requested_audio_dates: nativeRequestAudioDates,
          requested_security_dates: nativeRequestSecurityDates,
          requested_special_gear: nativeRequestSpecialGear || null,
          requested_talent_ids: nativeRequestTalentIds,
          requested_producer_ids: nativeRequestProducerIds,
          additional_notify_ids: nativeRequestNotifyIds,
          requested_transmission: nativeRequestTransmission,
          transmission_mode: nativeRequestTransmission,
          requested_other_transmission: nativeRequestTransmission === "other" ? nativeRequestOtherTransmission.trim() || null : null,
          on_site_time_local: onSite,
          on_site_overridden: Boolean(day?.onSiteOverride),
          security_requested: nativeRequestSecurityDates.includes(date),
        },
      };
      });

      if (nativeRequestEditingId && nativeRequestEditingRequestId) {
        const { data: existingRows, error: existingError } = await supabase
          .from("assignments")
          .select("id")
          .eq("work_order_number", requestId)
          .eq("status", "needs_crew");
        if (existingError) throw new Error(existingError.message);
        const existingIds = (existingRows || []).map((row: { id: string }) => row.id);
        if (existingIds.length) {
          const { error: personnelDeleteError } = await supabase
            .from("assignment_personnel")
            .delete()
            .in("assignment_id", existingIds);
          if (personnelDeleteError) throw new Error(personnelDeleteError.message);
          const { error: assignmentDeleteError } = await supabase
            .from("assignments")
            .delete()
            .in("id", existingIds);
          if (assignmentDeleteError) throw new Error(assignmentDeleteError.message);
        }
      }

      const { data: savedRows, error } = await supabase
        .from("assignments")
        .insert(requestRows)
        .select("id, coverage_date");
      if (error || !savedRows?.length) throw new Error(error?.message || "Could not create request.");

      const personnel = savedRows.flatMap((row: any) => [
        ...nativeRequestTalentIds.map((contactId) => ({ assignment_id: row.id, contact_id: contactId, role: "reporter", coverage_dates: nativeRequestCoverageDates[`talent:${contactId}`] || [] })),
        ...nativeRequestProducerIds.map((contactId) => ({ assignment_id: row.id, contact_id: contactId, role: "producer", coverage_dates: nativeRequestCoverageDates[`producer:${contactId}`] || [] })),
        ...nativeRequestNotifyIds.map((contactId) => ({ assignment_id: row.id, contact_id: contactId, role: "email_recipient", coverage_dates: nativeRequestCoverageDates[`notify:${contactId}`] || [] })),
      ]);
      if (personnel.length) {
        const { error: personnelError } = await supabase.from("assignment_personnel").insert(personnel);
        if (personnelError) throw new Error(personnelError.message);
      }

      closeNativeCrewRequest();
      resetForm();
      setNativeRequestEditingId(null);
      setNativeRequestEditingRequestId(null);
      setNativeRequestEditingGroupId(null);
      setStatus(nativeRequestEditingId ? `Crew request ${requestId} updated ✅` : `Crew request ${requestId} submitted ✅`);
      await logActivity(
        { id: savedRows[0].id, title: title.trim() },
        nativeRequestEditingId ? "edited crew request" : "submitted crew request"
      );
      await fetchAssignments();
      await fetchActivityLog();
    } catch (error: any) {
      setStatus(`Request error: ${error?.message || "Could not submit request."}`);
    } finally {
      setNativeRequestSubmitting(false);
    }
  };

  const cancelNativeCrewRequest = async () => {
    if (!nativeRequestEditingId || !nativeRequestEditingRequestId) return;
    if (!window.confirm("Cancel this crew request? This cannot be undone.")) return;
    setNativeRequestSubmitting(true);
    try {
      const { data: requestRows, error: requestError } = await supabase
        .from("assignments")
        .select("id")
        .eq("work_order_number", nativeRequestEditingRequestId)
        .eq("status", "needs_crew");
      if (requestError) throw new Error(requestError.message);
      const requestIds = (requestRows || []).map((row: { id: string }) => row.id);
      if (requestIds.length) {
        const { error: personnelError } = await supabase
          .from("assignment_personnel")
          .delete()
          .in("assignment_id", requestIds);
        if (personnelError) throw new Error(personnelError.message);
        const { error: deleteError } = await supabase
          .from("assignments")
          .delete()
          .in("id", requestIds);
        if (deleteError) throw new Error(deleteError.message);
      }
      closeNativeCrewRequest();
      resetForm();
      setNativeRequestEditingId(null);
      setNativeRequestEditingRequestId(null);
      setNativeRequestEditingGroupId(null);
      setStatus("Crew request canceled.");
      await fetchAssignments();
    } catch (error: any) {
      setStatus(`Could not cancel crew request: ${error?.message || "Unknown error"}`);
    } finally {
      setNativeRequestSubmitting(false);
    }
  };

  const nativeRequestDates = () => datesBetween(startDate, endDate || startDate);
  const nativeCoverageLabel = (dates: string[]) => {
    if (!dates.length) return "Full Shoot Coverage";
    const ordered = [...dates].sort();
    const first = assignmentDayLabel(ordered[0]);
    const last = assignmentDayLabel(ordered[ordered.length - 1]);
    return first === last ? `${first} Coverage` : `${first}-${last} Coverage`;
  };
  const addNativeNotifyEmail = async (rawEmail: string) => {
    const email = rawEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return;
    const existing = contacts.find((contact) => contact.email?.trim().toLowerCase() === email);
    if (existing) {
      if (!nativeRequestNotifyIds.includes(existing.id)) setNativeRequestNotifyIds((ids) => [...ids, existing.id]);
      setNativeRequestContactSearches((current) => ({ ...current, notify: "" }));
      return;
    }
    const { data, error } = await supabase
      .from("contacts")
      .insert({ full_name: email, email, role_type: "other", staff_or_freelance: "staff", vendor_status: "approved" })
      .select()
      .single();
    if (error || !data) {
      setStatus(`Could not add notify recipient: ${error?.message || "Unknown error"}`);
      return;
    }
    setContacts((current) => [...current, data as Contact].sort((a, b) => a.full_name.localeCompare(b.full_name)));
    setNativeRequestNotifyIds((ids) => ids.includes(data.id) ? ids : [...ids, data.id]);
    setNativeRequestContactSearches((current) => ({ ...current, notify: "" }));
  };
  const nativeContactPicker = (
    label: string,
    roleKey: "talent" | "producer" | "notify",
    options: Contact[],
    selectedIds: string[],
    setSelectedIds: (ids: string[]) => void
  ) => {
    const search = nativeRequestContactSearches[roleKey] || "";
    const matches = search.trim()
      ? options.filter((contact) => contact.full_name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 12)
      : [];
    const dates = nativeRequestDates();
    return <div className="relative min-w-0">
      <input value={search} onChange={(e) => setNativeRequestContactSearches((current) => ({ ...current, [roleKey]: e.target.value }))} onKeyDown={(event) => { if (roleKey === "notify" && event.key === "Enter" && /^\S+@\S+\.\S+$/.test(search.trim())) { event.preventDefault(); void addNativeNotifyEmail(search); } }} className="w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm" placeholder={label} />
      {search.trim() && <div className="absolute z-30 mt-1 max-h-48 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">{matches.map((contact) => <button key={contact.id} type="button" onClick={() => { if (!selectedIds.includes(contact.id)) setSelectedIds([...selectedIds, contact.id]); setNativeRequestContactSearches((current) => ({ ...current, [roleKey]: "" })); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-800">{contact.full_name}</button>)}{roleKey === "notify" && /^\S+@\S+\.\S+$/.test(search.trim()) && <button type="button" onClick={() => void addNativeNotifyEmail(search)} className="block w-full border-t border-slate-800 px-3 py-2 text-left text-sm text-cyan-300 hover:bg-slate-800">Add {search.trim()} as a notify recipient</button>}{matches.length === 0 && roleKey !== "notify" && <div className="px-3 py-2 text-sm text-slate-400">No matching contacts</div>}</div>}
      {selectedIds.length > 0 && <div className="mt-2 space-y-1">{selectedIds.map((contactId) => {
        const contact = contacts.find((item) => item.id === contactId);
        const coverageKey = `${roleKey}:${contactId}`;
        const explicitDates = nativeRequestCoverageDates[coverageKey] || [];
        const selectedDates = explicitDates.length ? explicitDates : dates;
        const isFull = dates.length <= 1 || (dates.length === selectedDates.length && dates.every((date) => selectedDates.includes(date)));
        return <div key={contactId} className="rounded border border-slate-700 bg-slate-950/70 p-2"><div className="flex items-center justify-between gap-2"><span className="truncate text-sm">{contact?.full_name || "Selected contact"}</span><span className="flex shrink-0 items-center gap-2">{roleKey !== "notify" && dates.length > 1 && <button type="button" onClick={() => setNativeRequestCoverageEditing((ids) => ids.includes(coverageKey) ? ids.filter((id) => id !== coverageKey) : [...ids, coverageKey])} className="rounded bg-slate-700 px-2 py-1 text-[11px] font-semibold hover:bg-slate-600">{isFull ? "Full Shoot Coverage" : nativeCoverageLabel(selectedDates)}</button>}<button type="button" onClick={() => { setSelectedIds(selectedIds.filter((id) => id !== contactId)); setNativeRequestCoverageDates((current) => { const next = { ...current }; delete next[coverageKey]; return next; }); }} className="text-xs text-rose-300">Delete</button></span></div>{roleKey !== "notify" && dates.length > 1 && nativeRequestCoverageEditing.includes(coverageKey) && <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-800 pt-2 text-xs">{dates.map((date) => <label key={date} className="inline-flex items-center gap-1"><input type="checkbox" checked={selectedDates.includes(date)} onChange={(e) => { const next = e.target.checked ? [...new Set([...selectedDates, date])] : selectedDates.filter((item) => item !== date); setNativeRequestCoverageDates((current) => ({ ...current, [coverageKey]: next.length === dates.length ? [] : next })); }} />{assignmentDayLabel(date)}</label>)}</div>}</div>;
      })}</div>}
    </div>;
  };
  const crewRequestPeopleNames = (
    assignment: Assignment,
    role: "reporter" | "producer",
    payloadKey: "requested_talent_ids" | "requested_producer_ids"
  ) => {
    const attached = (assignment.assignment_personnel || [])
      .filter((person) => person.role === role)
      .map((person) => person.contacts?.full_name)
      .filter(Boolean) as string[];
    if (attached.length) return attached;
    const requestedIds = assignment.special_payload?.[payloadKey];
    return Array.isArray(requestedIds)
      ? requestedIds.map((id) => contacts.find((contact) => contact.id === id)?.full_name).filter(Boolean) as string[]
      : [];
  };

  const nativeRequestModal = nativeRequestOpen ? (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-black/75 p-4 md:p-8">
      <div className="crew-request-modal mx-auto max-w-4xl rounded-xl border border-slate-700 bg-slate-900 p-5 text-white"><style>{`.crew-request-modal label.mb-1 { display: none; } .crew-request-modal .mb-2.text-sm.font-semibold { float:left; margin: .55rem .75rem 0 0; } .crew-request-modal .mb-2.text-sm.font-semibold + .grid { min-height: 2.5rem; }`}</style>
        <div className="mb-5 flex items-start justify-between gap-4"><h2 className="text-xl font-bold">Request a Crew</h2><button type="button" onClick={closeNativeCrewRequest} className="rounded bg-slate-700 px-3 py-1 text-sm">Close</button></div>

        <div className="grid gap-3 md:grid-cols-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="rounded border border-slate-700 bg-slate-800 p-2" placeholder="Assignment Name" />
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><select value={assignmentClient} onChange={(e) => setAssignmentClient(e.target.value as AssignmentClient)} className="rounded border border-slate-700 bg-slate-800 p-2 pr-9">{CLIENT_OPTIONS.map((client) => <option key={client} value={client}>{client}</option>)}</select><div className="flex rounded-lg bg-slate-800 p-1 text-sm"><button type="button" onClick={() => setNativeRequestFirmness("firm")} className={`rounded-md px-3 py-1.5 transition ${nativeRequestFirmness === "firm" ? "bg-emerald-700 font-semibold text-white shadow" : "text-slate-300 hover:text-white"}`}>Firm</button><button type="button" onClick={() => setNativeRequestFirmness("tentative")} className={`rounded-md px-3 py-1.5 transition ${nativeRequestFirmness === "tentative" ? "bg-amber-600 font-semibold text-white shadow" : "text-slate-300 hover:text-white"}`}>Tentative</button></div></div>
          <div className="relative md:col-span-2"><label className="mb-1 block text-xs text-slate-400">Start - End Date</label><button type="button" onClick={() => { const selectedDate = startDate ? new Date(`${startDate}T12:00:00`) : new Date(); setDateRangePickerMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)); setPendingDateRangeStart(null); setDateRangePickerOpen(true); }} className="w-full rounded border border-slate-700 bg-slate-800 px-3 py-2 text-left">{startDate ? `${formatPickerDate(startDate)}${endDate && endDate !== startDate ? ` – ${formatPickerDate(endDate)}` : ""}` : "Start - End Date"}</button>{dateRangePickerOpen && (() => { const year = dateRangePickerMonth.getFullYear(); const month = dateRangePickerMonth.getMonth(); const firstDay = new Date(year, month, 1).getDay(); const daysInMonth = new Date(year, month + 1, 0).getDate(); const toIso = (day: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`; return <div className="absolute z-40 mt-2 w-80 rounded-lg border border-slate-700 bg-slate-950 p-3 shadow-2xl"><div className="mb-3 flex items-center justify-between"><button type="button" onClick={() => setDateRangePickerMonth(new Date(year, month - 1, 1))} className="rounded px-2 py-1 hover:bg-slate-800">‹</button><span className="font-semibold">{dateRangePickerMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span><button type="button" onClick={() => setDateRangePickerMonth(new Date(year, month + 1, 1))} className="rounded px-2 py-1 hover:bg-slate-800">›</button></div><div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div><div className="mt-1 grid grid-cols-7 gap-1">{Array.from({ length: firstDay + daysInMonth }, (_, index) => { if (index < firstDay) return <span key={`empty-${index}`} />; const day = index - firstDay + 1; const iso = toIso(day); const inRange = !pendingDateRangeStart && startDate && endDate && iso >= startDate && iso <= endDate; const selected = iso === pendingDateRangeStart || (!pendingDateRangeStart && (iso === startDate || iso === endDate)); const isToday = iso === todayStr; return <button key={iso} type="button" onClick={() => selectDateRangeDate(iso)} className={`rounded px-1 py-2 text-sm ${selected ? "bg-blue-600 text-white" : inRange ? "bg-blue-900/70" : isToday ? "ring-1 ring-cyan-400/70 text-cyan-100 hover:bg-slate-800" : "hover:bg-slate-800"}`}>{day}</button>; })}</div></div>; })()}</div>
          <div className="relative flex gap-2 md:col-span-2"><div className="relative min-w-0 flex-1"><input value={locationQuery} onChange={(e) => searchLocations(e.target.value)} className="w-full rounded border border-slate-700 bg-slate-800 p-2" placeholder="Location" />{locationResults.length > 0 && <div className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">{locationResults.map((feature: any, index: number) => <button key={feature.mapbox_id || feature.id || index} type="button" onClick={() => selectLocation(feature)} className="block w-full border-b border-slate-800 p-2 text-left text-sm hover:bg-slate-800"><div className="font-semibold">{feature.name || feature.text || feature.properties?.name}</div><div className="text-xs text-slate-400">{feature.place_formatted || feature.properties?.place_formatted || feature.full_address || ""}</div></button>)}</div>}</div><button type="button" disabled={!Boolean(startDate && endDate && endDate !== startDate)} onClick={() => { const next = !isMultiCity; setIsMultiCity(next); if (next) setDayBlocks((days) => days.map((day) => day.locationQuery ? day : { ...day, locationQuery: selectedLocationLabel || locationQuery, locationLabel: selectedLocationLabel || locationQuery, city: assignmentCity, state: assignmentState, latitude: assignmentLat, longitude: assignmentLng })); }} className={`shrink-0 rounded px-3 py-2 text-sm font-medium ${isMultiCity ? "bg-blue-700" : "bg-slate-700 hover:bg-slate-600"} disabled:cursor-not-allowed disabled:opacity-40`}>Multi-Location</button></div>
        </div>

        {dayBlocks.length > 0 ? <div className="mt-4 space-y-2 rounded-lg border border-slate-700 bg-slate-950/30 p-3">{dayBlocks.map((day) => <div key={day.id} className="rounded border border-slate-700 bg-slate-900 p-3"><div className="flex items-center gap-2"><span className="w-20 shrink-0 text-sm font-semibold">{assignmentDayLabel(day.date)}</span><button type="button" onClick={() => setDayBlocks((days) => days.map((item) => item.id === day.id ? { ...item, type: "live" } : item))} className={`rounded px-3 py-2 text-sm ${day.type === "live" ? "bg-blue-700" : "bg-slate-800"}`}>Live</button><button type="button" onClick={() => setDayBlocks((days) => days.map((item) => item.id === day.id ? { ...item, type: "newsgathering", newsgatheringLabel: "newsgathering" } : item))} className={`rounded px-3 py-2 text-sm ${day.type === "newsgathering" && day.newsgatheringLabel !== "hfr" ? "bg-purple-700" : "bg-slate-800"}`}>Newsgathering</button><button type="button" onClick={() => setDayBlocks((days) => days.map((item) => item.id === day.id ? { ...item, type: "newsgathering", newsgatheringLabel: "hfr" } : item))} className={`rounded px-3 py-2 text-sm ${day.newsgatheringLabel === "hfr" ? "bg-purple-700" : "bg-slate-800"}`}>HFR</button>{isMultiCity && <div className="relative w-48 shrink-0"><input value={day.locationQuery} onChange={(e) => searchDayLocations(day.id, e.target.value)} className="w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm" placeholder="Location" />{(dayLocationResults[day.id] || []).length > 0 && <div className="absolute z-30 mt-1 max-h-52 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">{(dayLocationResults[day.id] || []).map((feature: any, index) => <button key={feature.mapbox_id || index} type="button" onClick={() => selectDayLocation(day.id, feature)} className="block w-full border-b border-slate-800 p-2 text-left text-sm hover:bg-slate-800"><div className="font-semibold">{feature.name || feature.text}</div><div className="text-xs text-slate-400">{feature.place_formatted || feature.properties?.place_formatted || ""}</div></button>)}</div>}</div>}<select value={day.type === "live" ? day.liveReady : day.rollTime} onChange={(e) => setDayBlocks((days) => days.map((item) => item.id === day.id ? item.type === "live" ? { ...item, liveReady: e.target.value } : { ...item, rollTime: e.target.value } : item))} className="ml-auto w-36 rounded border border-slate-700 bg-slate-800 p-2 text-sm">{timeOptions.map((time) => <option key={time} value={time}>{time} ET</option>)}</select></div></div>)}</div> : null}

        <div className="mt-4 grid gap-3 md:grid-cols-2">{nativeContactPicker("Talent", "talent", reporterContacts, nativeRequestTalentIds, setNativeRequestTalentIds)}{nativeContactPicker("Producer", "producer", producerContacts, nativeRequestProducerIds, setNativeRequestProducerIds)}</div>

        <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"><div className="rounded-lg border border-slate-700 bg-slate-950/30 p-3"><div className="flex items-end gap-3"><label className="w-28 text-sm">Cameras<select value={nativeRequestCameraCount} onChange={(e) => setNativeRequestCameraCount(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2">{[1,2,3,4,5,6].map((count) => <option key={count} value={count}>{count}</option>)}</select></label><div><div className="mb-1 text-sm text-slate-300">Transmission</div><div className="flex gap-2">{(["liveu", "fiber", ...(nativeRequestType === "newsgathering" ? ["mimir", "card", "other"] : [])] as const).map((mode) => <button key={mode} type="button" onClick={() => setNativeRequestTransmission(mode)} className={`rounded-md border px-3 py-2 text-sm font-medium ${nativeRequestTransmission === mode ? "border-emerald-500 bg-emerald-700 text-white" : "border-slate-700 bg-slate-800 text-slate-300"}`}>{mode === "liveu" ? "LiveU" : mode === "mimir" ? "Mimir" : mode[0].toUpperCase() + mode.slice(1)}</button>)}</div></div></div>{nativeRequestTransmission === "other" && <input value={nativeRequestOtherTransmission} onChange={(e) => setNativeRequestOtherTransmission(e.target.value)} className="mt-3 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm" placeholder="Other transmission method" />}<div className="mt-3 flex gap-2"><button type="button" onClick={() => setNativeRequestAudioDates(nativeRequestAudioDates.length ? [] : nativeRequestDates())} className={`rounded-md border px-3 py-2 text-sm font-medium ${nativeRequestAudioDates.length ? "border-emerald-500 bg-emerald-700 text-white" : "border-slate-700 bg-slate-800 text-slate-300"}`}>Audio Op</button><button type="button" onClick={() => { const dates = nativeRequestDroneDates.length ? [] : nativeRequestDates(); setNativeRequestDroneDates(dates); setNativeRequestDrone(Boolean(dates.length)); }} className={`rounded-md border px-3 py-2 text-sm font-medium ${nativeRequestDroneDates.length ? "border-emerald-500 bg-emerald-700 text-white" : "border-slate-700 bg-slate-800 text-slate-300"}`}>Drone</button><button type="button" onClick={() => setNativeRequestSecurityDates(nativeRequestSecurityDates.length ? [] : nativeRequestDates())} className={`rounded-md border px-3 py-2 text-sm font-medium ${nativeRequestSecurityDates.length ? "border-emerald-500 bg-emerald-700 text-white" : "border-slate-700 bg-slate-800 text-slate-300"}`}>Security</button></div></div><textarea value={nativeRequestSpecialGear} onChange={(e) => setNativeRequestSpecialGear(e.target.value)} className="min-h-28 rounded-lg border border-slate-700 bg-slate-800 p-2 text-sm" placeholder="Special gear requested" /></div>

        {nativeResourceDatesOpen && startDate && (() => { const config = nativeResourceDatesOpen === "audio" ? { label: "Audio Op", dates: nativeRequestAudioDates, setDates: setNativeRequestAudioDates } : nativeResourceDatesOpen === "drone" ? { label: "Drone", dates: nativeRequestDroneDates, setDates: setNativeRequestDroneDates } : { label: "Security", dates: nativeRequestSecurityDates, setDates: setNativeRequestSecurityDates }; return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4" onMouseDown={() => setNativeResourceDatesOpen(null)}><div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-2xl" onMouseDown={(event) => event.stopPropagation()}><div className="mb-3 text-lg font-semibold">{config.label} coverage</div><div className="flex flex-wrap gap-2">{nativeRequestDates().map((date) => <button key={date} type="button" onClick={() => { const next = config.dates.includes(date) ? config.dates.filter((item) => item !== date) : [...config.dates, date]; config.setDates(next); if (nativeResourceDatesOpen === "drone") setNativeRequestDrone(next.length > 0); }} className={`rounded-md border px-3 py-2 text-sm ${config.dates.includes(date) ? "border-emerald-500 bg-emerald-700 text-white" : "border-slate-700 bg-slate-800 text-slate-300"}`}>{assignmentDayLabel(date)}</button>)}</div><div className="mt-4 flex justify-end"><button type="button" onClick={() => setNativeResourceDatesOpen(null)} className="rounded bg-slate-700 px-4 py-2 text-sm font-semibold">Done</button></div></div></div>; })()}

        {(nativeRequestAudioDates.length > 0 || nativeRequestDroneDates.length > 0 || nativeRequestSecurityDates.length > 0) && <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">{[["Audio Op", nativeRequestAudioDates], ["Drone", nativeRequestDroneDates], ["Security", nativeRequestSecurityDates]].filter(([, dates]: any) => dates.length).map(([label, dates]: any) => <span key={label} className="rounded bg-slate-800 px-2 py-1">{label} {nativeCoverageLabel(dates)}</span>)}</div>}
        <textarea value={shootDetails} onChange={(e) => setShootDetails(e.target.value)} className="mt-4 min-h-24 w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-sm" placeholder="Shoot description / details" />
        <div className="mt-4">{nativeContactPicker("Additional people to notify", "notify", contacts, nativeRequestNotifyIds, setNativeRequestNotifyIds)}</div>
        <div className="mt-4 flex items-center justify-between gap-2">{nativeRequestEditingId ? <button type="button" disabled={nativeRequestSubmitting} onClick={cancelNativeCrewRequest} className="rounded bg-rose-800 px-4 py-2 text-sm font-semibold hover:bg-rose-700 disabled:opacity-50">Cancel Request</button> : <span />}<div className="flex gap-2"><button type="button" onClick={closeNativeCrewRequest} className="rounded bg-slate-700 px-4 py-2">Close</button><button type="button" disabled={nativeRequestSubmitting} onClick={submitNativeCrewRequest} className="rounded bg-emerald-700 px-4 py-2 font-semibold disabled:opacity-50">{nativeRequestSubmitting ? "Saving…" : nativeRequestEditingId ? "Save Crew Request" : "Submit Crew Request"}</button></div></div>
      </div>
    </div>
  ) : null;

const openDraft = async (assignment: Assignment) => {
  setCrewRequestPanelOpen(true);
  setStatus("");
  setTxWindowEditingDayIds([]);
  setOnSiteEditingDayIds([]);
  setHardOutEditingDayIds([]);
  setCrewCoverageEditingRowIds([]);

  const groupKey = assignment.crew_request_group_id || "";

  let assignmentsToEdit: Assignment[] = [assignment];

  if (groupKey) {
    const { data, error } = await supabase
      .from("assignments")
      .select("*, assignment_personnel(*, contacts(*))")
      .eq("crew_request_group_id", groupKey)
      .neq("status", "canceled")
      .order("coverage_date", { ascending: true });

    if (error) {
      console.error("Open draft group error:", error);
      setStatus("Could not load full multi-day request. Opening selected day only.");
    }

    if (!error && data?.length) {
      assignmentsToEdit = data as Assignment[];
    }
  }

  const firstAssignment = assignmentsToEdit[0];
  const lastAssignment = assignmentsToEdit[assignmentsToEdit.length - 1];

  setEditingAssignmentId(firstAssignment.id);
  setTitle(firstAssignment.title || "");
  setStartDate(firstAssignment.coverage_date || firstAssignment.start_date);
  setIsMultiDay(assignmentsToEdit.length > 1);
  setEndDate(
    assignmentsToEdit.length > 1
      ? lastAssignment.coverage_date || lastAssignment.end_date || ""
      : ""
  );

  const loadedLocation =
  firstAssignment.location_label ||
  [firstAssignment.city, firstAssignment.state].filter(Boolean).join(", ");

setLocationQuery(loadedLocation);
setSelectedLocationLabel(loadedLocation);
setAssignmentCity(firstAssignment.city || "");
setAssignmentState(firstAssignment.state || "");
setAssignmentLat(firstAssignment.latitude ?? null);
setAssignmentLng(firstAssignment.longitude ?? null);
setWorkOrderNumber(firstAssignment.work_order_number || "");
setAssignmentClient((firstAssignment.client || "MS NOW") as AssignmentClient);

  setDayBlocks(
    assignmentsToEdit.map((day) => ({
      id: day.id,
      date: day.coverage_date || day.start_date,
      title: day.title || "",
      type:
        day.assignment_day_type === "newsgathering"
          ? "newsgathering"
          : "live",
      liveReady: day.live_ready_time_et?.slice(0, 5) || "09:00",
      rollTime: day.roll_time_et?.slice(0, 5) || "09:00",
      onSite:
        day.special_payload?.on_site_time_local ||
        // The old draft form wrote 08:30 for every unedited on-site time.
        // Treat that known bad default as automatic, not as a user override.
        (day.special_payload?.on_site_time_et === "08:30"
          ? ""
          : day.special_payload?.on_site_time_et) ||
        defaultOnSiteLocal(day.live_ready_time_et?.slice(0, 5) || "09:00", day.state),
      // A stored automatic time is not an override.  Only the explicit flag
      // makes On-Site sticky when Live Ready subsequently changes.
      onSiteOverride: Boolean(day.special_payload?.on_site_overridden),
      txStart:
        day.tx_window_start_et?.slice(0, 5) ||
        subtractMinutes(
          day.assignment_day_type === "newsgathering"
            ? day.roll_time_et?.slice(0, 5) || "09:00"
            : day.live_ready_time_et?.slice(0, 5) || "09:00",
          60
        ),
      txEnd:
        day.tx_window_end_et?.slice(0, 5) ||
        addMinutesToTime(
          day.assignment_day_type === "newsgathering"
            ? day.roll_time_et?.slice(0, 5) || "09:00"
            : day.live_ready_time_et?.slice(0, 5) || "09:00",
          9 * 60
        ),
      hardOut: day.special_payload?.hard_out_time_et?.slice(0, 5) || "",
      transmissionMode:
        day.special_payload?.transmission_mode ||
        (["other", "mimir", "card"].includes(day.transmission_type || "")
          ? day.transmission_type
          : day.transmission_type === "fiber"
            ? "fiber"
            : "liveu"),
      transmissionOther:
        day.transmission_type === "other"
          ? day.transmission_details || ""
          : day.transmission_type === "fiber"
            ? (day.transmission_details || "").replace(/^Fiber:\s*/i, "")
            : "",
      locationQuery:
        day.location_label || [day.city, day.state].filter(Boolean).join(", ") || "",
      locationLabel:
        day.location_label || [day.city, day.state].filter(Boolean).join(", ") || "",
      city: day.city || "",
      state: day.state || "",
      latitude: day.latitude ?? null,
      longitude: day.longitude ?? null,
      newsgatheringLabel:
        day.newsgathering_label === "hfr" ? "hfr" : "newsgathering",
      securityRequested: Boolean(day.special_payload?.security_requested),
    }))
  );

  const uniqueLocations = new Set(
    assignmentsToEdit.map((day) =>
      [day.location_label || "", day.city || "", day.state || ""].join("|")
    )
  );
  setIsMultiCity(assignmentsToEdit.length > 1 && uniqueLocations.size > 1);
  setIsMultiTitle(new Set(assignmentsToEdit.map((day) => day.title)).size > 1);

  const crew = firstAssignment.assignment_personnel || [];
  setNativeRequestNotifyIds(
    crew.filter((person) => person.role === "email_recipient").map((person) => person.contact_id)
  );
  setNativeRequestCoverageDates(
    Object.fromEntries(
      crew
        .filter((person) => person.role === "email_recipient")
        .map((person) => [`notify:${person.contact_id}`, person.coverage_dates || []])
    )
  );

  const requestTalentIds = Array.isArray(firstAssignment.special_payload?.requested_talent_ids)
    ? firstAssignment.special_payload.requested_talent_ids as string[]
    : [];
  const requestProducerIds = Array.isArray(firstAssignment.special_payload?.requested_producer_ids)
    ? firstAssignment.special_payload.requested_producer_ids as string[]
    : [];
  const reporterPeople = crew.filter((p) => p.role === "reporter");
  const producerPeople = crew.filter((p) => p.role === "producer");
  const loadedReporters = (reporterPeople.length
    ? reporterPeople
    : requestTalentIds.map((contactId) => ({ contact_id: contactId, coverage_dates: [] } as any)))
    .map((p) => ({
      ...emptyCrewRow(),
      contactId: p.contact_id,
      coverageDates: p.coverage_dates || undefined,
    }));

  const loadedProducers = (producerPeople.length
    ? producerPeople
    : requestProducerIds.map((contactId) => ({ contact_id: contactId, coverage_dates: [] } as any)))
    .map((p) => ({
      ...emptyCrewRow(),
      contactId: p.contact_id,
      coverageDates: p.coverage_dates || undefined,
    }));

  const editUsesFiber = assignmentsToEdit.some(
    (day) => day.special_payload?.transmission_mode === "fiber" || day.transmission_type === "fiber"
  );

  const loadedPhotogs = crew
    .filter((p) => p.role === "photog")
    .map((p) => ({
      ...emptyCrewRow(),
      contactId: p.contact_id,
      coverageDates: p.coverage_dates || undefined,
      isDroneOperator: /drone op/i.test(p.display_label || ""),
      mode:
        p.contacts?.staff_or_freelance === "freelance"
          ? ("manual" as const)
          : ("database" as const),
      liveuOverride: editUsesFiber ? "" : p.liveu_override || p.contacts?.default_liveu || "",
      includeFreelancerGear:
        p.contacts?.staff_or_freelance === "freelance"
          ? p.freelancer_gear_used ?? true
          : false,
      useFreelancerLiveU:
        p.contacts?.staff_or_freelance === "freelance"
          ? p.freelancer_liveu_used ?? Boolean(p.contacts?.has_liveu || p.contacts?.default_liveu)
          : false,
      useFreelancerDrone:
        p.contacts?.staff_or_freelance === "freelance"
          ? p.freelancer_drone_used ?? false
          : false,
    }));

  const loadedAudios = crew
    .filter((p) => p.role === "audio")
    .map((p) => ({
      ...emptyCrewRow(),
      contactId: p.contact_id,
      coverageDates: p.coverage_dates || undefined,
      mode: "manual" as const,
      liveuOverride: p.liveu_override || p.contacts?.default_liveu || "",
      includeFreelancerGear: false,
      useFreelancerLiveU:
        p.freelancer_liveu_used ?? Boolean(p.contacts?.has_liveu || p.contacts?.default_liveu),
      useFreelancerDrone: false,
    }));

  setReporters(loadedReporters.length ? loadedReporters : [emptyCrewRow()]);
  setProducers(loadedProducers.length ? loadedProducers : [emptyCrewRow()]);
  setPhotogs(loadedPhotogs.length ? loadedPhotogs : [emptyCrewRow()]);
  setAudios(loadedAudios);
  setCustomCrew(crew.filter((p) => p.role === "other" || p.role === "custom").map((p) => ({ ...emptyCrewRow(), contactId: p.contact_id, roleLabel: p.display_label || "Crew", coverageDates: p.coverage_dates || undefined, isAdded: true })));
  const savedAdditionalUnits = firstAssignment.special_payload?.additional_transmission_units;
  setAdditionalTransmissionUnits(
    Array.isArray(savedAdditionalUnits)
      ? savedAdditionalUnits
          .filter((unit: any) => typeof unit?.value === "string")
          .map((unit: any) => ({ id: unit.id || crypto.randomUUID(), value: unit.value }))
      : []
  );
  setAssignmentNotes(firstAssignment.notes || "");
  setShootDetails(firstAssignment.shoot_details || "");
};

const openedPortalEditRef = useRef<string | null>(null);
useEffect(() => {
  const assignmentId = new URLSearchParams(window.location.search).get("edit");
  if (!assignmentId || openedPortalEditRef.current === assignmentId) return;
  const assignment = assignments.find((item) => item.id === assignmentId);
  if (!assignment) return;
  openedPortalEditRef.current = assignmentId;
  void openDraft(assignment).then(() => window.history.replaceState({}, "", window.location.pathname));
}, [assignments]);

const deleteCurrentAssignment = async () => {
  if (!editingAssignmentId) return;

  const current = assignments.find((a) => a.id === editingAssignmentId);
  const wasSent = current ? hasShootEmailBeenSent(current) : false;
  const confirmed = window.confirm(wasSent ? "Cancel this shoot? It will remain in the record as Cancelled." : "Delete this Assignment?");
  if (!confirmed) return;
  const groupKey = current?.work_order_number || "";

  let idsToDelete = [editingAssignmentId];

  if (groupKey) {
    const matching = assignments.filter((a) => a.work_order_number === groupKey);
    if (matching.length > 1) {
      idsToDelete = matching.map((a) => a.id);
    }
  }

  if (wasSent) {
    const { error } = await supabase.from("assignments").update({ status: "canceled" }).in("id", idsToDelete);
    if (error) { setStatus("Cancel error: " + error.message); return; }
    await navigator.clipboard?.writeText("This shoot has been canceled");
    setStatus("This shoot has been canceled");
    resetForm();
    fetchAssignments();
    return;
  }

  await supabase.from("assignment_personnel").delete().in("assignment_id", idsToDelete);

  const { error } = await supabase
    .from("assignments")
    .delete()
    .in("id", idsToDelete);

  if (error) {
    setStatus("Delete error: " + error.message);
    return;
  }

  setStatus("Deleted ✅");
  resetForm();
  fetchAssignments();
};

const searchDayLocations = async (dayId: string, query: string) => {
  setDayBlocks((days) => days.map((day) => day.id === dayId ? { ...day, locationQuery: query } : day));
  if (query.length < 3) {
    setDayLocationResults((current) => ({ ...current, [dayId]: [] }));
    return;
  }
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;
  const url = `https://api.mapbox.com/search/searchbox/v1/suggest?q=${encodeURIComponent(query)}&limit=6&language=en&session_token=msnow-day-location&access_token=${token}`;
  const response = await fetch(url);
  const json = await response.json();
  setDayLocationResults((current) => ({ ...current, [dayId]: json.suggestions || [] }));
};

const selectDayLocation = async (dayId: string, feature: any) => {
  const day = dayBlocks.find((item) => item.id === dayId);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return;
  const response = await fetch(`https://api.mapbox.com/search/searchbox/v1/retrieve/${feature.mapbox_id}?session_token=msnow-day-location&access_token=${token}`);
  const json = await response.json();
  const result = json.features?.[0];
  if (!result?.geometry?.coordinates) return;

  const [lng, lat] = result.geometry.coordinates;
  const props = result.properties || {};
  const context = props.context || {};
  const countryCode =
    context.country?.country_code || context.country?.country_code_alpha_2 || "";
  const isUS = countryCode.toUpperCase() === "US";
  const state = isUS
    ? normalizeState(context.region?.region_code || context.region?.name || "")
    : "INTL";
  const rawCity = context.place?.name || context.locality?.name || props.name || day?.city || "";
  const city = /^new york city$/i.test(rawCity) ? "New York" : rawCity;
  const name = feature.name || feature.text || props.name || city;
  const country = context.country?.name || context.country?.country_code || "";
  const label = isUS
    ? name.toLowerCase() === city.toLowerCase() || (/^new york city$/i.test(name) && city === "New York")
      ? `${city}, ${state}`
      : `${name}, ${city}, ${state}`
    : `${city || name}${country ? `, ${country}` : ""}`;

  setDayBlocks((days) =>
    days.map((d) =>
      d.id === dayId
        ? {
            ...d,
            locationQuery: label,
            locationLabel: label,
            city,
            state,
            latitude: lat,
            longitude: lng,
            onSite: d.onSiteOverride
              ? d.onSite
              : defaultOnSiteLocal(d.liveReady, state),
          }
        : d
    )
  );
  setDayLocationResults((current) => ({ ...current, [dayId]: [] }));
  setStatus(`${formatLongDate(day?.date)} location set ✅`);
};

useEffect(() => {
  const editId = new URLSearchParams(window.location.search).get("edit");
  if (!editId) return;
  const assignment = assignments.find((row) => row.id === editId);
  if (!assignment) return;
  openDraft(assignment);
  window.history.replaceState({}, "", window.location.pathname);
}, [assignments]);

const openOmsPicker = (a: Assignment) => {
  const group = assignmentGroupMembers(a, assignments).filter((day) => day.status !== "canceled" && !["other", "mimir", "card"].includes(day.transmission_type || ""));
  setOmsPickerAssignment(a);
  setOmsNumbersByAssignmentId(
    Object.fromEntries(group.map((day) => [day.id, day.oms_number || ""]))
  );
};

const hasShootEmailBeenSent = (a: Assignment) =>
  assignmentGroupMembers(a, assignments).some(
    (day) => Boolean(day.work_order_sent_at) || Boolean(day.work_order_snapshot)
  );

const hasEntireShootEmailBeenSent = (a: Assignment) => {
  // A work order belongs to the shoot, not to an individual daily record.
  // When a sent shoot is extended, the newly-created day has no sent timestamp
  // yet; it must still use the update path (and its highlighted change list).
  return hasShootEmailBeenSent(a);
};

const shootEmailNeedsUpdate = (a: Assignment) =>
  assignmentGroupMembers(a, assignments).some((day) =>
    Boolean(day.needs_work_order_update)
  );

const canShowOmsButton = (a: Assignment) =>
  !isSpecialRemote(a) &&
  assignmentGroupMembers(a, assignments).some((day) => !["other", "mimir", "card"].includes(day.transmission_type || "")) &&
  (hasShootEmailBeenSent(a) || groupHasOmsNumber(a));

const groupHasOmsNumber = (a: Assignment) =>
  assignmentGroupMembers(a, assignments).some((day) => Boolean(day.oms_number?.trim()));

const omsButtonLabel = (a: Assignment) => {
  // The card represents one coverage date. Its OMS control should therefore
  // reflect that date only—not another day in the grouped shoot.
  return a.oms_number?.trim() ? "Edit OMS #" : "Add OMS #";
};

const normalizedCrewSignature = (a: Assignment) =>
  (a.assignment_personnel || [])
    .filter((p) => isRealContact(p))
    .map((p) =>
      [
        p.role || "",
        p.display_label || "",
        p.contacts?.id || p.contact_id || "",
        p.contacts?.full_name || "",
        p.contacts?.phone || "",
        p.contacts?.email || "",
        p.contacts?.staff_or_freelance || "",
        (p.coverage_dates || []).slice().sort().join(","),
      ].join("|")
    )
    .sort();

const shootEmailSnapshotForDay = (a: Assignment) => ({
  date: a.coverage_date || a.start_date || "",
  city: a.city || "",
  state: a.state || "",
  location: workOrderLocation(a),
  assignment_day_type: a.assignment_day_type || "",
  newsgathering_label: a.newsgathering_label || "newsgathering",
  live_ready_time_et: formatTime(a.live_ready_time_et),
  on_site_time_local: onSiteTimeForAssignment(a),
  roll_time_et: formatTime(a.roll_time_et),
  tx_window: displayTxWindow(a),
  transmission_details: a.transmission_details || "",
    shoot_details: a.shoot_details || "",
  notes: a.notes || "",
  work_order_number: a.work_order_number || "",
  client: a.client || "MS NOW",
  security_requested: securityRequestedForDay(a),
  crew_signature: normalizedCrewSignature(a),
});

const updateHighlightStyle =
  "background:#ffff00; background-color:#ffff00; mso-highlight:yellow;";

const highlightUpdate = (content: string, changed: boolean) =>
  changed
    ? `<mark style="${updateHighlightStyle}"><span style="${updateHighlightStyle}">${content}</span></mark>`
    : content;

const shootEmailCrewHtml = (a: Assignment, highlight = false, group?: Assignment[]) =>
  (group ? combinedCrewEntriesForGroup(group) : combinedCrewEntries(a))
    .map(({ contact, label, isFreelance, coverageDates }: any) => {
      // Derive coverage from the daily records as well as the consolidated
      // value. This protects update emails from older grouped rows whose
      // repeated personnel records do not all carry the same date array.
      const matchingPersonnel = group
        ? group.flatMap((day) =>
            (day.assignment_personnel || []).map((person) => ({ day, person }))
          ).filter(
            ({ person }) =>
              person.contact_id === contact.id || person.contacts?.id === contact.id
          )
        : [];
      const explicitCoverageDates = matchingPersonnel.flatMap(({ person }) =>
        normalizedCoverageDates(person.coverage_dates)
      );
      const effectiveCoverageDates = group
        ? explicitCoverageDates.length
          // An explicit date selection is authoritative. Some legacy rows
          // have an empty duplicate beside it, which previously made the
          // update email incorrectly show that person on the full shoot.
          ? [...new Set(explicitCoverageDates)]
          : matchingPersonnel
              .filter(({ day, person }) => personCoversAssignmentDay(person, day))
              .map(({ day }) => assignmentDateValue(day))
              .filter(Boolean)
        : coverageDates || [];
      const content = `<b>${coverageDatePrefix(effectiveCoverageDates, group || [a])}${label}:</b> ${htmlContact(contact)}${
        isFreelance ? " <i>(F/L)</i>" : ""
      }`;
      return `<div style="display:block; margin:0 0 2px 0;">${highlightUpdate(
        content,
        highlight
      )}</div>`;
    })
    .join("");

const buildShootUpdateEmail = (a: Assignment, allAssignments: Assignment[]) => {
  const group = assignmentGroupMembers(a, allAssignments);
  const anchor = group[0] || a;
  const anchorSnapshot = anchor.work_order_snapshot || {};

  const highlightDiv = (content: string, changed: boolean) =>
    `<div style="display:block; margin:0; padding:0; text-indent:0;">${highlightUpdate(
      content,
      changed
    )}</div>`;

  const plainLine = (line: string, changed: boolean) =>
    `${changed ? "[UPDATED] " : ""}${line}`;

  const clientChanged = (anchor.client || "MS NOW") !== (anchorSnapshot.client || "MS NOW");
  const requestChanged =
    (anchor.work_order_number || "") !== (anchorSnapshot.work_order_number || "");

  const currentCrewSignature = normalizedCrewSignature(anchor);
  const oldCrewSignature = Array.isArray(anchorSnapshot.crew_signature)
    ? [...anchorSnapshot.crew_signature].sort()
    : [];
  const crewChanged =
    JSON.stringify(currentCrewSignature) !== JSON.stringify(oldCrewSignature);

  const transmissionChanged =
    (anchor.transmission_details || "") !==
    (anchorSnapshot.transmission_details || "");
  const shootDetailsChanged =
    (anchor.shoot_details || "") !== (anchorSnapshot.shoot_details || "");

  const headerHtml = `
    <div style="font-family: Arial, sans-serif; font-size: 14px; line-height: 1.35;">
      <div style="margin-bottom:12px;">Updates highlighted below:</div>
      <div><b><u>${anchor.state ? `${anchor.state}/` : ""}${anchor.title}</u></b></div>
      ${
        anchor.work_order_number
          ? highlightDiv(`<b>Crew Request #:</b> ${anchor.work_order_number}`, requestChanged)
          : ""
      }
      ${highlightDiv(`<b>Client:</b> ${anchor.client || "MS NOW"}`, clientChanged)}
      <div><b>Date:</b> ${workOrderDateRange(anchor, allAssignments)}</div>
  `;

  const headerText = [
    "Updates highlighted below:",
    "",
    `${anchor.state ? `${anchor.state}/` : ""}${anchor.title}`,
    anchor.work_order_number
      ? plainLine(`Crew Request #: ${anchor.work_order_number}`, requestChanged)
      : "",
    plainLine(`Client: ${anchor.client || "MS NOW"}`, clientChanged),
    `Date: ${workOrderDateRange(anchor, allAssignments)}`,
  ].filter(Boolean);

  const dayHtml: string[] = [];
  const dayText: string[] = [];

  group.forEach((day) => {
    const snapshot = day.work_order_snapshot || {};
    const multiDay = group.length > 1;
    const localTz = localTzByState[day.state || ""] || "ET";

    const location = workOrderLocation(day);
    const locationChanged =
      location !== (snapshot.location || "") ||
      (day.state || "") !== (snapshot.state || "");

    const typeChanged =
      (day.assignment_day_type || "") !== (snapshot.assignment_day_type || "") ||
      (day.newsgathering_label || "newsgathering") !==
        (snapshot.newsgathering_label || "newsgathering");

    const liveReadyChanged =
      formatTime(day.live_ready_time_et) !== (snapshot.live_ready_time_et || "");
    const rollTimeChanged =
      formatTime(day.roll_time_et) !== (snapshot.roll_time_et || "");

    if (multiDay) {
      const dayLabel = assignmentDayLabel(
        day.coverage_date || day.start_date
      ).toUpperCase();
      dayHtml.push(`<br/><div style="margin:0; padding:0;"><b>${dayLabel}</b></div>`);
      dayText.push("", dayLabel);
    } else {
      dayHtml.push("<br/>");
      dayText.push("");
    }

    dayHtml.push(highlightDiv(`<b>Location:</b> ${location}`, locationChanged));
    dayText.push(plainLine(`Location: ${location}`, locationChanged));

    if (day.assignment_day_type === "newsgathering") {
      const roll = `${formatTime(day.roll_time_et)} ET${
        localTimeFromET(day.roll_time_et, day.state)
          ? ` | ${localTimeFromET(day.roll_time_et, day.state)}`
          : ""
      }`;
      dayHtml.push(highlightDiv(`<b>Roll Time:</b> ${roll}`, typeChanged || rollTimeChanged));
      dayText.push(plainLine(`Roll Time: ${roll}`, typeChanged || rollTimeChanged));
    } else {
      if (!usesInzamam(day) && day.state !== "INTL") {
        const onSite = `${onSiteTimeForAssignment(day)} ${localTz}`;
        const onSiteChanged =
          onSiteTimeForAssignment(day) !==
          (snapshot.on_site_time_local || snapshot.on_site_time_et || "");
        dayHtml.push(
          highlightDiv(
            `<b>On Site:</b> ${onSite}`,
            typeChanged || liveReadyChanged || locationChanged || onSiteChanged
          )
        );
        dayText.push(
          plainLine(
            `On Site: ${onSite}`,
            typeChanged || liveReadyChanged || locationChanged || onSiteChanged
          )
        );
      }

      const hardOutTime = day.special_payload?.hard_out_time_et || "";
      const localLiveReady = localTimeFromET(day.live_ready_time_et, day.state);
      const localHardOut = hardOutTime
        ? localTimeFromET(hardOutTime, day.state)
        : "";
      const liveReady = `${formatTime(day.live_ready_time_et)} ET${
        hardOutTime ? ` - ${formatTime(hardOutTime)} ET` : ""
      }${
        localLiveReady
          ? ` | ${localLiveReady}${localHardOut ? ` - ${localHardOut}` : ""}`
          : ""
      }`;
      dayHtml.push(
        highlightDiv(`<b>Live Ready:</b> ${liveReady}`, typeChanged || liveReadyChanged)
      );
      dayText.push(
        plainLine(`Live Ready: ${liveReady}`, typeChanged || liveReadyChanged)
      );
    }

  });

  const securityChanged = group.some(
    (day) =>
      securityRequestedForDay(day) !==
      Boolean(day.work_order_snapshot?.security_requested)
  );

  const transmissionEntries = parsedTransmissionLines(anchor.transmission_details);
  const showTransmissionDetails = shootUsesLiveUOrFiber(group);
  const updateTransmissionHtml = showTransmissionDetails
    ? transmissionEntries.map(({ label, value, note }) => highlightDiv(`<div>${label ? `${label}: <b>${value}</b>${note ? ` ${note}` : ""}` : value}</div>`, transmissionChanged)).join("")
    : noTxTransmissionLines(group).map((line) => highlightDiv(`<div>• ${line}</div>`, transmissionChanged)).join("");
  const updateTransmissionText = showTransmissionDetails
    ? transmissionEntries.map(({ label, value, note }) => plainLine(`${label ? `${label}: ` : ""}${value}${note ? ` ${note}` : ""}`, transmissionChanged))
    : noTxTransmissionLines(group).map((line) => plainLine(`- ${line}`, transmissionChanged));

  const bodyHtml = `
      <br/>
      ${shootEmailCrewHtml(anchor, crewChanged, group)}
      <br/>${highlightDiv("<b>Transmission Details:</b>", transmissionChanged)}${updateTransmissionHtml}
      ${
        anchor.shoot_details?.trim()
          ? `<br/>${highlightDiv("<b>Shoot Details:</b>", shootDetailsChanged)}${highlightDiv(anchor.shoot_details, shootDetailsChanged)}`
          : ""
      }
      ${
        securityRequestHtml(group)
          ? highlightDiv(securityRequestHtml(group), securityChanged)
          : ""
      }
    </div>
  `;

  const crewText = shootEmailCrewHtml(anchor, false, group)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => plainLine(line, crewChanged));

  const bodyText = [
    "",
    ...crewText,
    "",
    plainLine("Transmission Details:", transmissionChanged),
    ...updateTransmissionText,
    ...(anchor.shoot_details?.trim()
      ? [
          "",
          plainLine("Shoot Details:", shootDetailsChanged),
          plainLine(anchor.shoot_details, shootDetailsChanged),
        ]
      : []),
    ...(securityRequestText(group)
      ? ["", plainLine(securityRequestText(group), securityChanged)]
      : []),
  ];

  return {
    html: headerHtml + dayHtml.join("") + bodyHtml,
    text: [...headerText, ...dayText, ...bodyText].filter((line) => line !== undefined).join("\n"),
  };
};

const markShootEmailSent = async (a: Assignment, subject: string) => {
  const group = assignmentGroupMembers(a, assignments);
  const sentAt = new Date().toISOString();

  const results = await Promise.all(
    group.map((day) =>
      supabase
        .from("assignments")
        .update({
          work_order_sent_at: sentAt,
          work_order_email_subject: subject,
          work_order_snapshot: shootEmailSnapshotForDay(day),
          needs_work_order_update: false,
        })
        .eq("id", day.id)
    )
  );

  const firstError = results.find((result) => result.error)?.error;
  if (firstError) {
    setStatus("Shoot email status update error: " + firstError.message);
    return false;
  }

  await fetchAssignments();
  return true;
};

const customRemoteEmails = (a: Assignment) => {
  return Array.from(
    new Set(
      (a.assignment_personnel || [])
        .filter((person) => person.role === "email_recipient")
        .map((person) => person.contacts?.email?.trim())
        .filter((email): email is string => Boolean(email))
    )
  );
};

const buildCustomRemoteShootEmail = (a: Assignment) => {
  const details = String(a.special_payload?.custom_html || "");
  const location = formatLocationForEmail(a);
  const dateText = workOrderDateRange(a, assignments);
  const html = `
    <div><b>${a.title}</b></div>
    <div><b>Date:</b> ${dateText}</div>
    ${location ? `<div><b>Location:</b> ${location}</div>` : ""}
    ${details ? `<br/><div>${details}</div>` : ""}
  `;
  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<li>/gi, "- ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { html, text };
};

const handleShootEmailAction = async (a: Assignment) => {
  const alreadySent = hasEntireShootEmailBeenSent(a);
  const subject = getWorkOrderSubject(a, assignments);
  const politicsCc = (a.client || "").toUpperCase() === "MS POLITICS"
    ? contacts.filter((contact) => /^(shawna|emily)\b/i.test(contact.full_name || "") && contact.email).map((contact) => contact.email).join(";")
    : "";
  const clientCommsCc = clientCommsRecipients
    .filter((recipient) => recipient.client === (a.client || "MS NOW"))
    .map((recipient) => recipient.email?.trim())
    .filter((email): email is string => Boolean(email));
  const assignmentDays = assignmentGroupMembers(a, assignments);
  const includeTransmissionCc = shootUsesLiveUOrFiber(assignmentDays);
  const ccLine = Array.from(new Set([
    ...`${STANDARD_WORK_ORDER_CC}${securityCcForAssignments(assignmentDays)}${politicsCc ? `; ${politicsCc}` : ""}`.split(";").map((email) => email.trim()).filter((email) => includeTransmissionCc || email.toLowerCase() !== "transmission@versantmedia.com"),
    ...clientCommsCc,
  ])).join(";");

  if (a.special_type === "custom_remote") {
    const { html, text } = buildCustomRemoteShootEmail(a);
    const toEmails = customRemoteEmails(a).join(";");
    const mailto = `mailto:${toEmails}?cc=${encodeURIComponent(
      ccLine
    )}&subject=${encodeURIComponent(subject)}`;

    window.open(mailto, "_blank");
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);
    await markShootEmailSent(a, subject);
    setStatus("Custom Remote email copied. Outlook compose opened with To/CC/Subject OK");
    return;
  }

  if (alreadySent) {
    const { html, text } = buildShootUpdateEmail(a, assignments);

    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);

    const marked = await markShootEmailSent(a, subject);
    if (marked) {
      setStatus(
        "Update copied with changes highlighted ✅ Find the existing Outlook thread, Reply All, and paste."
      );
    }
    return;
  }

  const { html, text } = buildWorkOrderEmail(a, assignments);

  const toEmails = [
    ...realPeopleByRole(a, "producer").map((p) => p.contacts?.email),
    ...realPeopleByRole(a, "reporter_producer").map((p) => p.contacts?.email),
    ...realPeopleByRole(a, "photog").map((p) => p.contacts?.email),
    ...realPeopleByRole(a, "audio").map((p) => p.contacts?.email),
    ...realPeopleByRole(a, "email_recipient").map((p) => p.contacts?.email),
  ]
    .filter(Boolean)
    .filter((email, index, self) => self.indexOf(email) === index)
    .join(";");

  const mailto = `mailto:${toEmails}?cc=${encodeURIComponent(
    ccLine
  )}&subject=${encodeURIComponent(subject)}`;

  // Open the compose window while this click still counts as a direct user gesture.
  // Waiting for clipboard.write first can cause Chrome to block the mailto popup.
  window.open(mailto, "_blank");

  await navigator.clipboard.write([
    new ClipboardItem({
      "text/html": new Blob([html], { type: "text/html" }),
      "text/plain": new Blob([text], { type: "text/plain" }),
    }),
  ]);

  await markShootEmailSent(a, subject);
  setStatus("Shoot email copied. Outlook compose opened with To/CC/Subject ✅");
};

const saveAssignment = async (targetStatus: "draft" | "fulfilled") => {
  if (assignmentSaveInFlightRef.current) {
    setStatus("Save already in progress…");
    return;
  }

  assignmentSaveInFlightRef.current = true;
  setAssignmentSaving(true);
  try {
  setStatus("");

  const missing = validateFulfillment();
  const manualContactIds = new Map<string, string>();

  let existingAssignment = assignments.find(
    (a) => a.id === editingAssignmentId
  );

  // The browser's operational list is intentionally not a complete history.
  // Always resolve an edited assignment from Supabase before deciding whether
  // to update a day or create a new one.
  if (editingAssignmentId && !existingAssignment) {
    const { data, error } = await supabase
      .from("assignments")
      .select("*, assignment_personnel(*, contacts(*))")
      .eq("id", editingAssignmentId)
      .single();
    if (error || !data) {
      setStatus("Could not load the existing shoot before saving: " + (error?.message || "not found"));
      return;
    }
    existingAssignment = data as Assignment;
  }

  const existingGroupId = existingAssignment?.crew_request_group_id || null;
  const isNativeRequestEdit = existingAssignment?.special_payload?.request_source === "mission_control";

  const crewRequestGroupId =
    existingGroupId || (isMultiDay ? crypto.randomUUID() : null);

  const finalStatus =
    targetStatus === "fulfilled" && missing.length === 0
      ? "fulfilled"
      : missing.length > 0
      ? "needs_crew"
      : "draft";

  if (targetStatus === "fulfilled" && missing.length > 0) {
    setStatus(`Cannot fulfill. Missing: ${missing.join(", ")}`);
    return;
  }

  const assignmentActor = await currentAssignmentActor();

  const rawLiveuValues = photogs.flatMap((row) => {
    const contact = contacts.find((c) => c.id === row.contactId);

    const serial =
      row.liveuOverride ||
      contact?.default_liveu ||
      row.liveuSn ||
      "";

    if (!serial.trim()) return [];

    const isFreelance =
      contact?.staff_or_freelance?.toLowerCase() === "freelance" ||
      row.selectedVia === "freelancer_finder" ||
      row.mode === "manual";

    return serial
      .split(/\r?\n/)
      .map((value) =>
        value
          .replace(/^LiveU S\/N:\s*/i, "")
          .replace(/^LiveU:\s*/i, "")
          .trim()
      )
      .filter(Boolean)
      .map((value) => ({
        label: isFreelance ? "LiveU S/N:" : "LiveU:",
        value,
        coverageDates: row.coverageDates?.length ? row.coverageDates : dayBlocks.map((day) => day.date).filter(Boolean),
      }));
  });
     
  const liveuLinesForDay = (day: DayBlock) =>
    rawLiveuValues
      .filter((item) => {
        const dates = normalizedCoverageDates(item.coverageDates);
        return !dates.length || !day.date || dates.includes(day.date);
      })
      .filter(
        (item, index, self) =>
          self.findIndex(
            (other) => other.label === item.label && other.value === item.value
          ) === index
      )
      .map((item) => `${item.label} ${item.value}`);

  const fiberLinesForDay = (day: DayBlock) =>
    photogs
      .filter((row) => {
        const coverage = normalizedCoverageDates(row.coverageDates);
        return !coverage.length || !day.date || coverage.includes(day.date);
      })
      .flatMap((row) => {
        return (row.liveuOverride || row.liveuSn || "").split(/\r?\n/);
      })
      .map((value) => value.replace(/^Fiber:\s*/i, "").trim())
      .filter(Boolean)
      .filter((value, index, all) => all.indexOf(value) === index)
      .map((value) => `Fiber: ${value}`);

  const additionalTransmissionLinesForDay = (day: DayBlock) => {
    const mode = day.transmissionMode || "liveu";
    if (mode === "other") return [];
    const label = mode === "fiber" ? "Fiber" : "LiveU S/N";
    return additionalTransmissionUnits
      .map((unit) => unit.value.trim())
      .filter(Boolean)
      .map((value) => `${label}: ${value}`);
  };

  const effectiveTransmissionModeForDay = (day: DayBlock) =>
    day.transmissionMode || "liveu";

  const transmissionForDay = (day: DayBlock) => {
    const mode = effectiveTransmissionModeForDay(day);
    if (mode === "other") return day.transmissionOther?.trim() || null;
    if (mode === "mimir") return "Feeding via Mimir";
    if (mode === "card") return "Feeding via Card";
    if (mode === "fiber") {
      return [...fiberLinesForDay(day), ...additionalTransmissionLinesForDay(day)].join("\n") || null;
    }
    return [...liveuLinesForDay(day), ...additionalTransmissionLinesForDay(day)].join("\n") || null;
  };
  const hasTxForDay = (day: DayBlock) =>
    !["other", "mimir", "card"].includes(effectiveTransmissionModeForDay(day));
  const transmissionTypeForDay = (day: DayBlock) =>
    ["other", "mimir", "card"].includes(effectiveTransmissionModeForDay(day))
      // Keep the existing database enum-compatible value; the specific
      // non-LiveU method is retained in special_payload/transmission details.
      ? "other"
      : effectiveTransmissionModeForDay(day) === "fiber"
        ? "fiber"
        : transmissionForDay(day)
          ? "liveu"
          : "none";

  // Manual contact creation is asynchronous. If an earlier overlapping save
  // left an otherwise empty draft/needs-crew row for this exact day, remove
  // only that blank duplicate once the fully crewed assignment succeeds.
  const removeBlankPendingDuplicate = async (
    savedAssignmentId: string,
    day: DayBlock
  ) => {
    if (targetStatus !== "fulfilled" || editingAssignmentId) return;

    const dayTitle = isMultiTitle ? day.title?.trim() || "Multi-Slug Shoot" : title;
    const dayCity = isMultiCity ? day.city || null : assignmentCity || null;
    const dayState = isMultiCity ? day.state || null : assignmentState || null;
    const dayLocation = isMultiCity
      ? day.locationLabel || day.locationQuery || null
      : selectedLocationLabel || locationQuery || null;

    let query = supabase
      .from("assignments")
      .select("id, assignment_personnel(id)")
      .in("status", ["draft", "needs_crew"])
      .eq("title", dayTitle)
      .eq("coverage_date", day.date || "");

    query = dayCity ? query.eq("city", dayCity) : query.is("city", null);
    query = dayState ? query.eq("state", dayState) : query.is("state", null);
    query = dayLocation
      ? query.eq("location_label", dayLocation)
      : query.is("location_label", null);

    const { data, error } = await query;
    if (error) throw new Error(`Could not reconcile duplicate draft: ${error.message}`);

    const blankIds = (data || [])
      .filter((candidate: any) =>
        candidate.id !== savedAssignmentId &&
        !(candidate.assignment_personnel || []).length
      )
      .map((candidate: any) => candidate.id);

    if (blankIds.length) {
      const { error: deleteError } = await supabase
        .from("assignments")
        .delete()
        .in("id", blankIds);
      if (deleteError) throw new Error(`Could not remove duplicate draft: ${deleteError.message}`);
    }
  };
  const saveDays: DayBlock[] = dayBlocks.length
    ? dayBlocks
    : [{
        id: crypto.randomUUID(),
        date: "",
        title,
        type: "live",
        liveReady: "",
        rollTime: "",
        onSite: "",
        txStart: "",
        txEnd: "",
        locationQuery: "",
        locationLabel: "",
        city: "",
        state: "",
        latitude: null,
        longitude: null,
        newsgatheringLabel: "newsgathering",
        securityRequested: false,
      }];

  if (editingAssignmentId) {
    const editGroupId =
      existingAssignment?.crew_request_group_id ||
      (dayBlocks.length > 1 ? crypto.randomUUID() : null);

    let existingGroupAssignments: Assignment[] = [];

    if (existingAssignment?.crew_request_group_id) {
      const { data, error } = await supabase
        .from("assignments")
        .select("*, assignment_personnel(*, contacts(*))")
        .eq("crew_request_group_id", existingAssignment.crew_request_group_id)
        .order("coverage_date", { ascending: true });
      if (error) {
        setStatus("Could not load the existing multi-day shoot before saving: " + error.message);
        return;
      }
      existingGroupAssignments = (data || []) as Assignment[];
      if (!existingGroupAssignments.length) {
        setStatus("Could not find existing days for this multi-day shoot. Nothing was changed.");
        return;
      }
    } else if (existingAssignment) {
      existingGroupAssignments = [existingAssignment];
    }

    const existingIds = existingGroupAssignments.map((a) => a.id);
    const existingShootWasSent = existingGroupAssignments.some(
      (assignment) =>
        Boolean(assignment.work_order_sent_at) ||
        Boolean(assignment.work_order_snapshot)
    );
    const wasPreviouslyFulfilled = existingGroupAssignments.some(
      (assignment) => assignment.status === "fulfilled"
    );
    const previousShootDates = existingGroupAssignments
      .map(assignmentDateValue)
      .filter(Boolean);
    const savedIds: string[] = [];

    for (const day of saveDays) {
      const matchedExisting =
        existingGroupAssignments.find(
          (a) => a.id === day.id || a.coverage_date === day.date
        ) || null;

      if (matchedExisting) {
        const { error: personnelDeleteError } = await supabase
          .from("assignment_personnel")
          .delete()
          .eq("assignment_id", matchedExisting.id);
        if (personnelDeleteError) {
          setStatus("Could not save crew changes: " + personnelDeleteError.message);
          return;
        }

        const { error } = await supabase
          .from("assignments")
          .update({
            title: isMultiTitle ? day.title?.trim() || "Multi-Slug Shoot" : title,
            start_date: day.date || null,
            end_date: day.date || null,
            coverage_date: day.date || null,
            crew_request_group_id: editGroupId,
            city: isMultiCity ? day.city || null : assignmentCity || null,
            state: isMultiCity ? day.state : assignmentState,
            location_label: isMultiCity
              ? day.locationLabel || day.locationQuery || null
              : selectedLocationLabel || locationQuery || null,
            latitude: isMultiCity ? day.latitude : assignmentLat,
            longitude: isMultiCity ? day.longitude : assignmentLng,
            assignment_type: day.type,
            assignment_day_type: day.type,
            client: assignmentClient,
            newsgathering_label:
              day.type === "newsgathering" ? day.newsgatheringLabel : null,
            live_ready_time_et: day.type === "live" ? day.liveReady : null,
            roll_time_et: day.type === "newsgathering" ? day.rollTime : null,
            tx_window_start_et: hasTxForDay(day) ? day.txStart || null : null,
            tx_window_end_et: hasTxForDay(day) ? day.txEnd || null : null,
            work_order_number:
              isNativeRequestEdit
                ? matchedExisting.work_order_number
                : matchedExisting.coverage_date !== day.date
                ? null
                : workOrderNumber || null,
            oms_number:
              !hasTxForDay(day) || matchedExisting.coverage_date !== day.date
                ? null
                : matchedExisting.oms_number || null,
            transmission_type: transmissionTypeForDay(day),
            transmission_details: transmissionForDay(day),
            special_payload: withAssignmentAttribution({
              ...(matchedExisting.special_payload || {}),
              on_site_time_local: day.type === "live" ? day.onSite || null : null,
              on_site_overridden: day.type === "live" ? Boolean(day.onSiteOverride) : false,
              hard_out_time_et: day.hardOut || null,
              transmission_mode: effectiveTransmissionModeForDay(day),
              additional_transmission_units: additionalTransmissionUnits,
              security_requested: Boolean(day.securityRequested),
            }, assignmentActor, finalStatus === "fulfilled" && !wasPreviouslyFulfilled),
            // A sent shoot remains fulfilled when operational details change;
            // the change exposes Send Update rather than reverting to a new
            // Send Shoot Email state.
            status:
              matchedExisting.work_order_sent_at || matchedExisting.work_order_snapshot
                ? "fulfilled"
                : finalStatus,
            notes: assignmentNotes || null,
            shoot_details: shootDetails || null,
            missing_fields: missing,
            needs_work_order_update:
  matchedExisting.work_order_sent_at &&
  (didWorkOrderRelevantFieldsChange(matchedExisting, {
    date: day.date,
    city: isMultiCity ? day.city || "" : assignmentCity || "",
    state: isMultiCity ? day.state : assignmentState,
    location_label: isMultiCity
      ? day.locationLabel || day.locationQuery || null
      : selectedLocationLabel || locationQuery || null,
    assignment_day_type: day.type,
    live_ready_time_et: day.type === "live" ? day.liveReady : null,
    roll_time_et: day.type === "newsgathering" ? day.rollTime : null,
    tx_window_start_et: day.txStart || null,
    tx_window_end_et: day.txEnd || null,
    work_order_number: workOrderNumber || null,
    transmission_details: transmissionForDay(day),
    shoot_details: shootDetails || null,
    notes: assignmentNotes || null,
    client: assignmentClient,
    newsgathering_label:
      day.type === "newsgathering" ? day.newsgatheringLabel : null,
  }) || securityRequestedForDay(matchedExisting) !== Boolean(day.securityRequested) ||
  (matchedExisting.special_payload?.hard_out_time_et || "") !== (day.hardOut || "") ||
  (matchedExisting.special_payload?.transmission_mode || "liveu") !== effectiveTransmissionModeForDay(day)),
            work_order_email_subject: matchedExisting.work_order_email_subject || null,
          })
          .eq("id", matchedExisting.id);

        if (error) {
          setStatus("Update error: " + error.message);
          return;
        }

      
      await insertPersonnel(matchedExisting.id, previousShootDates, manualContactIds);
      if (matchedExisting.work_order_sent_at) {
        const { data: refreshedPersonnel } = await supabase
          .from("assignment_personnel")
          .select("*, contacts(*)")
          .eq("assignment_id", matchedExisting.id);
        const crewChanged =
          normalizedCrewSignature(matchedExisting).join("||") !==
          normalizedCrewSignature({
            ...matchedExisting,
            assignment_personnel: (refreshedPersonnel || []) as Personnel[],
          }).join("||");
        const onSiteChanged =
          (matchedExisting.special_payload?.on_site_time_local ||
            matchedExisting.special_payload?.on_site_time_et ||
            "") !== (day.type === "live" ? day.onSite || "" : "");
        const txChanged = formatTime(matchedExisting.tx_window_start_et) !== (hasTxForDay(day) ? day.txStart : "") || formatTime(matchedExisting.tx_window_end_et) !== (hasTxForDay(day) ? day.txEnd : "");
        const hardOutChanged = (matchedExisting.special_payload?.hard_out_time_et || "") !== (day.hardOut || "");
        if (crewChanged || onSiteChanged || txChanged || hardOutChanged) {
          await supabase
            .from("assignments")
            .update({ needs_work_order_update: true })
            .eq("id", matchedExisting.id);
        }
      }
      savedIds.push(matchedExisting.id);
    } else {
      const { data: assignment, error } = await supabase
        .from("assignments")
        .insert([
          {
    title: isMultiTitle ? day.title?.trim() || "Multi-Slug Shoot" : title,
            start_date: day.date || null,
            end_date: day.date || null,
            coverage_date: day.date || null,
            crew_request_group_id: editGroupId,
            city: isMultiCity ? day.city || null : assignmentCity || null,
            state: isMultiCity ? day.state : assignmentState,
            location_label: isMultiCity
              ? day.locationLabel || day.locationQuery || null
              : selectedLocationLabel || locationQuery || null,
            latitude: isMultiCity ? day.latitude : assignmentLat,
            longitude: isMultiCity ? day.longitude : assignmentLng,
            assignment_type: day.type,
            assignment_day_type: day.type,
            client: assignmentClient,
            newsgathering_label:
              day.type === "newsgathering" ? day.newsgatheringLabel : null,
            live_ready_time_et: day.type === "live" ? day.liveReady : null,
            roll_time_et: day.type === "newsgathering" ? day.rollTime : null,
    tx_window_start_et: hasTxForDay(day) ? day.txStart || null : null,
    tx_window_end_et: hasTxForDay(day) ? day.txEnd || null : null,
            work_order_number: workOrderNumber || null,
    transmission_type: transmissionTypeForDay(day),
    transmission_details: transmissionForDay(day),
            special_payload: withAssignmentAttribution({
              on_site_time_local: day.type === "live" ? day.onSite || null : null,
              on_site_overridden: day.type === "live" ? Boolean(day.onSiteOverride) : false,
              hard_out_time_et: day.hardOut || null,
              transmission_mode: effectiveTransmissionModeForDay(day),
              additional_transmission_units: additionalTransmissionUnits,
              security_requested: Boolean(day.securityRequested),
            }, assignmentActor, finalStatus === "fulfilled"),
            status: finalStatus,
            notes: assignmentNotes || null,
            shoot_details: shootDetails || null,
            missing_fields: missing,
            // Adding a date to an already-sent group is itself a work-order
            // change, even though this newly-created daily record was never
            // individually sent.
            needs_work_order_update: existingShootWasSent,
            work_order_email_subject: null,
          },
        ])
        .select()
        .single();

      if (error || !assignment) {
        setStatus("Create day error: " + error?.message);
        return;
      }

      await insertPersonnel(assignment.id, previousShootDates, manualContactIds);
      await removeBlankPendingDuplicate(assignment.id, day);
      savedIds.push(assignment.id);
    }
  }

  // A day removed from a sent multi-day shoot is operational history. Keep
  // that one record, mark only it cancelled, and let normal operational views
  // exclude it. Unsent removed days remain safe to delete outright.
  const removedDays = existingGroupAssignments.filter(
    (day) => !savedIds.includes(day.id)
  );
  const cancelledRemovedIds = removedDays
    .filter(
      (day) =>
        Boolean(day.work_order_sent_at) ||
        Boolean(day.work_order_snapshot) ||
        Boolean(day.oms_number)
    )
    .map((day) => day.id);
  const idsToRemove = removedDays
    .filter((day) => !cancelledRemovedIds.includes(day.id))
    .map((day) => day.id);

  if (cancelledRemovedIds.length > 0) {
    const { error } = await supabase
      .from("assignments")
      .update({ status: "canceled", needs_work_order_update: false, oms_number: null })
      .in("id", cancelledRemovedIds);
    if (error) {
      setStatus("Could not cancel the removed shoot day: " + error.message);
      return;
    }
  }

  if (idsToRemove.length > 0) {
    await supabase
      .from("assignment_personnel")
      .delete()
      .in("assignment_id", idsToRemove);

    await supabase.from("assignments").delete().in("id", idsToRemove);
  }

  setStatus(
    finalStatus === "fulfilled" ? "Crew request fulfilled ✅" : "Draft saved ✅"
  );

  resetForm();
  await fetchAssignments();
  await logActivity(
    savedIds[0] ? { id: savedIds[0], title: title || "Assignment" } : existingAssignment || null,
    wasPreviouslyFulfilled ? "edited" : finalStatus === "fulfilled" ? "fulfilled" : "saved draft"
  );
  await fetchActivityLog();
  fetchContacts();
  fetchCollaborations();
  fetchRemFeeds();
  return;
}

const createdAssignmentIds: string[] = [];
for (const day of saveDays) {
  const { data: assignment, error } = await supabase
    .from("assignments")
    .insert([
      {
        title: isMultiTitle ? day.title?.trim() || "Multi-Slug Shoot" : title,
        start_date: day.date || null,
        end_date: day.date || null,
        coverage_date: day.date || null,
        crew_request_group_id: crewRequestGroupId,
        city: isMultiCity ? day.city || null : assignmentCity || null,
        state: isMultiCity ? day.state : assignmentState,
        location_label: isMultiCity
          ? day.locationLabel || day.locationQuery || null
          : selectedLocationLabel || locationQuery || null,
        latitude: isMultiCity ? day.latitude : assignmentLat,
        longitude: isMultiCity ? day.longitude : assignmentLng,
        assignment_type: day.type,
        assignment_day_type: day.type,
        client: assignmentClient,
        newsgathering_label:
          day.type === "newsgathering" ? day.newsgatheringLabel : null,
        live_ready_time_et: day.type === "live" ? day.liveReady : null,
        roll_time_et: day.type === "newsgathering" ? day.rollTime : null,
        work_order_number: workOrderNumber || null,
        tx_window_start_et: hasTxForDay(day) ? day.txStart || null : null,
        tx_window_end_et: hasTxForDay(day) ? day.txEnd || null : null,
        transmission_type: transmissionTypeForDay(day),
        transmission_details: transmissionForDay(day),
        special_payload: withAssignmentAttribution({
          on_site_time_local: day.type === "live" ? day.onSite || null : null,
          on_site_overridden: day.type === "live" ? Boolean(day.onSiteOverride) : false,
          hard_out_time_et: day.hardOut || null,
          transmission_mode: effectiveTransmissionModeForDay(day),
          additional_transmission_units: additionalTransmissionUnits,
          security_requested: Boolean(day.securityRequested),
        }, assignmentActor, finalStatus === "fulfilled"),
        status: finalStatus,
        notes: assignmentNotes || null,
        shoot_details: shootDetails || null,
        missing_fields: missing,
      },
    ])
    .select()
    .single();

  if (error || !assignment) {
    setStatus("Error: " + error?.message);
    return;
  }

  await insertPersonnel(assignment.id, [], manualContactIds);
  await removeBlankPendingDuplicate(assignment.id, day);
  createdAssignmentIds.push(assignment.id);
}

setStatus(
  targetStatus === "fulfilled" ? "Crew request fulfilled ✅" : "Draft saved ✅"
);

resetForm();
await fetchAssignments();
await logActivity(
  createdAssignmentIds[0]
    ? { id: createdAssignmentIds[0], title: title || "Assignment" }
    : null,
  finalStatus === "fulfilled" ? "fulfilled" : "saved draft"
);
await fetchActivityLog();
fetchContacts();
fetchCollaborations();
fetchRemFeeds();
  } catch (error: any) {
    setStatus(`Save error: ${error?.message || "Could not save this assignment."}`);
  } finally {
    assignmentSaveInFlightRef.current = false;
    setAssignmentSaving(false);
  }
};

  const openFinder = (role: "photog" | "audio", rowId: string) => {
    setFinderRole(role);
    setFinderRowId(rowId);
    setFinderNeedsLiveU(false);
    setFinderNeedsDrone(false);
    setFreelancerSearch("");
    setFinderOpen(true);
  };

  const selectFreelancer = (contactId: string) => {
    const contact = contacts.find((c) => c.id === contactId);
    const miles = contact ? freelancerDistance(contact) : null;
    const assignmentUsesLiveU = dayBlocks.some(
      (day) => (day.transmissionMode || "liveu") === "liveu"
    );

    const reason = [
      miles != null ? `${miles} mi away` : "",
      contact && freelancerHasLiveU(contact) ? "LiveU" : "",
      contact && freelancerHasDrone(contact) ? "Drone" : "",
      contact ? getWorkedWith(contact) : "",
    ]
      .filter(Boolean)
      .join(" • ");

    const updater = (rows: CrewRow[]) =>
      rows.some((row) => row.id === finderRowId)
        ? rows.map((row) =>
        row.id === finderRowId
          ? {
              ...row,
              contactId,
              mode: "manual" as const,
              liveuOverride: assignmentUsesLiveU && contact ? freelancerLiveUUnits(contact)[0] || "" : "",
              selectedVia: "freelancer_finder",
              distanceMiles: miles,
              selectedReason: reason,
              estimatedHours: 10,
              includeFreelancerGear: finderRole === "photog",
              useFreelancerLiveU: assignmentUsesLiveU && Boolean(contact && freelancerHasLiveU(contact)),
              useFreelancerDrone: false,
            }
          : row
        )
        : [
            ...rows,
            {
              ...emptyCrewRow(),
              id: finderRowId,
              contactId,
              mode: "manual" as const,
              liveuOverride: assignmentUsesLiveU && contact ? freelancerLiveUUnits(contact)[0] || "" : "",
              selectedVia: "freelancer_finder",
              distanceMiles: miles,
              selectedReason: reason,
              estimatedHours: 10,
              includeFreelancerGear: finderRole === "photog",
              useFreelancerLiveU: assignmentUsesLiveU && Boolean(contact && freelancerHasLiveU(contact)),
              useFreelancerDrone: false,
            },
          ];

    if (finderRole === "photog") {
      setPhotogs(updater);
    } else {
      setAudios(updater);
    }

    setFinderOpen(false);
  };

  const mediaAssignments =
  activeTab === "today"
    ? todayAssignments
    : activeTab === "tomorrow"
    ? tomorrowAssignments
    : activeTab === "planning"
    ? planningAssignments
    : tomorrowAssignments;

const isRealPerson = (p: any) => {
  const name = p?.contacts?.full_name || "";
  return name.trim().toLowerCase() !== "n/a";
};

const realPeopleByRole = (a: Assignment, role: string) =>
  peopleByRole(a, role).filter(isRealPerson);
const displayAssignmentTitle = (a: Assignment) => {
  const client = a.client || "MS NOW";

  if (client !== "MS NOW" && client !== "MS POLITICS") {
    return `${a.title} (${client})`;
  }

  if (a.assignment_day_type === "newsgathering") {
    return `${a.title} (${
      a.newsgathering_label === "hfr" ? "HFR" : "Newsgathering"
    })`;
  }

  return a.title;
};

 const exactAssignmentText = (a: Assignment) => {
  const localTz = localTzByState[a.state || ""] || "ET";
  const liveLocal = localTimeFromET(a.live_ready_time_et, a.state);
  const rollLocal = localTimeFromET(a.roll_time_et, a.state);

  const crewLines = combinedCrewEntries(a).map(({ contact, label }) =>
    plainContactLine(contact, label)
  );

  const transmissionLines = assignmentCardTransmissionLines(a);

  return [
    `${a.state}/${displayAssignmentTitle(a)}`,
    `Location: ${
      a.location_label ||
      [a.city, a.state].filter(Boolean).join(", ") ||
      "Location TBD"
    }`,
    a.assignment_day_type === "live" && a.state !== "INTL"
      ? `On Site: ${onSiteTimeForAssignment(a)} ${localTz}`
      : "",
    a.assignment_day_type === "live"
      ? `Live Ready: ${liveReadyWithHardOut(a)}`
      : `Roll Time: ${formatTime(a.roll_time_et)} ET${
          rollLocal ? ` | ${rollLocal}` : ""
        }`,
    ...crewLines,
    ...transmissionLines,
    displayTxWindow(a)
      ? `TX Window: ${displayTxWindow(a)}`
      : noTxWindowNeeded(a)
        ? "No TX Window Needed"
        : "",
    a.oms_number && !noTxWindowNeeded(a) ? `OMS #${a.oms_number}` : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const copyTomorrowToSlack = async () => {
  // Keep the Canvas payload in lockstep with the daily coverage email.  The
  // former text-card formatter did not know about White House/Capitol Hill
  // exceptions, so it could introduce lines (such as On Site) that were not
  // present in the email.
  const escapeHtml = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const crewHtml = (assignment: Assignment) =>
    combinedCrewEntries(assignment)
      .map(({ contact, label, isFreelance }) =>
        `<div>${label}: ${htmlContact(contact)}${isFreelance ? " <i>(F/L)</i>" : ""}</div>`
      )
      .join("");

  const transmissionHtml = (assignment: Assignment) => {
    if (noTxWindowNeeded(assignment)) return "";
    if (!assignment.transmission_details) return "";
    return assignment.transmission_details
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const match = line.match(/^(Fiber|LiveU|LiveU S\/N):\s*(.*?)(\s+\((Primary|Secondary)\))?$/i);
        return match
          ? `<div>${match[1]}: <b>${match[2]}</b>${match[3] || ""}</div>`
          : `<div>${line}</div>`;
      })
      .join("");
  };

  const whiteHouseBlock = (assignment: Assignment) => `
    <div style="font-family: Arial, sans-serif; font-size: 14px; margin-bottom: 18px;">
      <div><b><u>DC/White House</u></b></div>
      <div>Location: ${assignment.location_label || "White House"}</div>
      <div>Live Ready: 09:00 ET</div>
      ${uniquePersonnelByContact((assignment.assignment_personnel || []).filter((person) => person.role === "reporter" && person.contacts?.full_name?.trim().toLowerCase() !== "n/a")).map((person) => `<div>Talent: ${htmlContact(person.contacts)}${person.shift_start_et && person.shift_end_et ? ` | <i>${formatTime(person.shift_start_et)} ET-${formatTime(person.shift_end_et)} ET${(person.display_label === "Talent" || person.display_label === "Reporter") && person.shift_start_et?.slice(0, 5) === "09:00" && person.shift_end_et?.slice(0, 5) === "17:00" ? "/Lid" : ""}</i>` : ""}</div>`).join("")}
      ${uniquePersonnelByContact((assignment.assignment_personnel || []).filter((person) => person.role === "producer" && person.contacts?.full_name?.trim().toLowerCase() !== "n/a")).map((person) => `<div>Producer: ${htmlContact(person.contacts)}${person.shift_start_et && person.shift_end_et ? ` | <i>${formatTime(person.shift_start_et)} ET-${formatTime(person.shift_end_et)} ET${person.display_label === "Producer" && person.shift_start_et?.slice(0, 5) === "09:00" && person.shift_end_et?.slice(0, 5) === "17:00" ? "/Lid" : ""}</i>` : ""}</div>`).join("")}
      ${(assignment.assignment_personnel || []).filter((person) => person.role === "photog").map((person) => `<div>${person.display_label || "Photog"}: ${htmlContact(person.contacts)}</div>`).join("")}
      ${transmissionHtml(assignment)}
      <div>TX Window: 08:45 ET - 18:00 ET</div>
    </div>`;

  const capitolHillBlock = (assignment: Assignment) => {
    const payload: any = assignment.special_payload || {};
    const reporters = payload.reporters || [];
    const positions: CapitolPositionBlock[] = payload.positions || [];
    const selectedReporterIds = (assignment.assignment_personnel || [])
      .filter((person) => person.role === "reporter" && person.contacts?.full_name?.trim().toLowerCase() !== "n/a")
      .map((person) => person.contact_id);
    const viaBureauIds = reporters.filter((reporter: any) => reporter.via_bureau).map((reporter: any) => reporter.contact_id);
    const allReporterHitsViaBureau = selectedReporterIds.length > 0 && selectedReporterIds.every((id) => viaBureauIds.includes(id));
    return `<div style="font-family: Arial, sans-serif; font-size: 14px; margin-bottom: 18px;">
      <div><b><u>DC/Capitol Hill</u></b>${allReporterHitsViaBureau ? " <i>*All talent hits via DC Bureau</i>" : ""}</div>
      ${(assignment.assignment_personnel || []).filter((person) => person.role === "reporter" && person.contacts?.full_name?.trim().toLowerCase() !== "n/a").map((person) => `<div>Talent: ${htmlContact(person.contacts)}${person.shift_start_et && person.shift_end_et ? ` | <i>${formatTime(person.shift_start_et)} ET-${formatTime(person.shift_end_et)} ET</i>` : ""}${!allReporterHitsViaBureau && viaBureauIds.includes(person.contact_id) ? " <i>*hits via DC Bureau</i>" : ""}</div>`).join("")}
      ${(assignment.assignment_personnel || []).filter((person) => person.role === "producer" && person.contacts?.full_name?.trim().toLowerCase() !== "n/a").map((person) => `<div>Producer: ${htmlContact(person.contacts)}</div>`).join("")}
      ${orderedCapitolPositions(positions).map((position) => {
        const photogAm = getContactById(position.photogAm);
        const photogPm = getContactById(position.photogPm);
        const useFiber = (position.position === "Russell Rotunda" || position.position === "Cannon Rotunda") && !position.useLiveU;
        const fiber = capitolFiberForPosition(position.position);
        const liveU =
          useFiber && position.position === "Russell Rotunda"
            ? "DC-7"
            : photogAm?.default_liveu || photogPm?.default_liveu || "";
        return `<br/><div><b><i>*${position.displayName || position.position}</i></b></div><div>Live Ready: ${formatTime(position.liveReady)} ET</div>${photogAm ? `<div>${photogPm ? "Photog AM" : "Photog"}: ${htmlContact(photogAm)}</div>` : ""}${photogPm && photogPm.id !== photogAm?.id ? `<div>Photog PM: ${htmlContact(photogPm)}</div>` : ""}${useFiber ? `<div>Fiber: <b>${fiber}</b> (Primary)</div><div>LiveU: <b>${liveU || "TBD"}</b> (Secondary)</div>` : `<div>LiveU: <b>${liveU || "TBD"}</b></div>`}<div>TX Window: ${formatTime(capitolTxStartFromLiveReady(position.liveReady))} ET - ${formatTime(capitolTxEndFromPosition(position))} ET</div>`;
      }).join("")}
    </div>`;
  };

  const normalBlock = (assignment: Assignment) => {
    const localTz = localTzByState[assignment.state || ""] || "ET";
    const rollLocal = localTimeFromET(assignment.roll_time_et, assignment.state);
    const location = coverageLocation(assignment) || "Location TBD";
    return `<div style="font-family: Arial, sans-serif; font-size: 14px; margin-bottom: 18px;">
      <div><b><u>${assignment.state ? `${assignment.state}/` : ""}${displayAssignmentTitle(assignment)}</u></b></div>
      <div>Location: ${location}</div>
      ${isStandbyAssignment(assignment) ? "" : assignment.assignment_day_type === "live" ? `${assignment.state === "INTL" ? "" : `<div>On Site: ${onSiteTimeForAssignment(assignment)} ${localTz}</div>`}<div>Live Ready: ${liveReadyWithHardOut(assignment)}</div>` : `<div>Roll Time: ${formatTime(assignment.roll_time_et)} ET${rollLocal ? ` | ${rollLocal}` : ""}</div>`}
      ${crewHtml(assignment)}
      ${transmissionHtml(assignment)}
      ${displayTxWindow(assignment) ? `<div>TX Window: ${displayTxWindow(assignment)}</div>` : noTxWindowNeeded(assignment) ? "<div><b>No TX Window Needed</b></div>" : ""}
      ${assignment.oms_number && !noTxWindowNeeded(assignment) ? `<div><b>OMS #${assignment.oms_number}</b></div>` : ""}
    </div>`;
  };

  const blocks = tomorrowAssignments.map((assignment) =>
    assignment.title.toLowerCase() === "white house"
      ? whiteHouseBlock(assignment)
      : assignment.special_type === "capitol_hill" || assignment.title.toLowerCase() === "capitol hill"
        ? capitolHillBlock(assignment)
        : normalBlock(assignment)
  );
  const coverageHeading = `MS NOW Field CVG | ${formatLongDate(tomorrowStr)}`;
  const headerHtml = `
    <div><strong>MS NOW Field Coverage</strong></div>
    <div><strong>${escapeHtml(coverageHeading)}</strong></div>
    <div>MS NOW Assignment Desk: 646-832-1010</div>
    <div>Slack Home: <a href="https://versantmedia.enterprise.slack.com/docs/T08T89577JA/F09K3FPT45R">#ms-assignmentdesk</a></div>
    <br/>
    <div>NOTE: Crews call into Versant Transmission at 201-735-4300. To feed video into WG-A, please call Ingest at 201-735-3333.</div>
    <br/>
    <div><em>For updates or questions, please reach out to MS NOW Newsgathering Logistics at <a href="mailto:logistics@ms.now">logistics@ms.now</a> or 646-832-1020.</em></div>
    <br/>
  `;
  // Canvas adds its own paragraph spacing to divs. Flatten each coverage
  // block into explicit breaks: one line break within an assignment and one
  // blank line only between assignments.
  const flattenForSlack = (markup: string) =>
    markup
      .replace(/>\s+</g, "><")
      .replace(/<br\s*\/?>/gi, "__SLACK_BREAK__")
      .replace(/<\/div>/gi, "__SLACK_BREAK__")
      .replace(/<div\b[^>]*>/gi, "")
      .replace(/(?:__SLACK_BREAK__)+/g, "<br/>");
  const trimTrailingBreaks = (markup: string) => markup.replace(/(?:<br\/>)+$/i, "");
  const slackHeader = trimTrailingBreaks(flattenForSlack(headerHtml));
  const slackBlocks = blocks.map((block) => trimTrailingBreaks(flattenForSlack(block)));
  const slackHtml = `${slackHeader}<br/><br/>${slackBlocks.join("<br/><br/>")}<br/><br/>## ## ##`;
  const text = slackHtml
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([slackHtml], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);
  } catch {
    await navigator.clipboard.writeText(text);
  }
  window.open("https://versantmedia.enterprise.slack.com/docs/T08T89577JA/F09K3FPT45R", "_blank");
  setStatus("Field coverage copied for Slack Canvas ✅");
};

const renderCrewRows = (
  label: string,
  group: CrewRow[],
  setGroup: (rows: CrewRow[]) => void,
  options: Contact[],
  allowSelf = false,
  roleForManual?: "photog" | "audio" | "reporter" | "producer",
  onAdditionalRoleDrop?: () => void
) => {
  // Default a crew member to the full assignment range unless their coverage
  // has explicitly been narrowed to specific dates.
  const assignmentDates = dayBlocks.map((day) => day.date).filter(Boolean);
  const addSelectedContact = (contactId: string) => {
    if (contactId === "add_new") {
      setGroup([...group, { ...emptyCrewRow(), mode: "manual" }]);
      return;
    }

    const contact = contacts.find((c) => c.id === contactId);

    setGroup([
      ...group,
      {
        ...emptyCrewRow(),
        contactId,
        mode: roleForManual === "audio" ? "manual" : "database",
        liveuOverride:
          roleForManual === "photog" && !usesFiberTransmission
            ? contact?.default_liveu || ""
            : "",
      },
    ]);
  };

  const pickerKey = roleForManual || label.toLowerCase();
  const pickerSearch = crewContactSearches[pickerKey] || "";
  const sortedOptions = [...options].sort((a, b) =>
    a.full_name.localeCompare(b.full_name)
  );
  const matchingOptions = pickerSearch.trim()
    ? sortedOptions
        .filter((contact) =>
          contact.full_name.toLowerCase().includes(pickerSearch.trim().toLowerCase())
        )
        .slice(0, 12)
    : [];
  const selectFromPicker = (contactId: string) => {
    addSelectedContact(contactId);
    setCrewContactSearches((current) => ({ ...current, [pickerKey]: "" }));
  };
  const crewContactPicker = () => (
    <div className="relative min-w-0 flex-1">
      <input
        type="text"
        className="w-full rounded border border-slate-700 bg-slate-800 p-2"
        value={pickerSearch}
        onChange={(e) =>
          setCrewContactSearches((current) => ({
            ...current,
            [pickerKey]: e.target.value,
          }))
        }
        placeholder={label}
      />
      {pickerSearch.trim() && (
        <div className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">
          {matchingOptions.map((contact) => (
            <button
              key={contact.id}
              type="button"
              onClick={() => selectFromPicker(contact.id)}
              className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-800"
            >
              {contact.full_name}
            </button>
          ))}
          {matchingOptions.length === 0 && (
            <div className="px-3 py-2 text-sm text-slate-400">No matching contacts</div>
          )}
        </div>
      )}
    </div>
  );

  const coverageDatesForRow = (row: CrewRow) => {
    const explicit = normalizedCoverageDates(row.coverageDates);
    return explicit.length ? explicit : assignmentDates;
  };

  const usesFiberTransmission = dayBlocks.some(
    (day) => day.transmissionMode === "fiber"
  );
  const needsTransmissionCode = dayBlocks.some(
    (day) => (day.transmissionMode || "liveu") === "liveu" || day.transmissionMode === "fiber"
  );

  const updatePhotogTransmissionValue = (row: CrewRow, value: string) => {
    updateCrewRow(group, setGroup, row.id, "liveuOverride", value);

  };

  const visibleRows = group.filter((row) => row.contactId || row.name || row.mode === "manual");
  const reorderRows = (fromId: string, toId: string) => {
    if (!fromId || fromId === toId) return;
    const fromIndex = group.findIndex((row) => row.id === fromId);
    const toIndex = group.findIndex((row) => row.id === toId);
    if (fromIndex < 0 || toIndex < 0) return;
    const next = [...group];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setGroup(next);
  };

  return (
    <div className="space-y-2">
      {roleForManual === "photog" && (
        <div className="flex gap-2">
          {crewContactPicker()}

          <button
            type="button"
            onClick={() => addSelectedContact("add_new")}
            className="whitespace-nowrap rounded bg-slate-700 px-2 py-1 text-sm"
          >
            + New
          </button>

          <button
            type="button"
            onClick={() => {
              const row = emptyCrewRow();
              setGroup([...group, row]);
              openFinder("photog", row.id);
            }}
            className="whitespace-nowrap rounded bg-emerald-700 px-2 py-1 text-sm"
          >
            Find Freelancer
          </button>
        </div>
      )}

      {roleForManual !== "photog" && roleForManual !== "audio" && (
        <div className="flex gap-2">
          {crewContactPicker()}
          <button
            type="button"
            onClick={() => addSelectedContact("add_new")}
            className="whitespace-nowrap rounded bg-slate-700 px-2 py-1 text-sm"
          >
            + New
          </button>
        </div>
      )}

      {visibleRows.map((row) => {
        const selected = contacts.find((c) => c.id === row.contactId);
        const freelancerSummary = row.mode === "manual" && selected?.staff_or_freelance === "freelance"
          ? [
              selected.base_city ? `${selected.base_city}${selected.base_state ? `, ${selected.base_state}` : ""}` : "",
              freelancerDistance(selected) != null ? `${freelancerDistance(selected)} mi away` : "",
            ].filter(Boolean).join(" • ")
          : "";
        const allCoverageDates = dayBlocks.map((day) => day.date).filter(Boolean);
        const savedCoverageDates = normalizedCoverageDates(row.coverageDates);
        const selectedCoverageDates = savedCoverageDates.length ? savedCoverageDates : allCoverageDates;
        const isFullCoverage = allCoverageDates.length === selectedCoverageDates.length && allCoverageDates.every((date) => selectedCoverageDates.includes(date));
        const coverageLabel = isFullCoverage
          ? "Full Shoot Coverage"
          : `${coverageDatePrefix(selectedCoverageDates, dayBlocks.map((day) => ({ coverage_date: day.date } as Assignment))).trim()} Coverage`;

        return (
          <div
            key={row.id}
            draggable
            onDragStart={(event) => event.dataTransfer.setData("text/plain", row.id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const additionalRoleId = event.dataTransfer.getData("application/x-msnow-role");
              if (additionalRoleId && onAdditionalRoleDrop) {
                onAdditionalRoleDrop();
                return;
              }
              reorderRows(event.dataTransfer.getData("text/plain"), row.id);
            }}
            className="space-y-2 rounded border border-slate-700 p-3"
          >
            {row.contactId && (
              <div className="flex items-center justify-between gap-2 rounded bg-slate-800 p-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="cursor-grab text-slate-500">⋮⋮</span>
                  <span className="truncate">
                  {roleForManual === "audio" ? `${label}: ` : ""}
                  {selected?.full_name || "Selected"}
                  {freelancerSummary ? <span className="text-xs text-slate-400"> — {freelancerSummary}</span> : ""}
                  {selected?.default_liveu && !usesFiberTransmission && needsTransmissionCode
                    ? ` (LiveU: ${selected.default_liveu})`
                    : ""}
                  </span>
                </span>

                <div className="flex shrink-0 items-center gap-3">
                  {dayBlocks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setCrewCoverageEditingRowIds((ids) => ids.includes(row.id) ? ids.filter((id) => id !== row.id) : [...ids, row.id])}
                      className="rounded bg-slate-700 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-600"
                    >
                      {coverageLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setGroup(group.filter((existing) => existing.id !== row.id))
                    }
                    className="text-red-300"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}

            {row.contactId && dayBlocks.length > 1 && crewCoverageEditingRowIds.includes(row.id) && (
              <div className="rounded border border-slate-700 bg-slate-900 p-2 text-xs">
                <div className="mb-1 text-slate-400">Select the dates this person covers</div>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {dayBlocks.map((day) => (
                    <label key={day.id} className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={selectedCoverageDates.includes(day.date)}
                        onChange={(e) => updateCrewRow(
                          group,
                          setGroup,
                          row.id,
                          "coverageDates",
                          e.target.checked
                            ? [...new Set([...selectedCoverageDates, day.date])]
                            : selectedCoverageDates.filter((date) => date !== day.date)
                        )}
                      />
                      {assignmentDayLabel(day.date)}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {roleForManual === "photog" && selected?.has_drone && (
              <label className="flex items-center gap-2 text-sm text-slate-200"><input type="checkbox" checked={Boolean(row.isDroneOperator)} onChange={(e) => updateCrewRow(group, setGroup, row.id, "isDroneOperator", e.target.checked)} /> Assign as Drone Op</label>
            )}

            {row.mode === "manual" && selected?.staff_or_freelance === "freelance" && roleForManual && (
              roleForManual === "photog" || (needsTransmissionCode && !usesFiberTransmission && Boolean(selected.has_liveu || selected.default_liveu))
            ) && (
              <div className="flex flex-wrap gap-3 rounded-lg border border-amber-800/50 bg-slate-900 p-3 text-sm">
                {roleForManual === "photog" && (
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={row.includeFreelancerGear !== false}
                      onChange={(e) => updateFreelancerEstimate(group, setGroup, row.id, { includeFreelancerGear: e.target.checked })}
                    />
                    Use F/L Gear
                  </label>
                )}
                {needsTransmissionCode && !usesFiberTransmission && (selected.has_liveu || selected.default_liveu) && (
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={row.useFreelancerLiveU !== false}
                      onChange={(e) => updateFreelancerEstimate(group, setGroup, row.id, { useFreelancerLiveU: e.target.checked })}
                    />
                    Use F/L LiveU
                  </label>
                )}
                {roleForManual === "photog" && selected.has_drone && (
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(row.useFreelancerDrone)}
                      onChange={(e) => updateFreelancerEstimate(group, setGroup, row.id, { useFreelancerDrone: e.target.checked })}
                    />
                    Use F/L Drone
                  </label>
                )}
              </div>
            )}

            {needsTransmissionCode && roleForManual === "photog" &&
              selected?.staff_or_freelance === "freelance" &&
              !selected?.default_liveu && (
                <div className="space-y-2 rounded bg-slate-800 p-2 text-sm text-blue-300">
                  <div>{usesFiberTransmission ? "Enter the Fiber code:" : "LiveU S/N optional if another photog already has LiveU:"}</div>

                  <div className="flex gap-2">
                    <input
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 p-2 text-white"
                      placeholder={usesFiberTransmission ? "Enter Fiber code" : "Enter LiveU S/N"}
                      value={row.liveuOverride}
                      onChange={(e) => updatePhotogTransmissionValue(row, e.target.value)}
                    />
                  </div>
                </div>
              )}

            {needsTransmissionCode && roleForManual &&
              (selected?.default_liveu || row.liveuOverride) &&
              !(
                roleForManual === "photog" &&
                selected?.staff_or_freelance === "freelance" &&
                !selected?.default_liveu
              ) && (
                <div className="space-y-2 rounded bg-slate-800 p-2 text-sm text-blue-300">
                  <div className="flex gap-2">
                    <input
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 p-2 text-white"
                      placeholder={usesFiberTransmission ? "Enter Fiber code" : "Override LiveU for this assignment"}
                      value={row.liveuOverride}
                      onChange={(e) => updatePhotogTransmissionValue(row, e.target.value)}
                    />
                  </div>
                </div>
              )}

            {row.mode === "manual" && !selected && (
              <div className="grid grid-cols-1 gap-2">
                <div className="text-xs text-slate-400">Add {label}:</div>

                <input
                  className="rounded border border-slate-700 bg-slate-800 p-2"
                  placeholder={`${label} name`}
                  value={row.name}
                  onChange={(e) =>
                    updateManualCrewField(
                      group,
                      setGroup,
                      row.id,
                      "name",
                      e.target.value
                    )
                  }
                />

                <input
                  className="rounded border border-slate-700 bg-slate-800 p-2"
                  placeholder="Phone"
                  value={row.phone}
                  onChange={(e) =>
                    updateManualCrewField(
                      group,
                      setGroup,
                      row.id,
                      "phone",
                      e.target.value
                    )
                  }
                />

                <input
                  className="rounded border border-slate-700 bg-slate-800 p-2"
                  placeholder="Email"
                  value={row.email}
                  onChange={(e) =>
                    updateManualCrewField(
                      group,
                      setGroup,
                      row.id,
                      "email",
                      e.target.value
                    )
                  }
                />

                {needsTransmissionCode && (roleForManual === "photog" || roleForManual === "audio") && (
                  <input
                    className="rounded border border-slate-700 bg-slate-800 p-2"
                    placeholder="LiveU S/N optional"
                    value={row.liveuSn}
                    onChange={(e) =>
                      updateManualCrewField(
                        group,
                        setGroup,
                        row.id,
                        "liveuSn",
                        e.target.value
                      )
                    }
                  />
                )}

                <button
                  type="button"
                  onClick={() =>
                    setGroup(group.filter((existing) => existing.id !== row.id))
                  }
                  className="text-left text-sm text-red-300"
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const reorderCustomCrew = (fromId: string, toId: string) => {
  if (!fromId || fromId === toId) return;
  setCustomCrew((crew) => {
    const fromIndex = crew.findIndex((row) => row.id === fromId);
    const toIndex = crew.findIndex((row) => row.id === toId);
    if (fromIndex < 0 || toIndex < 0) return crew;
    const next = [...crew];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
  });
};

const removeAdditionalCrew = async (row: CustomCrewRow) => {
  // Remove from the editor immediately. For an already-saved shoot, remove
  // the actual assignment_personnel rows as well so a deleted role cannot
  // reappear on a card, email, or reload before the rest of the form is saved.
  setCustomCrew((crew) => crew.filter((item) => item.id !== row.id));

  if (!editingAssignmentId || !row.contactId) return;
  const editing = assignments.find((assignment) => assignment.id === editingAssignmentId);
  const assignmentIds = editing?.crew_request_group_id
    ? assignments
        .filter((assignment) => assignment.crew_request_group_id === editing.crew_request_group_id)
        .map((assignment) => assignment.id)
    : [editingAssignmentId];
  if (!assignmentIds.length) return;

  const { error } = await supabase
    .from("assignment_personnel")
    .delete()
    .in("assignment_id", assignmentIds)
    .eq("contact_id", row.contactId)
    .in("role", ["other", "custom"])
    .eq("display_label", row.roleLabel.trim());

  if (error) {
    setStatus("Could not remove additional crew: " + error.message);
    return;
  }

  const sentIds = assignments
    .filter((assignment) => assignmentIds.includes(assignment.id) && hasShootEmailBeenSent(assignment))
    .map((assignment) => assignment.id);
  if (sentIds.length) {
    await supabase
      .from("assignments")
      .update({ needs_work_order_update: true })
      .in("id", sentIds);
  }

  // Keep the card behind the editor in sync without waiting for a reload.
  setAssignments((current) => current.map((assignment) => {
    if (!assignmentIds.includes(assignment.id)) return assignment;
    return {
      ...assignment,
      needs_work_order_update: sentIds.includes(assignment.id) || assignment.needs_work_order_update,
      assignment_personnel: (assignment.assignment_personnel || []).filter((person) => !(
        person.contact_id === row.contactId &&
        (person.role === "other" || person.role === "custom") &&
        (person.display_label || "").trim() === row.roleLabel.trim()
      )),
    };
  }));
};

const renderAdditionalRoleRows = () => customCrew.filter((row) => row.isAdded).map((row) => {
  const selected = contacts.find((contact) => contact.id === row.contactId);
  return <div
    key={row.id}
    draggable
    onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("application/x-msnow-role", row.id); }}
    onDragOver={(event) => event.preventDefault()}
    onDrop={(event) => { event.preventDefault(); reorderCustomCrew(event.dataTransfer.getData("application/x-msnow-role"), row.id); }}
    className="flex items-center gap-3 rounded border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
  >
    <span className="cursor-grab select-none text-slate-500">⋮⋮</span>
    <span className="min-w-0 flex-1 truncate">{row.roleLabel}: {selected?.full_name || row.name}</span>
    <button type="button" onClick={() => removeAdditionalCrew(row)} className="text-sm text-red-300">Delete</button>
  </div>;
});


 const whiteHouseLine = (p: Personnel) => {
  const c = p.contacts;
  const isSingleStandardShift =
    (p.display_label === "Talent" || p.display_label === "Producer") &&
    p.shift_start_et?.slice(0, 5) === "09:00" &&
    p.shift_end_et?.slice(0, 5) === "17:00";

  const shift =
    p.shift_start_et && p.shift_end_et ? (
      <>
        {" | "}
        <em>
          {formatTime(p.shift_start_et)} ET-{formatTime(p.shift_end_et)} ET
          {isSingleStandardShift ? "/Lid" : ""}
        </em>
      </>
    ) : null;

  return (
    <div key={p.id}>
      {p.role === "reporter" ? (p.display_label?.replace(/^Reporter/, "Talent") || "Talent") : p.display_label || p.role}: {c.full_name}
      {c.phone ? ` | ${c.phone}` : ""}
      {c.email ? (
        <>
          {" | "}
          <a href={`mailto:${c.email}`} className="text-blue-300 underline">
            {c.email}
          </a>
        </>
      ) : null}
      {shift}
    </div>
  );
};

const whiteHouseBlock = (a: Assignment, readOnly = false) => {
  const fiberValue = a.transmission_details?.replace("Fiber:", "").trim();
  const liveUValue = a.transmission_details?.replace("LiveU:", "").trim();

  return (
    <div className="space-y-1 text-sm text-slate-100">
      <div className="font-bold underline">DC/White House</div>
      <div>Location: {smartLocation(a.location_label, a.city, a.state)}</div>
      <div>Live Ready: 09:00 ET</div>

      {(a.assignment_personnel || [])
        .filter((p) => p.role === "reporter")
        .map(whiteHouseLine)}

      {(a.assignment_personnel || [])
        .filter((p) => p.role === "producer")
        .map(whiteHouseLine)}

      {(a.assignment_personnel || [])
        .filter((p) => p.role === "photog")
        .map(whiteHouseLine)}

{a.transmission_details && (
  <div>
    {a.transmission_details
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line, index) => {
        const match = line.match(
          /^(Fiber|LiveU|LiveU S\/N):\s*(.*?)(\s+\((Primary|Secondary)\))?$/i
        );

        if (!match) return <div key={index}>{line}</div>;

        return (
          <div key={index}>
            {match[1]}: <strong>{match[2]}</strong>
            {match[3] || ""}
          </div>
        );
      })}
  </div>
)}

      {!readOnly && <div>TX Window: 08:45 ET - 18:00 ET</div>}

      {canViewAssignmentAttribution && lastEditedBy(a) && (
        <div className="pt-1 text-xs text-cyan-300">Last edited by {lastEditedBy(a)}</div>
      )}

    </div>
  );
};

const capitolLine = (
  p: Personnel,
  allReporterHitsViaBureau: boolean,
  viaBureauIds: string[]
) => {
  const c = p.contacts;

  const shift =
    p.shift_start_et && p.shift_end_et ? (
      <>
        {" | "}
        <em>
          {formatTime(p.shift_start_et)} ET-{formatTime(p.shift_end_et)} ET
        </em>
      </>
    ) : null;

  const isViaBureau = viaBureauIds.includes(p.contact_id);

  return (
    <div key={p.id}>
      {p.role === "reporter" ? (p.display_label?.replace(/^Reporter/, "Talent") || "Talent") : p.display_label || p.role}: {c.full_name}
      {c.phone ? ` | ${c.phone}` : ""}
      {c.email ? (
        <>
          {" | "}
          <a href={`mailto:${c.email}`} className="text-blue-300 underline">
            {c.email}
          </a>
        </>
      ) : null}
      {shift}
      {!allReporterHitsViaBureau && isViaBureau && (
        <em> *hits via DC Bureau</em>
      )}
    </div>
  );
};

const capitolPositionBlock = (
  position: CapitolPositionBlock,
  a: Assignment,
  readOnly = false
) => {
  const photogAm = getContactById(position.photogAm);
  const photogPm = getContactById(position.photogPm);

  const useFiber =
    (position.position === "Russell Rotunda" ||
      position.position === "Cannon Rotunda") &&
    !position.useLiveU;

  const fiber = capitolFiberForPosition(position.position);

  // Russell's fiber position has a dedicated secondary LiveU; other positions
  // use the assigned Capitol Hill photog's LiveU as their fallback.
  const liveU =
    useFiber && position.position === "Russell Rotunda"
      ? "DC-7"
      : photogAm?.default_liveu ||
        photogPm?.default_liveu ||
        "";

  return (
    <div key={position.id} className="mt-4 space-y-1">
      <div>
        <em><b><i>*{position.displayName || position.position}</i></b></em>
      </div>

      <div>
        Live Ready: {formatTime(position.liveReady)} ET
      </div>

      {photogAm && (
        <ContactLine
          p={photogAm}
          label={photogPm ? "Photog AM" : "Photog"}
        />
      )}

      {photogPm && photogPm.id !== photogAm?.id && (
        <ContactLine p={photogPm} label="Photog PM" />
      )}

{useFiber ? (
  <>
    <div>
      Fiber: <strong>{fiber}</strong> (Primary)
    </div>
    <div>
      LiveU: <strong>{liveU || "TBD"}</strong> (Secondary)
    </div>
  </>
) : (
  <div>
    LiveU: <strong>{liveU || "TBD"}</strong>
  </div>
)}

      {!readOnly && <div>
        TX Window: {formatTime(position.txStart)} ET - {formatTime(position.txEnd)} ET
      </div>}
      {!readOnly && (
        <button
          type="button"
          onClick={() => {
            setCapitolRemPickerAssignmentId(a.id);
            setCapitolRemPickerPositionId(position.id);
            setSelectedRemId(position.rem_id || "");
            setRemPickerAssignment(null);
          }}
          className={`rounded px-3 py-1 text-xs ${
            position.rem_id
              ? "bg-slate-700 text-slate-200 hover:bg-slate-600"
              : "bg-cyan-700 hover:bg-cyan-600"
          }`}
        >
          {position.rem_id ? `REM ${position.rem_id.replace("ECREM", "")}` : "Add REM"}
        </button>
      )}
    </div>
  );
};

const capitolHillBlock = (a: Assignment, readOnly = false) => {
  const payload: any = a.special_payload || {};
  const positions: CapitolPositionBlock[] = payload.positions || [];
  const reporters = payload.reporters || [];
  const selectedReporterIds = (a.assignment_personnel || [])
  .filter((p) => p.role === "reporter")
  .map((p) => p.contact_id);

const viaBureauIds = reporters
  .filter((r: any) => r.via_bureau)
  .map((r: any) => r.contact_id);

const allReporterHitsViaBureau =
  selectedReporterIds.length > 0 &&
  selectedReporterIds.every((id) => viaBureauIds.includes(id));


  return (
    <div className="space-y-1 text-sm text-slate-100">
      <div>
  <span className="font-bold underline">DC/Capitol Hill</span>
  {allReporterHitsViaBureau && (
    <em className="ml-2 font-normal no-underline">
      *All talent hits via DC Bureau
    </em>
  )}
</div>

      {(a.assignment_personnel || [])
  .filter((p) => p.role === "reporter")
  .map((p) => capitolLine(p, allReporterHitsViaBureau, viaBureauIds))}
  

      {(a.assignment_personnel || [])
        .filter((p) => p.role === "producer")
        .map((p) => capitolLine(p, allReporterHitsViaBureau, viaBureauIds))}

      {orderedCapitolPositions(positions).map((position) => capitolPositionBlock(position, a, readOnly))}

      {canViewAssignmentAttribution && lastEditedBy(a) && (
        <div className="pt-1 text-xs text-cyan-300">Last edited by {lastEditedBy(a)}</div>
      )}

    </div>
  );
};

  const customRemoteBlock = (a: Assignment, showDate = true) => {
    const group = assignmentGroupMembers(a, assignments);
    const first = group[0] || a;
    const last = group[group.length - 1] || a;
    const firstDate = first.coverage_date || first.start_date;
    const lastDate = last.coverage_date || last.end_date || firstDate;
    const dateText = firstDate && lastDate && firstDate !== lastDate
      ? `${formatLongDate(firstDate)} - ${formatLongDate(lastDate)}`
      : formatLongDate(firstDate);
    return (
      <div className="space-y-1 text-sm text-slate-100">
        <div className="font-bold underline">
          {a.state ? `${a.state}/` : ""}{a.title}
        </div>
        <div>Location: {a.location_label || [a.city, a.state].filter(Boolean).join(", ") || "Location TBD"}</div>
        {showDate && dateText && <div>Date: {dateText}</div>}
        {a.special_payload?.custom_html && (
          <div
            className="custom-remote-rich mt-2 rounded border border-slate-700 bg-slate-950/40 p-2 leading-relaxed [&_a]:text-cyan-300 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
            dangerouslySetInnerHTML={{ __html: sanitizeCustomRemoteHtml(a.special_payload.custom_html) }}
          />
        )}
      </div>
    );
  };

  const exactAssignmentBlock = (a: Assignment, showDate = true, readOnly = false) => {
    if (a.special_type === "custom_remote") return customRemoteBlock(a, showDate);
    if (a.special_type === "capitol_hill" || a.title.toLowerCase() === "capitol hill") {
  return capitolHillBlock(a, readOnly);
}
    if (a.title.toLowerCase() === "white house") {
  return whiteHouseBlock(a, readOnly);
}
    const localTz = localTzByState[a.state || ""] || "ET";
    const liveLocal = localTimeFromET(a.live_ready_time_et, a.state);
    const rollLocal = localTimeFromET(a.roll_time_et, a.state);

    const onSiteLocal =
      a.assignment_day_type === "live"
        ? `${subtractMinutes(
            localTimeOnlyFromET(a.live_ready_time_et, a.state),
            90
          )} ${localTz}`
        : "";
    const dateGroup = assignmentGroupMembers(a, assignments);
    const dateLabel = (() => {
      const first = dateGroup[0]?.coverage_date || dateGroup[0]?.start_date;
      const last =
        dateGroup[dateGroup.length - 1]?.coverage_date ||
        dateGroup[dateGroup.length - 1]?.start_date;
      if (!first) return "No date";
      return !last || first === last
        ? formatLongDate(first)
        : `${formatLongDate(first)} – ${formatLongDate(last)}`;
    })();

    return (
      <div className="space-y-1 text-sm text-slate-100">
        <div className="font-bold underline">
          {a.state ? `${a.state}/` : ""}
          {displayAssignmentTitle(a)}
        </div>

<div className="text-sm text-slate-100 mt-1">
  Location: {coverageLocation(a)}
</div>

        {showDate && <div>Date: {dateLabel}</div>}

{a.assignment_day_type === "live" &&
  !usesInzamam(a) &&
  a.state !== "INTL" &&
  !isStandbyAssignment(a) && (
    <div className="text-sm text-slate-100">
      On Site: {onSiteTimeForAssignment(a)} {localTzByState[a.state || ""] || "ET"}
    </div>
)}

        {!isStandbyAssignment(a) &&
          (a.assignment_day_type === "live" ? (
            <>
              <div>Live Ready: {liveReadyWithHardOut(a)}</div>
            </>
          ) : (
            <div>
              Roll Time: {formatTime(a.roll_time_et)} ET
            </div>
          ))}

        {Array.isArray(a.special_payload?.crew_check_ins) && a.special_payload.crew_check_ins.length > 0 && (
          <div className="rounded bg-emerald-950/60 px-2 py-1 text-xs font-semibold text-emerald-200">
            On scene: {a.special_payload.crew_check_ins.map((entry: any) => entry.name).filter(Boolean).join(" · ")}
          </div>
        )}

{(() => {

const roleMap: Record<string, Set<string>> = {};

(a.assignment_personnel || []).forEach((p) => {
  if (!personCoversAssignmentCard(p, a)) return;
  const name = p.contacts?.full_name || "";
  if (!name || name.trim().toLowerCase() === "n/a") return;

  if (!roleMap[name]) roleMap[name] = new Set();

  if (p.role === "reporter") roleMap[name].add("Talent");
  if (p.role === "producer") roleMap[name].add("Producer");
  if (p.role === "reporter_producer") {
    roleMap[name].add("Talent");
    roleMap[name].add("Producer");
  }

  if (p.role === "photog") {
    roleMap[name].add(p.display_label || "Photog");
  }

  if (p.role === "audio") roleMap[name].add("Audio");
  if (p.role === "other" || p.role === "custom") roleMap[name].add(p.display_label || "Crew");
  if (p.role === "security") roleMap[name].add("Security");
});

return Object.entries(roleMap).map(([name, roles]) => {
  const contact = (a.assignment_personnel || []).find(
    (p) => p.contacts.full_name === name
  )?.contacts;

  const roleOrder = [
    "Talent",
    "Producer",
    "Photog",
    "Photog/Drone Op",
    "Drone Op",
    "Audio",
  ];

  const roleLabel = roleOrder
    .filter((role) => roles.has(role))
    .join("/");

  return <ContactLine key={name} p={contact!} label={roleLabel} />;
});
})()}

{assignmentCardTransmissionLines(a).length > 0 && (
  <div>
    {assignmentCardTransmissionLines(a).map((line, index) => {
      const match = line.match(
        /^(Fiber|LiveU(?: S\/N)?):\s*(.*?)(\s+\((?:Primary|Secondary)\))?$/i
      );

      if (!match) {
        return <div key={index}>{line}</div>;
      }

      return (
        <div key={index}>
          {match[1]}: <strong>{match[2]}</strong>{match[3] || ""}
        </div>
      );
    })}
  </div>
)}

{!readOnly && displayTxWindow(a) && (
  <div>TX Window: {displayTxWindow(a)}</div>
)}

{noTxWindowNeeded(a) && (
  <div><strong>No TX Window Needed</strong></div>
)}

{!readOnly && a.oms_number && !noTxWindowNeeded(a) && (
  <div>
    <strong>OMS #{a.oms_number}</strong>
  </div>
)}

{canViewAssignmentAttribution && usesLastEditOnlyAttribution(a) && lastEditedBy(a) && (
  <div className="pt-1 text-xs text-cyan-300">Last edited by {lastEditedBy(a)}</div>
)}

      </div>
    );
  };

  const downloadReportSpreadsheet = () => {
    const start = reportStartDate || "0000-01-01";
    const end = reportEndDate || "9999-12-31";
    const reportAssignments = assignments.filter((assignment) => {
      const date = assignment.coverage_date || assignment.start_date || "";
      return date >= start && date <= end && assignment.status === "fulfilled";
    });
    const rows: Array<[string, string, string, string, string, number, number, number, number, number]> = [];
    const seen = new Set<string>();

    reportAssignments.forEach((assignment) => {
      const assignmentDate = assignment.coverage_date || assignment.start_date || "";
      (assignment.assignment_personnel || []).forEach((person) => {
        const contact = person.contacts;
        if (!contact || contact.staff_or_freelance !== "freelance" || (person.role !== "photog" && person.role !== "audio")) return;
        const coverageDates = normalizedCoverageDates(person.coverage_dates);
        if (coverageDates.length && assignmentDate && !coverageDates.includes(assignmentDate)) return;

        const key = `${assignment.id}|${person.contact_id || contact.id || contact.email || contact.full_name}|${person.role}`;
        if (seen.has(key)) return;
        seen.add(key);

        const labor = person.role === "photog" ? FREELANCE_RATES.photogLaborDay : FREELANCE_RATES.audioLaborDay;
        const camera = person.role === "photog" && (person.freelancer_gear_used === true || person.freelancer_gear_used == null)
          ? FREELANCE_RATES.cameraPackageDay
          : 0;
        const transmission = (assignment.transmission_details || "").toLowerCase();
        const legacyLiveUUsed = person.role === "photog" && contact.has_liveu && contact.default_liveu && transmission.includes(contact.default_liveu.toLowerCase());
        const liveu = person.freelancer_liveu_used === true || (person.freelancer_liveu_used == null && legacyLiveUUsed)
          ? FREELANCE_RATES.liveUDay
          : 0;
        const drone = person.freelancer_drone_used === true ? FREELANCE_RATES.droneDay : 0;
        rows.push([
          assignmentDate,
          contact.full_name || "",
          person.role === "photog" ? "Photog" : "Audio",
          assignment.title || "Untitled",
          assignment.location_label || [assignment.city, assignment.state].filter(Boolean).join(", ") || "",
          labor,
          camera,
          liveu,
          drone,
          labor + camera + liveu + drone,
        ]);
      });
    });

    const csvCell = (value: string | number) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const range = `${reportStartDate || "All dates"} – ${reportEndDate || "Present"}`;
    const total = rows.reduce((sum, row) => sum + row[9], 0);
    const csv = [
      ["MS NOW Newsgathering Logistics Report", range],
      [],
      ["Freelance Financial Detail"],
      ["Date", "Freelancer", "Role", "Assignment", "Location", "Labor", "Camera Package", "LiveU", "Drone", "Estimated Total"],
      ...rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])),
      [],
      ["Estimated Freelance Total", "", "", "", "", "", "", "", "", total],
    ].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const fileRange = `${reportStartDate || "All dates"} – ${reportEndDate || "Present"}`;
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `MS NOW Newsgathering Logistics Report - ${fileRange}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  };

if (!session) {
  return (
    <main className="flex h-screen items-center justify-center bg-slate-950 p-6 text-white">
      <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-6">
        <h1 className="mb-4 text-xl font-bold">MS NOW Newsgathering Mission Control</h1>

        <input
          className="mb-3 w-full rounded border border-slate-700 bg-slate-800 p-2"
          placeholder="Email"
          value={loginEmail}
          onChange={(e) => setLoginEmail(e.target.value)}
        />

        <input
          type="password"
          className="mb-3 w-full rounded border border-slate-700 bg-slate-800 p-2"
          placeholder="Password"
          value={loginPassword}
          onChange={(e) => setLoginPassword(e.target.value)}
        />

        {loginError && (
          <div className="mb-3 rounded bg-red-950 p-2 text-sm text-red-200">
            {loginError}
          </div>
        )}

        <button
          className="w-full rounded bg-emerald-700 p-2 font-semibold hover:bg-emerald-600"
          onClick={async () => {
            setLoginError("");
            setPasswordResetSent(false);

            const { error } = await supabase.auth.signInWithPassword({
              email: loginEmail,
              password: loginPassword,
            });

            if (error) {
              setLoginError(error.message);
            }
          }}
        >
          Log In
        </button>

        <button
          type="button"
          onClick={sendPasswordReset}
          disabled={passwordResetSending}
          className="mt-3 w-full text-center text-sm text-cyan-400 underline hover:text-cyan-300 disabled:opacity-50"
        >
          {passwordResetSending ? "Sending reset email..." : "Forgot / Reset Password?"}
        </button>

        {passwordResetSent && (
          <div className="mt-3 rounded bg-emerald-950 p-2 text-sm text-emerald-200">
            Password reset email sent. Check your inbox.
          </div>
        )}
      </div>
    </main>
  );
}

if (!userType) {
  return (
    <main className="flex h-screen items-center justify-center bg-slate-950 p-6 text-white">
      <div className="text-sm text-slate-400">Loading Mission Control...</div>
    </main>
  );
}

// Embedded by the Producer/Reporter portal so the canonical crew-request
// form opens over that portal rather than exposing the Logistics workspace.
if (isEmbeddedCrewRequest) {
  return <main className="min-h-screen bg-slate-950 text-white">{nativeRequestModal}</main>;
}

if ((userType === "desk" || showDeskView) && !crewRequestPanelOpen) {
  const deskAssignments =
    activeTab === "today"
      ? todayAssignments
      : activeTab === "tomorrow"
      ? tomorrowAssignments
      : planningAssignments;

  const deskRemItems =
    activeTab === "today" || activeTab === "tomorrow"
      ? deskAssignments.flatMap((assignment) => {
          const isCapitolHill =
            assignment.special_type === "capitol_hill" ||
            assignment.title.toLowerCase() === "capitol hill";

          if (isCapitolHill) {
            const positions: CapitolPositionBlock[] =
              assignment.special_payload?.positions || [];

            return orderedCapitolPositions(positions)
              .filter((position) => position.rem_url)
              .map((position) => ({
                key: `${assignment.id}-${position.id}`,
                label: `DC/Capitol Hill - ${position.displayName || position.position}`,
                remId: position.rem_id || "",
                url: position.rem_url || "",
              }));
          }

          return assignmentRemSelections(assignment).map((feed, index, allFeeds) => ({
            key: `${assignment.id}-${feed.rem_id}`,
            label: `${assignment.state ? `${assignment.state}/` : ""}${assignment.title}${allFeeds.length > 1 ? ` — LiveU ${index + 1}` : ""}`,
            remId: feed.rem_id,
            url: feed.rem_url,
          }));
        })
      : [];

  return (
    <main className="min-h-screen bg-slate-950 p-3 text-white md:flex md:h-screen md:flex-col md:overflow-hidden md:p-4">
      {nativeRequestModal}
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 md:px-4">
        <div className="flex items-center gap-3">
          <img
            src="/msnow-logo.png"
            alt="MS NOW"
            className="h-10 w-10 object-contain"
          />
          <div>
            <div className="text-sm font-bold sm:text-lg">Newsgathering Logistics Mission Control</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {showDeskView && (
            <button
              type="button"
              onClick={() => setShowDeskView(false)}
              className="rounded bg-cyan-700 px-3 py-1 text-xs font-semibold hover:bg-cyan-600"
            >
              Logistics View
            </button>
          )}
          <a
            href="/operations"
            className="rounded bg-violet-700 px-3 py-1 text-xs font-semibold hover:bg-violet-600"
          >
            Field Ops
          </a>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="rounded bg-slate-700 px-3 py-1 text-xs hover:bg-slate-600"
          >
            Log Out
          </button>
        </div>
      </div>

      <div className="md:hidden">
        <div className="mb-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-700 bg-slate-900 p-2">
          {[
            ["today", "Today"],
            ["tomorrow", "Tomorrow"],
            ["planning", "Planning"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key as "today" | "tomorrow" | "planning")}
              className={`rounded-lg px-2 py-2 text-sm font-semibold ${
                activeTab === key ? "bg-blue-600" : "bg-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pb-20">
          {mobileSection === "assignments" && (
            <section className="space-y-3">
              <button type="button" onClick={openNativeCrewRequest} className="w-full rounded-xl bg-cyan-700 px-3 py-3 text-sm font-semibold">+ Crew Request</button>
              {myNativeCrewRequests.length > 0 && <div className="rounded-xl border border-cyan-800/70 bg-slate-900 p-3"><div className="mb-2 text-sm font-bold text-cyan-200">My Crew Requests</div><div className="space-y-2">{myNativeCrewRequests.map((request) => <button key={request.id} type="button" onClick={() => openNativeCrewRequestForEdit(request)} className="block w-full rounded bg-slate-950 p-2 text-left text-sm hover:text-cyan-200"><div className="font-semibold">{request.title}</div><div className="text-xs text-slate-400">{crewRequestDateRange(request)}</div></button>)}</div></div>}
              {activeTab === "archive" ? (
  <div className="space-y-4">
    <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
      <div className="mb-3 text-lg font-bold">Archive</div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
        <input type="date" className="rounded border border-slate-700 bg-slate-900 p-2" value={archiveDate} onChange={(e) => setArchiveDate(e.target.value)} />
        <input type="text" className="rounded border border-slate-700 bg-slate-900 p-2" value={archiveAssignmentSearch} onChange={(e) => setArchiveAssignmentSearch(e.target.value)} placeholder="Assignment name" />
        <div className="relative">
          <input type="text" className="w-full rounded border border-slate-700 bg-slate-900 p-2" value={archivePersonSearch} onChange={(e) => searchArchivePeople(e.target.value)} placeholder="Talent / producer / crew name" />
          {archivePersonSearch.trim() && archivePersonSuggestions.length > 0 && (
            <div className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">
              {archivePersonSuggestions.map((name) => <button key={name} type="button" onClick={() => { setArchivePersonId(""); setArchivePersonSearch(name); setArchivePersonSuggestions([]); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-800">{name}</button>)}
            </div>
          )}
        </div>
        {archiveLocationInput("w-full rounded border border-slate-700 bg-slate-900 p-2")}
        <select value={archiveClient} onChange={(e) => setArchiveClient(e.target.value)} className="rounded border border-slate-700 bg-slate-900 p-2">
          <option value="">All clients</option>
          {CLIENT_OPTIONS.map((client) => <option key={client} value={client}>{client}</option>)}
        </select>
        <button onClick={fetchArchive} className="rounded bg-emerald-700 p-2 font-semibold hover:bg-emerald-600">Search Archive</button>
      </div>
    </div>

    {archiveHasSearched && archiveResults.length === 0 && (
      <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">No matching archived assignments.</div>
    )}

    {archiveResults.map((a) => (
      <div key={a.id} className="w-full rounded border border-slate-700 bg-slate-800 p-4 text-left">
        {exactAssignmentBlock(a, false)}
        <button
          type="button"
          onClick={async () => {
            if (!(await acquireEditLock(a))) return;
            if (a.special_type === "custom_remote") openCustomRemoteEdit(a); else if (a.title.toLowerCase() === "white house") openWhiteHouseEdit(a);
            else if (a.special_type === "capitol_hill" || a.title.toLowerCase() === "capitol hill") openCapitolHillEdit(a);
            else if (isStandbyAssignment(a)) openDcStbyEdit(a);
            else openDraft(a);
          }}
          className="mt-3 rounded bg-slate-700 px-3 py-1 text-xs hover:bg-slate-600"
        >
          Edit
        </button>
      </div>
    ))}
  </div>
) : activeTab === "planning" ? (
                Object.entries(planningByDate)
                  .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
                  .map(([date, remotes]) => (
                    <div key={date} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
                      <div className="mb-3 text-base font-bold">{formatLongDate(date)}</div>
                      <div className="space-y-2">
                        {remotes
                          .sort((a, b) =>
                            (a.live_ready_time_et || a.roll_time_et || "").localeCompare(
                              b.live_ready_time_et || b.roll_time_et || ""
                            )
                          )
                          .map((assignment) => (
                            <div key={assignment.id} className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm">
                              {exactAssignmentBlock(assignment, false, true)}
                            </div>
                          ))}
                      </div>
                    </div>
                  ))
              ) : deskAssignments.length ? (
                deskAssignments.map((assignment) => (
                  <div key={assignment.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm">
                    {exactAssignmentBlock(assignment, false, true)}
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
                  No assignments for this view.
                </div>
              )}
            </section>
          )}

          {mobileSection === "map" && (
            <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-3">
              <CoverageMap
                assignments={
                  activeTab === "planning"
                    ? deskAssignments.filter((assignment, index, all) => {
                        const key = assignment.crew_request_group_id || assignment.id;
                        return index === all.findIndex((other) => (other.crew_request_group_id || other.id) === key);
                      })
                    : deskAssignments
                }
                showLiveDots={activeTab === "today"}
                onOpenRem={(assignment) => {
                  const isCapitolHill =
                    assignment.special_type === "capitol_hill" ||
                    assignment.title.toLowerCase() === "capitol hill";

                  if (isCapitolHill) {
                    const firstPositionWithRem = (assignment.special_payload?.positions || []).find(
                      (position: CapitolPositionBlock) => position.rem_url
                    );
                    if (firstPositionWithRem?.rem_url) {
                      setDeskSelectedRem({
                        label: `DC/Capitol Hill - ${firstPositionWithRem.position}`,
                        remId: firstPositionWithRem.rem_id || "",
                        url: firstPositionWithRem.rem_url,
                      });
                      setMobileSection("rems");
                    }
                    return;
                  }

                  const [firstRem] = assignmentRemSelections(assignment);
                  if (firstRem) {
                    setDeskSelectedRem({
                      label: `${assignment.state ? `${assignment.state}/` : ""}${assignment.title}`,
                      remId: firstRem.rem_id,
                      url: firstRem.rem_url,
                    });
                    setMobileSection("rems");
                  }
                }}
              />
              <NewsroomClockWall assignments={deskAssignments} />
            </section>
          )}

          {mobileSection === "rems" && (
            <section className="space-y-3">
              <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
                <div className="mb-2 text-sm font-bold text-red-300">MS NOW Air</div>
                <div className="aspect-video overflow-hidden rounded-lg border border-slate-800 bg-black">
                  <iframe src={mutedFeedUrl(airFeedUrl)} className="h-full w-full border-0" allow="autoplay; fullscreen; picture-in-picture" />
                </div>
              </div>

              {deskSelectedRem && (
                <div className="rounded-xl border border-cyan-700 bg-slate-900 p-3">
                  <div className="mb-2 text-sm font-bold text-cyan-300">{deskSelectedRem.label}</div>
                  <div className="aspect-video overflow-hidden rounded-lg border border-slate-800 bg-black">
                    <iframe src={mutedFeedUrl(deskSelectedRem.url)} className="h-full w-full" allow="autoplay; fullscreen; picture-in-picture" />
                  </div>
                </div>
              )}

              {activeTab === "planning" ? (
                <div className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
                  REM feeds are shown for Today and Tomorrow.
                </div>
              ) : deskRemItems.length ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {deskRemItems.map((feed) => (
                    <button
                      key={feed.key}
                      type="button"
                      onClick={() => setDeskSelectedRem({ label: feed.label, remId: feed.remId, url: feed.url })}
                      className={`rounded-xl border bg-slate-900 p-3 text-left ${
                        deskSelectedRem?.url === feed.url ? "border-cyan-500" : "border-slate-700"
                      }`}
                    >
                      <div className="mb-2 text-xs font-bold text-cyan-200">{feed.label}</div>
                      <div className="aspect-video overflow-hidden rounded border border-slate-800 bg-black">
                        <iframe src={mutedFeedUrl(feed.url)} className="pointer-events-none h-full w-full" allow="autoplay; fullscreen; picture-in-picture" />
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">
                  No REM feeds assigned for this day.
                </div>
              )}
            </section>
          )}
        </div>

        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-slate-700 bg-slate-950/95 p-2 backdrop-blur md:hidden">
          {[
            ["assignments", "Assignments"],
            ["map", "Map"],
            ["rems", "REMs"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMobileSection(key as "assignments" | "map" | "rems")}
              className={`rounded-lg px-2 py-3 text-xs font-semibold ${
                mobileSection === key ? "bg-cyan-700 text-white" : "text-slate-400"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      <div className="hidden min-h-0 flex-1 grid-cols-1 gap-4 md:grid xl:grid-cols-[1.35fr_1fr_1fr]">
        <section className="h-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4">
          <button type="button" onClick={openNativeCrewRequest} className="mb-3 w-full rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold hover:bg-cyan-600">+ Crew Request</button>
          {nativeCrewRequests.length > 0 && <div className="mb-3 rounded-lg border border-slate-700 bg-slate-950 p-3"><div className="mb-2 text-sm font-semibold">Pending Crew Requests</div>{nativeCrewRequests.map((request) => <button key={request.id} type="button" onClick={() => openDraft(request)} className="block w-full border-t border-slate-800 py-2 text-left text-xs hover:text-cyan-200"><span className="font-semibold">{request.title}</span>{request.special_payload?.request_firmness === "tentative" && <span className="ml-2 rounded bg-amber-700 px-1.5 py-0.5 font-bold text-amber-100">TENTATIVE</span>}<span className="mt-0.5 block text-slate-400">{crewRequestDateRange(request)}</span>{request.notes ? <span className="mt-0.5 block text-yellow-300">Notes: {request.notes}</span> : null}{request.missing_fields?.length ? <span className="mt-0.5 block text-red-300">Needs: {request.missing_fields.join(", ")}</span> : null}{canViewAssignmentAttribution && lastEditedBy(request) ? <span className="mt-0.5 block text-cyan-300">Last edited by {lastEditedBy(request)}</span> : null}</button>)}</div>}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-700 bg-slate-950 p-3">
              <div className="mb-2 text-sm font-bold text-red-300">MS NOW Air</div>
              <div className="aspect-video overflow-hidden rounded-lg border border-slate-800 bg-black">
                <iframe
                  src={mutedFeedUrl(airFeedUrl)}
                  className="h-full w-full border-0"
                  allow="autoplay; fullscreen; picture-in-picture"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-950 p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-sm font-bold text-cyan-300">
                  {deskSelectedRem ? deskSelectedRem.label : "Selected REM"}
                </div>
                {deskSelectedRem?.remId && (
                  <div className="text-[10px] text-slate-500">
                    REM {deskSelectedRem.remId.replace("ECREM", "")}
                  </div>
                )}
              </div>

              <div className="aspect-video overflow-hidden rounded-lg border border-slate-800 bg-black">
                {deskSelectedRem ? (
                  <iframe
                    src={mutedFeedUrl(deskSelectedRem.url)}
                    className="h-full w-full"
                    allow="autoplay; fullscreen; picture-in-picture"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-6 text-center text-xs text-slate-500">
                    Select a REM below or click an assignment on the map.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mb-3 flex items-center justify-between">
            <div className="text-sm font-bold text-cyan-300">
              {activeTab === "today"
                ? "Today's REMs"
                : activeTab === "tomorrow"
                ? "Tomorrow's REMs"
                : "REM Wall"}
            </div>
            {(activeTab === "today" || activeTab === "tomorrow") && (
              <div className="text-xs text-slate-500">{deskRemItems.length} feed{deskRemItems.length === 1 ? "" : "s"}</div>
            )}
          </div>

          {activeTab === "planning" ? (
            <div className="rounded-lg border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
              Select Today or Tomorrow to view that day's REM wall.
            </div>
          ) : deskRemItems.length ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {deskRemItems.map((feed) => (
                <button
                  key={feed.key}
                  type="button"
                  onClick={() =>
                    setDeskSelectedRem({
                      label: feed.label,
                      remId: feed.remId,
                      url: feed.url,
                    })
                  }
                  className={`rounded-lg border bg-slate-950 p-2 text-left transition hover:bg-slate-900 ${
                    deskSelectedRem?.url === feed.url
                      ? "border-cyan-500 ring-1 ring-cyan-500/50"
                      : "border-slate-700"
                  }`}
                >
                  <div className="mb-2 min-h-[34px]">
                    <div className="text-xs font-bold text-cyan-200">{feed.label}</div>
                    {feed.remId && (
                      <div className="text-[10px] text-slate-500">
                        REM {feed.remId.replace("ECREM", "")}
                      </div>
                    )}
                  </div>
                  <div className="aspect-video overflow-hidden rounded border border-slate-800 bg-black">
                    <iframe
                      src={mutedFeedUrl(feed.url)}
                      className="pointer-events-none h-full w-full"
                      allow="autoplay; fullscreen; picture-in-picture"
                    />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
              No REM feeds assigned for this day.
            </div>
          )}
        </section>

        <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 p-4">
          <div className="min-h-0 flex-1">
          <CoverageMap
            assignments={
              activeTab === "planning"
                ? deskAssignments.filter((assignment, index, all) => {
                    const key = assignment.crew_request_group_id || assignment.id;
                    return (
                      index ===
                      all.findIndex((other) =>
                        (other.crew_request_group_id || other.id) === key
                      )
                    );
                  })
                : deskAssignments
            }
            showLiveDots={activeTab === "today"}
            onOpenRem={(assignment) => {
              const isCapitolHill =
                assignment.special_type === "capitol_hill" ||
                assignment.title.toLowerCase() === "capitol hill";

              if (isCapitolHill) {
                const firstPositionWithRem = (assignment.special_payload?.positions || []).find(
                  (position: CapitolPositionBlock) => position.rem_url
                );

                if (firstPositionWithRem?.rem_url) {
                  setDeskSelectedRem({
                    label: `DC/Capitol Hill - ${firstPositionWithRem.position}`,
                    remId: firstPositionWithRem.rem_id || "",
                    url: firstPositionWithRem.rem_url,
                  });
                }
                return;
              }

              const [firstRem] = assignmentRemSelections(assignment);
              if (firstRem) {
                setDeskSelectedRem({
                  label: `${assignment.state ? `${assignment.state}/` : ""}${assignment.title}`,
                  remId: firstRem.rem_id,
                  url: firstRem.rem_url,
                });
              }
            }}
            fillAvailableHeight
          />

          </div>
          <NewsroomClockWall assignments={deskAssignments} className="shrink-0 p-2" />
        </section>

        <section className="h-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {[
              ["today", "Today"],
              ["tomorrow", "Tomorrow"],
              ["planning", "Planning"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key as "today" | "tomorrow" | "planning")}
                className={`rounded px-3 py-1 text-sm ${
                  activeTab === key ? "bg-blue-600" : "bg-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {myNativeCrewRequests.length > 0 && <div className="mb-4 rounded-lg border border-cyan-800/70 bg-slate-950 p-3"><div className="mb-2 text-sm font-bold text-cyan-200">My Crew Requests</div><div className="space-y-2">{myNativeCrewRequests.map((request) => <button key={request.id} type="button" onClick={() => openNativeCrewRequestForEdit(request)} className="block w-full rounded border border-slate-800 bg-slate-900 p-2 text-left text-sm hover:text-cyan-200"><div className="font-semibold">{request.title}</div><div className="text-xs text-slate-400">{crewRequestDateRange(request)}</div></button>)}</div></div>}

          {activeTab === "planning" ? (
            <div className="space-y-4">
              {Object.entries(planningByDate)
                .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
                .map(([date, remotes]) => (
                  <div
                    key={date}
                    className="rounded-xl border border-slate-700 bg-slate-800 p-4"
                  >
                    <div className="mb-3 text-lg font-bold">{formatLongDate(date)}</div>
                    <div className="space-y-3">
                      {remotes
                        .sort((a, b) =>
                          (a.live_ready_time_et || a.roll_time_et || "").localeCompare(
                            b.live_ready_time_et || b.roll_time_et || ""
                          )
                        )
                        .map((assignment) => (
                          <div
                            key={assignment.id}
                            className="rounded border border-slate-700 bg-slate-900 p-3"
                          >
                            {exactAssignmentBlock(assignment, false, true)}
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="space-y-3">
              {deskAssignments.map((assignment) => (
                <div
                  key={assignment.id}
                  className="w-full rounded border border-slate-700 bg-slate-800 p-4 text-left"
                >
                  {exactAssignmentBlock(assignment, false, true)}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

return (
  <main className="min-h-screen bg-slate-950 p-3 text-white md:flex md:h-screen md:flex-col md:overflow-hidden md:p-6">
    {nativeRequestModal}
    

    {editingContact && (
      <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/70 p-3 md:p-8">
        <div className="mx-auto max-w-3xl rounded-xl border border-slate-700 bg-slate-900 p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">{editingContact.id === "__new__" ? "Add Contact" : "Edit Contact"}</h2>
              <div className="text-xs text-slate-400">
                Changes update the master contact used across Mission Control.
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingContact(null);
                setContactEditRole(null);
                setEditingFreelancerProfile(null);
                setContactEditLocation("");
              }}
              className="rounded bg-slate-700 px-3 py-1 text-sm hover:bg-slate-600"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">Name</label>
              <input
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                value={editingContact.full_name}
                onChange={(e) =>
                  setEditingContact({ ...editingContact, full_name: e.target.value })
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">Phone</label>
              <input
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                value={editingContact.phone || ""}
                onChange={(e) =>
                  setEditingContact({ ...editingContact, phone: e.target.value })
                }
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-400">Email</label>
              <input
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                value={editingContact.email || ""}
                onChange={(e) =>
                  setEditingContact({ ...editingContact, email: e.target.value })
                }
              />
            </div>

            {contactEditRole === "reporter" && (
              <div className="md:col-span-2 rounded border border-slate-700 bg-slate-800/60 p-3">
                <label className="mb-2 block text-xs font-semibold text-slate-400">
                  Headshot
                </label>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-slate-600 bg-slate-950">
                    {editingContact.headshot_url ? (
                      <img
                        src={editingContact.headshot_url}
                        alt={`${editingContact.full_name} headshot`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xl font-bold text-slate-500">
                        {(editingContact.full_name || "R").charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <label className="inline-flex cursor-pointer items-center rounded bg-cyan-700 px-3 py-2 text-sm font-semibold hover:bg-cyan-600">
                      {headshotUploading
                        ? "Uploading..."
                        : editingContact.headshot_url
                        ? "Replace Headshot"
                        : "Upload Headshot"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={headshotUploading}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) await uploadContactHeadshot(file);
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>

                    {editingContact.headshot_url && (
                      <button
                        type="button"
                        onClick={removeContactHeadshot}
                        disabled={headshotUploading}
                        className="ml-2 rounded bg-slate-700 px-3 py-2 text-sm font-semibold hover:bg-slate-600 disabled:opacity-50"
                      >
                        Remove Headshot
                      </button>
                    )}

                    <div className="text-xs text-slate-500">
                      JPG, PNG, or WebP. The image is used automatically on assignment map cards.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(contactEditRole === "producer" ||
              ((contactEditRole === "photog" || contactEditRole === "audio") &&
                editingContact.staff_or_freelance === "staff")) && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-400">
                  {contactEditRole === "photog" && editingContact.staff_or_freelance === "staff"
                    ? "LiveU (required)"
                    : "LiveU (optional)"}
                </label>
                <input
                  className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                  value={editingContact.default_liveu || ""}
                  onChange={(e) =>
                    setEditingContact({
                      ...editingContact,
                      default_liveu: e.target.value,
                      ...(contactEditRole === "photog" ? { has_liveu: true } : {}),
                    })
                  }
                  placeholder="Ex: DC-9 or LiveU S/N"
                />
              </div>
            )}

            {contactEditRole === "photog" && editingContact.staff_or_freelance === "staff" && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-400">
                  Field Ops calendar
                </label>
                <select
                  className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                  value={editingContact.field_ops_region || ""}
                  onChange={(e) =>
                    setEditingContact({
                      ...editingContact,
                      field_ops_region: (e.target.value || null) as "dc" | "west_coast" | null,
                    })
                  }
                >
                  <option value="">No regional restriction</option>
                  <option value="dc">DC Field Ops</option>
                  <option value="west_coast">West Coast Field Ops</option>
                </select>
              </div>
            )}

            {editingFreelancerProfile && (
              <div className="md:col-span-2 space-y-4 rounded-lg border border-cyan-900/80 bg-slate-800/70 p-4">
                <div className="flex items-center justify-between gap-3 border-b border-slate-700 pb-3">
                  <div>
                    <div className="text-sm font-semibold text-cyan-200">Freelancer Profile</div>
                    <div className="text-xs text-slate-400">Availability, equipment, travel, and editorial notes</div>
                  </div>
                  {editingFreelancerProfile.assignment_desk_network && <span className="rounded bg-amber-900/70 px-2 py-1 text-xs font-semibold text-amber-200">Assignment Desk</span>}
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="space-y-3 rounded border border-slate-700 bg-slate-900/50 p-3">
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Equipment & vendor</div>
                    <div className="flex flex-wrap gap-x-5 gap-y-2">
                      <label className="flex items-center gap-2 text-sm text-slate-200"><input type="checkbox" checked={Boolean(editingContact.has_liveu)} onChange={(e) => { setEditingContact({ ...editingContact, has_liveu: e.target.checked, default_liveu: e.target.checked ? editingContact.default_liveu : null }); setEditingFreelancerProfile({ ...editingFreelancerProfile, has_liveu: e.target.checked, liveu_serials: e.target.checked ? editingFreelancerProfile.liveu_serials || [] : [] }); }} /> Has LiveU</label>
                      <label className="flex items-center gap-2 text-sm text-slate-200"><input type="checkbox" checked={Boolean(editingContact.has_drone)} onChange={(e) => { setEditingContact({ ...editingContact, has_drone: e.target.checked }); setEditingFreelancerProfile({ ...editingFreelancerProfile, has_drone: e.target.checked }); }} /> Has drone</label>
                      <label className="flex items-center gap-2 text-sm text-slate-200"><input type="checkbox" checked={Boolean(editingFreelancerProfile.vendor_onboarded)} onChange={(e) => setEditingFreelancerProfile({ ...editingFreelancerProfile, vendor_onboarded: e.target.checked })} /> Vendor onboarded</label>
                      <label className="flex items-center gap-2 text-sm text-amber-200"><input type="checkbox" checked={Boolean(editingFreelancerProfile.assignment_desk_network)} onChange={(e) => setEditingFreelancerProfile({ ...editingFreelancerProfile, assignment_desk_network: e.target.checked })} /> Assignment Desk</label>
                    </div>

                    {editingContact.has_liveu && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between"><label className="text-xs font-semibold text-slate-400">LiveU units</label><button type="button" onClick={() => setEditingFreelancerProfile({ ...editingFreelancerProfile, liveu_serials: [...(editingFreelancerProfile.liveu_serials || []), ""] })} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">+ Add unit</button></div>
                        {(editingFreelancerProfile.liveu_serials || []).map((serial, index) => (
                          <div key={`liveu-${index}`} className="flex gap-2"><input className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 p-2 text-sm" value={serial} onChange={(e) => setEditingFreelancerProfile({ ...editingFreelancerProfile, liveu_serials: (editingFreelancerProfile.liveu_serials || []).map((unit, unitIndex) => unitIndex === index ? e.target.value : unit) })} placeholder={`LiveU S/N ${index + 1}`} /><button type="button" onClick={() => setEditingFreelancerProfile({ ...editingFreelancerProfile, liveu_serials: (editingFreelancerProfile.liveu_serials || []).filter((_, unitIndex) => unitIndex !== index) })} className="rounded px-2 text-sm text-rose-300 hover:bg-slate-800">Delete</button></div>
                        ))}
                        {!editingFreelancerProfile.liveu_serials?.length && <button type="button" onClick={() => setEditingFreelancerProfile({ ...editingFreelancerProfile, liveu_serials: [""] })} className="rounded border border-dashed border-slate-600 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800">Add LiveU S/N</button>}
                      </div>
                    )}
                    <textarea className="min-h-[76px] w-full rounded border border-slate-700 bg-slate-950 p-2 text-sm" value={editingFreelancerProfile.gear_notes || ""} onChange={(e) => setEditingFreelancerProfile({ ...editingFreelancerProfile, gear_notes: e.target.value })} placeholder="Gear kit / capabilities" />
                  </div>

                  <div className="space-y-3 rounded border border-slate-700 bg-slate-900/50 p-3">
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Travel & carnet</div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                  {[
                    ["Local drive", "can_drive_local"],
                    ["Long-distance drive", "can_drive_long_distance"],
                    ["Fly domestic", "can_fly_domestic"],
                    ["International travel", "can_travel_international"],
                  ].map(([label, key]) => (
                    <label key={key} className="flex items-center gap-2 text-sm text-slate-200">
                      <input type="checkbox" checked={Boolean(editingFreelancerProfile[key as keyof FreelancerProfile])} onChange={(e) => setEditingFreelancerProfile({ ...editingFreelancerProfile, [key]: e.target.checked })} />
                      {label}
                    </label>
                  ))}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-slate-200"><input type="checkbox" checked={Boolean(editingFreelancerProfile.carnet_available)} onChange={(e) => setEditingFreelancerProfile({ ...editingFreelancerProfile, carnet_available: e.target.checked })} /> Has carnet</label>
                    <textarea className="min-h-[76px] w-full rounded border border-slate-700 bg-slate-950 p-2 text-sm" value={editingFreelancerProfile.carnet_details || ""} onChange={(e) => setEditingFreelancerProfile({ ...editingFreelancerProfile, carnet_details: e.target.value })} placeholder="Carnet countries and expiration" />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-[220px_1fr]">
                  <div><label className="mb-1 block text-xs font-semibold text-slate-400">Recommendation</label><select className="w-full rounded border border-slate-700 bg-slate-950 p-2" value={editingContact.recommendation_status || "neutral"} onChange={(e) => setEditingContact({ ...editingContact, recommendation_status: e.target.value as "recommend" | "neutral" | "do_not_recommend" })}><option value="neutral">No rating</option><option value="recommend">Recommend</option><option value="do_not_recommend">Do Not Recommend</option></select></div>
                  <div><label className="mb-1 block text-xs font-semibold text-slate-400">Notes</label><textarea className="min-h-[78px] w-full rounded border border-slate-700 bg-slate-950 p-2 text-sm" value={editingContact.notes || ""} onChange={(e) => setEditingContact({ ...editingContact, notes: e.target.value })} placeholder="Freelancer intake and Mission Control notes" /></div>
                </div>
              </div>
            )}

            {((contactEditRole === "photog" &&
              editingContact.staff_or_freelance === "freelance") ||
              contactEditRole === "audio") && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-400">
                  Location
                </label>
                <div className="relative flex gap-2">
                  <input
                    className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                    value={contactEditLocation}
                    onChange={(e) => searchContactEditLocations(e.target.value)}
                    placeholder="City, state or address"
                  />
                  <button
                    type="button"
                    onClick={geocodeContactEditLocation}
                    className="whitespace-nowrap rounded bg-cyan-700 px-3 py-2 text-sm font-semibold hover:bg-cyan-600"
                  >
                    Set Location
                  </button>
                  {contactEditLocationResults.length > 0 && <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">{contactEditLocationResults.map((feature: any) => <button key={feature.mapbox_id} type="button" onClick={() => selectContactEditLocation(feature)} className="block w-full border-b border-slate-800 p-2 text-left text-sm hover:bg-slate-800"><div className="font-semibold">{feature.name}</div><div className="text-xs text-slate-400">{feature.full_address || feature.place_formatted || ""}</div></button>)}</div>}
                </div>
                {(editingContact.base_city || editingContact.base_state) && (
                  <div className="mt-2 text-xs text-cyan-300">
                    {[editingContact.base_city, editingContact.base_state]
                      .filter(Boolean)
                      .join(", ")}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center gap-2">
            {editingContact.id !== "__new__" ? (
              <button
                type="button"
                onClick={deleteEditedContact}
                disabled={contactEditSaving}
                className="mr-auto rounded bg-red-800 px-4 py-2 text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                Delete Contact
              </button>
            ) : (
              <div className="mr-auto" />
            )}

            <button
              type="button"
              onClick={() => {
                setEditingContact(null);
                setContactEditRole(null);
                setEditingFreelancerProfile(null);
                setContactEditLocation("");
              }}
              className="rounded bg-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-600"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={saveEditedContact}
              disabled={contactEditSaving}
              className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold hover:bg-emerald-600 disabled:opacity-50"
            >
              {contactEditSaving ? "Saving..." : "Save Contact"}
            </button>
          </div>
        </div>
      </div>
    )}

    {finderOpen && (
      <div className="fixed inset-0 z-50 bg-black/70 p-8">
        <div className="mx-auto max-w-6xl rounded-xl border border-slate-700 bg-slate-900 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">
              Freelancer Map — {finderRole === "photog" ? "Photog" : "Audio"}
            </h2>
            <div className="flex gap-2">
  <button
    type="button"
    onClick={() => setFinderAddOpen(true)}
    className="rounded bg-emerald-700 px-3 py-1 text-sm font-semibold"
  >
    Add Freelancer
  </button>

  <button onClick={() => setFinderOpen(false)}>Close</button>
</div>
          </div>

          <input
            className="mb-4 w-full rounded border border-slate-700 bg-slate-800 p-2"
            placeholder="Search freelancer"
            value={freelancerSearch}
            onChange={(e) => setFreelancerSearch(e.target.value)}
          />

          <div className="mb-4 flex gap-4 text-sm">
            <label>
              <input
                type="checkbox"
                checked={finderNeedsLiveU}
                onChange={(e) => setFinderNeedsLiveU(e.target.checked)}
              />{" "}
              LiveU
            </label>

            <label>
              <input
                type="checkbox"
                checked={finderNeedsDrone}
                onChange={(e) => setFinderNeedsDrone(e.target.checked)}
              />{" "}
              Drone
            </label>
          </div>
{finderAddOpen && (
  <div className="mb-4 rounded-xl border border-emerald-700 bg-slate-950 p-4">
    <div className="mb-3 font-semibold text-emerald-300">
      Add New {finderRole === "photog" ? "Photog" : "Audio"} Freelancer
    </div>

    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <input
        className="rounded border border-slate-700 bg-slate-800 p-2"
        placeholder="Name"
        value={finderAddName}
        onChange={(e) => setFinderAddName(e.target.value)}
      />

      <input
        className="rounded border border-slate-700 bg-slate-800 p-2"
        placeholder="Phone"
        value={finderAddPhone}
        onChange={(e) => setFinderAddPhone(e.target.value)}
      />

      <input
        className="rounded border border-slate-700 bg-slate-800 p-2"
        placeholder="Email"
        value={finderAddEmail}
        onChange={(e) => setFinderAddEmail(e.target.value)}
      />

      <div className="relative">
        <input
          className="w-full rounded border border-slate-700 bg-slate-800 p-2"
          placeholder="Search and select location"
          value={finderAddLocation}
          onChange={(e) => searchFinderLocations(e.target.value)}
        />
        {finderAddLocationResults.length > 0 && (
          <div className="absolute z-30 mt-1 max-h-52 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">
            {finderAddLocationResults.map((feature: any, index) => (
              <button
                key={feature.mapbox_id || index}
                type="button"
                onClick={() => selectFinderLocation(feature)}
                className="block w-full border-b border-slate-800 p-2 text-left text-sm hover:bg-slate-800"
              >
                <div className="font-semibold">{feature.name || feature.text}</div>
                <div className="text-xs text-slate-400">{feature.place_formatted || feature.properties?.place_formatted || ""}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      <input
        className="rounded border border-slate-700 bg-slate-800 p-2"
        placeholder="LiveU S/N optional"
        value={finderAddLiveU}
        onChange={(e) => setFinderAddLiveU(e.target.value)}
      />

      <label className="flex items-center gap-2 rounded border border-slate-700 bg-slate-800 p-2 text-sm">
        <input
          type="checkbox"
          checked={finderAddDrone}
          onChange={(e) => setFinderAddDrone(e.target.checked)}
        />
        Has drone
      </label>
    </div>

    {finderAddLat && finderAddLng && (
      <div className="mt-2 text-xs text-emerald-300">
        Location found: {finderAddLat}, {finderAddLng}
      </div>
    )}

    <div className="mt-4 flex gap-2">
      <button
        type="button"
        onClick={addFinderFreelancer}
        className="rounded bg-emerald-700 px-3 py-2 text-sm font-semibold"
      >
        Add and Select
      </button>

      <button
        type="button"
        onClick={() => setFinderAddOpen(false)}
        className="rounded bg-slate-700 px-3 py-2 text-sm"
      >
        Cancel
      </button>
    </div>
  </div>
)}
          <div className="mb-4 overflow-hidden rounded-xl border border-slate-700 bg-slate-800">
            <FreelancerMap
              freelancers={rankedFreelancers(finderRole)}
              onSelect={selectFreelancer}
              assignmentLat={assignmentLat}
              assignmentLng={assignmentLng}
              getDistance={freelancerDistance}
              getWorkedWith={getWorkedWith}
            />
          </div>

          <div className="grid max-h-[360px] grid-cols-1 gap-3 overflow-auto md:grid-cols-3">
            {rankedFreelancers(finderRole).map((f) => {
              const profile = freelancerProfileFor(f);
              return <button
                key={f.id}
                onClick={() => selectFreelancer(f.id)}
                className="rounded border border-slate-700 bg-slate-800 p-3 text-left hover:bg-slate-700"
              >
                <div className="font-bold">{f.full_name}</div>

                <div className="text-sm text-slate-400">
                  {f.base_city || "Unknown city"},{" "}
                  {f.base_state || "Unknown state"}
                </div>

                <div className="text-sm">
                  {f.phone || "No number"}
                  {f.email ? ` | ${f.email}` : ""}
                </div>

                {profile?.assignment_desk_network && (
                  <div className="mt-1 inline-flex rounded bg-amber-900/70 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                    Assignment Desk
                  </div>
                )}

                {f.recommendation_status === "recommend" && (
                  <div className="mt-1 text-xs font-semibold text-emerald-300">Recommended</div>
                )}
                {f.recommendation_status === "do_not_recommend" && (
                  <div className="mt-1 text-xs font-semibold text-red-300">Do Not Recommend</div>
                )}
                {f.notes && (
                  <div className="mt-1 line-clamp-2 text-xs text-slate-400">{f.notes}</div>
                )}

                <div className="text-xs text-emerald-300">
                  {freelancerDistance(f) != null
                    ? `${freelancerDistance(f)} mi away`
                    : ""}
                  {freelancerHasLiveU(f) ? " • Has LiveU" : ""}
                  {freelancerHasDrone(f) ? " • Has drone" : ""}
                  {profile?.carnet_available ? " • Carnet" : ""}
                </div>

                {profile?.gear_notes && (
                  <div className="mt-1 line-clamp-2 text-xs text-slate-400">{profile.gear_notes}</div>
                )}

                {getWorkedWith(f) && (
                  <div className="text-xs text-yellow-300">
                    Worked with: {getWorkedWith(f)}
                  </div>
                )}
              </button>;
            })}
          </div>
        </div>
      </div>
    )}

{capitolMapAssignment && (
  <div className="fixed inset-0 z-50 bg-black/70 p-8">
    <div className="mx-auto max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">Select Capitol Camera</h2>
        <button onClick={() => setCapitolMapAssignment(null)}>Close</button>
      </div>

      <div className="space-y-2">
        {(capitolMapAssignment.special_payload?.positions || []).map((pos: any) => (
          <button
            key={pos.id || pos.location}
            type="button"
            disabled={!pos.rem_url}
            onClick={() => {
              setActiveRemAssignment({
                ...capitolMapAssignment,
                title: `Capitol Hill - ${pos.location}`,
                rem_id: pos.rem_id,
                rem_url: pos.rem_url,
              });
              setCapitolMapAssignment(null);
            }}
            className="block w-full rounded bg-slate-800 p-3 text-left hover:bg-slate-700 disabled:opacity-40"
          >
            <div className="font-bold">{pos.location}</div>
            <div className="text-xs text-cyan-300">
              {pos.rem_id ? `REM ${pos.rem_id.replace("ECREM", "")}` : "No REM assigned"}
            </div>
          </button>
        ))}
      </div>
    </div>
  </div>
)}

{(remPickerAssignment || capitolRemPickerAssignmentId || capitolRemPickerPositionId) && (
  <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 md:p-8">
    <div className="mx-auto my-4 max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">Select REM Feed</h2>

        <button
          type="button"
          onClick={() => {
  setRemPickerAssignment(null);
  setCapitolRemPickerAssignmentId(null);
  setCapitolRemPickerPositionId(null);
  setSelectedRemId("");
  setSelectedRemIds([]);
}}
        >
          Close
        </button>
      </div>

      <div className="mb-3 text-sm text-slate-300">
        {remPickerAssignment
          ? `${remPickerAssignment.state}/${remPickerAssignment.title}`
          : "Capitol Hill Camera Position"}
      </div>

      {remPickerAssignment ? (
        <div className="mb-4 space-y-2">
          {assignmentTransmissionUnitLabels(remPickerAssignment).map((unitLabel, index) => (
            <label key={index} className="block text-sm text-slate-300">
              {unitLabel}
              <select
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2"
                value={selectedRemIds[index] || ""}
                onChange={(event) =>
                  setSelectedRemIds((ids) => {
                    const next = [...ids];
                    if (event.target.value) next[index] = event.target.value;
                    else next.splice(index, 1);
                    return [...new Set(next.filter(Boolean))];
                  })
                }
              >
                <option value="">No REM selected</option>
                {remFeeds.map((feed) => (
                  <option key={feed.rem_id} value={feed.rem_id}>
                    {feed.label || feed.rem_id}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : (
      <select
        className="mb-4 w-full rounded border border-slate-700 bg-slate-800 p-2"
        value={selectedRemId}
        onChange={(e) => setSelectedRemId(e.target.value)}
      >
        <option value="">No REM selected</option>

        {remFeeds.map((feed) => (
          <option key={feed.rem_id} value={feed.rem_id}>
            {feed.label || feed.rem_id}
          </option>
        ))}
      </select>
      )}

      <button
        type="button"
        onClick={async () => {
  const selectedFeed = remFeeds.find(
    (feed) => feed.rem_id === selectedRemId
  );

  if (capitolRemPickerAssignmentId && capitolRemPickerPositionId) {
    const { data: currentAssignment, error: loadError } = await supabase
      .from("assignments")
      .select("special_payload")
      .eq("id", capitolRemPickerAssignmentId)
      .single();

    if (loadError || !currentAssignment) {
      setStatus("Could not load Capitol Hill assignment.");
      return;
    }

    const payload = currentAssignment.special_payload || {};
    const currentPositions = payload.positions || [];

    const updatedPositions = currentPositions.map((pos: any) =>
      pos.id === capitolRemPickerPositionId
        ? {
            ...pos,
            rem_id: selectedRemId || "",
            rem_url: selectedFeed?.feed_url || "",
          }
        : pos
    );

    const { error } = await supabase
      .from("assignments")
      .update({
        special_payload: {
          ...payload,
          positions: updatedPositions,
        },
      })
      .eq("id", capitolRemPickerAssignmentId);

    if (error) {
      setStatus("Capitol REM save error: " + error.message);
      return;
    }

    setCapitolPositions(updatedPositions);
    setCapitolRemPickerAssignmentId(null);
    setCapitolRemPickerPositionId(null);
    setRemPickerAssignment(null);
    setSelectedRemId("");
    setStatus("Capitol REM saved ✅");
    await fetchAssignments();
    return;
  }

  if (!remPickerAssignment) {
    setStatus("No assignment selected for REM.");
    return;
  }

  const selectedFeeds = remFeeds.filter((feed) => selectedRemIds.includes(feed.rem_id));
  const remSelections = selectedFeeds.map((feed) => ({
    rem_id: feed.rem_id,
    rem_url: feed.feed_url,
  }));
  const { error } = await supabase
    .from("assignments")
    .update({
      rem_id: remSelections[0]?.rem_id || null,
      rem_url: remSelections[0]?.rem_url || null,
      special_payload: {
        ...(remPickerAssignment.special_payload || {}),
        rem_feeds: remSelections,
      },
    })
    .eq("id", remPickerAssignment.id);

  if (error) {
    setStatus("REM save error: " + error.message);
    return;
  }

  setRemPickerAssignment(null);
  setCapitolRemPickerAssignmentId(null);
  setCapitolRemPickerPositionId(null);
  setSelectedRemId("");
  setSelectedRemIds([]);
  setStatus("REM feed saved ✅");
  await fetchAssignments();
}}
        className="w-full rounded bg-cyan-700 p-2 font-bold hover:bg-cyan-600"
      >
        Save REM
      </button>
    </div>
  </div>
)}

    {omsPickerAssignment && (
      <div className="fixed inset-0 z-50 bg-black/70 p-8">
        <div className="mx-auto max-w-lg rounded-xl border border-pink-700 bg-slate-900 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">OMS #</h2>
            <button
              type="button"
              onClick={() => {
                setOmsPickerAssignment(null);
                setOmsNumbersByAssignmentId({});
              }}
            >
              Close
            </button>
          </div>

          <div className="mb-4 text-sm text-slate-300">
            {omsPickerAssignment.state ? `${omsPickerAssignment.state}/` : ""}
            {omsPickerAssignment.title}
          </div>

          <div className="space-y-3">
            {assignmentGroupMembers(omsPickerAssignment, assignments).filter((day) => day.status !== "canceled" && !["other", "mimir", "card"].includes(day.transmission_type || "")).map((day) => (
              <div key={day.id} className="rounded border border-slate-700 bg-slate-800 p-3">
                <div className="mb-2 text-sm font-semibold">
                  {formatLongDate(day.coverage_date || day.start_date)}
                </div>
                <input
                  value={omsNumbersByAssignmentId[day.id] || ""}
                  onChange={(e) =>
                    setOmsNumbersByAssignmentId((current) => ({
                      ...current,
                      [day.id]: e.target.value,
                    }))
                  }
                  placeholder="Enter OMS number"
                  className="w-full rounded border border-pink-700 bg-slate-900 p-2"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={async () => {
              const group = assignmentGroupMembers(omsPickerAssignment, assignments).filter((day) => day.status !== "canceled" && !["other", "mimir", "card"].includes(day.transmission_type || ""));

              for (const day of group) {
                const { error } = await supabase
                  .from("assignments")
                  .update({
                    oms_number: (omsNumbersByAssignmentId[day.id] || "").trim() || null,
                  })
                  .eq("id", day.id);

                if (error) {
                  setStatus("OMS save error: " + error.message);
                  return;
                }
              }

              setOmsPickerAssignment(null);
              setOmsNumbersByAssignmentId({});
              setStatus("OMS # saved ✅");
              await fetchAssignments();
            }}
            className="mt-4 w-full rounded bg-pink-600 p-2 font-bold hover:bg-pink-500"
          >
            Save OMS #
          </button>
        </div>
      </div>
    )}


{beatPoolManagerOpen && (
      <div className="fixed inset-0 z-[60] bg-black/75 p-8">
        <div className="mx-auto max-h-[90vh] max-w-4xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">
                Edit {beatPoolManagerBeat === "white_house" ? "White House" : "Capitol Hill"} Crew List
              </h2>
              <div className="text-sm text-slate-400">
                Toggle who appears in the normal beat dropdowns. This does not delete anyone from Mission Control.
              </div>
            </div>
            <button onClick={() => setBeatPoolManagerOpen(false)}>Close</button>
          </div>

          {[
            { label: "Talent", role: "reporter" as const, rows: reporterContacts.filter((c) => c.full_name.trim().toLowerCase() !== "n/a") },
            { label: "Producers", role: "producer" as const, rows: producerContacts.filter((c) => c.full_name.trim().toLowerCase() !== "n/a") },
            { label: "Photogs", role: "photog" as const, rows: staffPhotogContacts.filter((c) => c.full_name.trim().toLowerCase() !== "n/a") },
          ].map((section) => (
            <div key={section.label} className="mb-5 rounded border border-slate-700 bg-slate-800 p-4">
              <div className="mb-3 font-semibold">{section.label}</div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {section.rows.map((contact) => {
                  const poolColumn = `${beatPoolManagerBeat}_${section.role}_pool` as
                    | "white_house_reporter_pool"
                    | "white_house_producer_pool"
                    | "white_house_photog_pool"
                    | "capitol_hill_reporter_pool"
                    | "capitol_hill_producer_pool"
                    | "capitol_hill_photog_pool";
                  const rawChecked = contact[poolColumn];
                  const defaultChecked = beatPoolManagerBeat === "white_house"
                    ? section.role === "reporter"
                      ? DEFAULT_WHITE_HOUSE_REPORTERS.includes(contact.full_name)
                      : section.role === "producer"
                      ? DEFAULT_WHITE_HOUSE_PRODUCERS.includes(contact.full_name)
                      : contact.base_state === "DC"
                    : section.role === "reporter"
                    ? DEFAULT_CAPITOL_REPORTERS.includes(contact.full_name)
                    : section.role === "producer"
                    ? DEFAULT_CAPITOL_PRODUCERS.includes(contact.full_name)
                    : contact.base_state === "DC";
                  const checked = rawChecked == null ? defaultChecked : Boolean(rawChecked);

                  return (
                    <label key={contact.id} className="flex cursor-pointer items-center justify-between rounded bg-slate-900 px-3 py-2 text-sm">
                      <span>
                        {contact.full_name}
                        {contact.staff_or_freelance === "freelance" ? " (F/L)" : ""}
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBeatPoolContact(contact, beatPoolManagerBeat, section.role)}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}

    {customRemoteOpen && (
      <div className="fixed inset-0 z-[95] overflow-y-auto bg-black/75 p-3 md:p-8">
        <div className="mx-auto max-w-4xl rounded-xl border border-violet-700 bg-slate-900 p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold">{customRemoteEditingId ? "Edit Custom Remote" : "Custom Remote"}</h2>
            <button type="button" onClick={() => { setCustomRemoteOpen(false); resetCustomRemote(); }} className="rounded bg-slate-700 px-3 py-1 text-sm">Close</button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-400">Assignment Name</label>
              <input className="w-full rounded border border-slate-700 bg-slate-800 p-2" value={customRemoteTitle} onChange={(e) => setCustomRemoteTitle(e.target.value)} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">Start Date</label>
              <input type="date" className="w-full rounded border border-slate-700 bg-slate-800 p-2" value={customRemoteDate} onChange={(e) => setCustomRemoteDate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">End Date <span className="font-normal text-slate-500">(optional)</span></label>
              <input type="date" min={customRemoteDate || undefined} className="w-full rounded border border-slate-700 bg-slate-800 p-2" value={customRemoteEndDate} onChange={(e) => setCustomRemoteEndDate(e.target.value)} />
            </div>

            <div className="relative md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-400">Location</label>
              <input className="w-full rounded border border-slate-700 bg-slate-800 p-2" value={customRemoteLocationQuery} onChange={(e) => searchCustomRemoteLocations(e.target.value)} />
              {customRemoteLocationResults.length > 0 && (
                <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">
                  {customRemoteLocationResults.map((feature: any, index: number) => (
                    <button key={feature.mapbox_id || index} type="button" onClick={() => selectCustomRemoteLocation(feature)} className="block w-full border-b border-slate-800 p-2 text-left hover:bg-slate-800">
                      <div className="font-semibold">{feature.name || feature.text || feature.properties?.name}</div>
                      <div className="text-xs text-slate-400">{feature.place_formatted || feature.properties?.place_formatted || ""}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-400">Details</label>
              <div className="flex flex-wrap gap-1 rounded-t border border-slate-700 bg-slate-800 p-2">
                <button type="button" onClick={() => richTextCommand("bold")} className="rounded bg-slate-700 px-3 py-1 text-sm font-bold">B</button>
                <button type="button" onClick={() => richTextCommand("italic")} className="rounded bg-slate-700 px-3 py-1 text-sm italic">I</button>
                <button type="button" onClick={() => richTextCommand("underline")} className="rounded bg-slate-700 px-3 py-1 text-sm underline">U</button>
                <button type="button" onClick={() => richTextCommand("insertUnorderedList")} className="rounded bg-slate-700 px-3 py-1 text-sm">• List</button>
                <button type="button" onClick={() => richTextCommand("insertOrderedList")} className="rounded bg-slate-700 px-3 py-1 text-sm">1. List</button>
                <button type="button" onClick={() => richTextCommand("createLink")} className="rounded bg-slate-700 px-3 py-1 text-sm">Link</button>
                <button type="button" onClick={() => richTextCommand("unlink")} className="rounded bg-slate-700 px-3 py-1 text-sm">Unlink</button>
              </div>
              <div ref={customRemoteEditorRef} contentEditable suppressContentEditableWarning className="min-h-[260px] rounded-b border border-t-0 border-slate-700 bg-slate-950 p-3 text-sm outline-none [&_a]:text-cyan-300 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5" dangerouslySetInnerHTML={{ __html: customRemoteHtml }} />
            </div>

            <div className="relative md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-400">Email Recipients <span className="font-normal text-slate-500">(optional)</span></label>
              <input
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                value={customRemoteRecipientQuery}
                onChange={(e) => setCustomRemoteRecipientQuery(e.target.value)}
                placeholder="Search Mission Control contacts"
              />
              {customRemoteRecipientQuery.trim() && (
                <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">
                  {contacts
                    .filter((contact) =>
                      !customRemoteRecipientIds.includes(contact.id) &&
                      contact.full_name.toLowerCase().includes(customRemoteRecipientQuery.trim().toLowerCase())
                    )
                    .slice(0, 12)
                    .map((contact) => (
                      <button
                        key={contact.id}
                        type="button"
                        onClick={() => {
                          setCustomRemoteRecipientIds((ids) => [...ids, contact.id]);
                          setCustomRemoteRecipientQuery("");
                        }}
                        className="block w-full border-b border-slate-800 p-2 text-left hover:bg-slate-800"
                      >
                        <div className="font-semibold">{contact.full_name}</div>
                        <div className="text-xs text-slate-400">{contact.email || "No email on file"}</div>
                      </button>
                    ))}
                </div>
              )}
              {customRemoteRecipientIds.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {customRemoteRecipientIds.map((contactId) => {
                    const contact = contacts.find((item) => item.id === contactId);
                    if (!contact) return null;
                    return (
                      <button
                        key={contact.id}
                        type="button"
                        onClick={() => setCustomRemoteRecipientIds((ids) => ids.filter((id) => id !== contact.id))}
                        className="rounded-full bg-violet-950 px-3 py-1 text-xs text-violet-100 hover:bg-violet-900"
                        title="Remove recipient"
                      >
                        {contact.full_name} ×
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="mt-2 text-xs text-slate-500">Selected contacts receive the shoot email when an email address is on file. Roles stay in Details.</p>
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => { setCustomRemoteOpen(false); resetCustomRemote(); }} className="rounded bg-slate-700 px-4 py-2 text-sm">Cancel</button>
            <button type="button" onClick={saveCustomRemote} className="rounded bg-violet-700 px-4 py-2 text-sm font-semibold hover:bg-violet-600">{customRemoteEditingId ? "Save Custom Remote" : "Add Custom Remote"}</button>
          </div>
        </div>
      </div>
    )}

    {whiteHouseOpen && (
      <div className="fixed inset-0 z-50 bg-black/70 p-8">
        <div className="mx-auto max-h-[90vh] max-w-3xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">White House</h2>
            <button onClick={resetWhiteHouseState}>Close</button>
          </div>

          <div className="space-y-4">
            <input
              type="date"
              className="w-full rounded border border-slate-700 bg-slate-800 p-2"
              value={specialRemoteDate}
              onChange={(e) => setSpecialRemoteDate(e.target.value)}
            />

            <select
              className="w-full rounded border border-slate-700 bg-slate-800 p-2"
              value={whCameraPosition}
              onChange={(e) =>
                setWhCameraPosition(
                  e.target.value as "WHNL Tent" | "WHWW Driveway"
                )
              }
            >
              <option value="WHNL Tent">WHNL Tent</option>
              <option value="WHWW Driveway">WHWW Driveway</option>
            </select>

            <div className="flex flex-wrap items-center gap-3 rounded border border-slate-700 bg-slate-800 p-3 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={whUseLiveU}
                  onChange={(e) => setWhUseLiveU(e.target.checked)}
                />
                Use LiveU as Primary
              </label>

              <label className="flex items-center gap-2 border-l border-slate-600 pl-3">
                <input
                  type="checkbox"
                  checked={whOverrideLiveU}
                  onChange={(e) => {
                    setWhOverrideLiveU(e.target.checked);
                    if (!e.target.checked) setWhLiveUOverride("");
                  }}
                />
                Override DC-6
              </label>
            </div>

            {whOverrideLiveU && (
              <input
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                value={whLiveUOverride}
                onChange={(e) => setWhLiveUOverride(e.target.value)}
                placeholder="LiveU override"
              />
            )}

            <div className="flex items-center justify-between border-b border-slate-700 pb-2">
              <div className="font-semibold">White House Crew</div>
              <button
                type="button"
                onClick={() => {
                  setBeatPoolManagerBeat("white_house");
                  setBeatPoolManagerOpen(true);
                }}
                className="rounded bg-slate-700 px-3 py-1 text-xs font-semibold hover:bg-slate-600"
              >
                Edit Talent / Producer / Photog List
              </button>
            </div>

            <div className="space-y-3">
              {[
                {
                  key: "reporterAm",
                  label: "Talent",
                  value: whReporterAm,
                  setValue: setWhReporterAm,
                  start: whReporterAmStart,
                  setStart: setWhReporterAmStart,
                  end: whReporterAmEnd,
                  setEnd: setWhReporterAmEnd,
                  options: withSelectedContacts(whiteHouseReporters, [whReporterAm, whReporterPm]),
                  single: Boolean(whReporterAm) && !whReporterPm,
                },
                {
                  key: "reporterPm",
                  label: "Talent PM",
                  value: whReporterPm,
                  setValue: setWhReporterPm,
                  start: whReporterPmStart,
                  setStart: setWhReporterPmStart,
                  end: whReporterPmEnd,
                  setEnd: setWhReporterPmEnd,
                  options: withSelectedContacts(whiteHouseReporters, [whReporterAm, whReporterPm]),
                  single: false,
                },
                {
                  key: "producerAm",
                  label: "Producer",
                  value: whProducerAm,
                  setValue: setWhProducerAm,
                  start: whProducerAmStart,
                  setStart: setWhProducerAmStart,
                  end: whProducerAmEnd,
                  setEnd: setWhProducerAmEnd,
                  options: withSelectedContacts(whiteHouseProducers, [whProducerAm, whProducerPm]),
                  single: Boolean(whProducerAm) && !whProducerPm,
                },
                {
                  key: "producerPm",
                  label: "Producer 2",
                  value: whProducerPm,
                  setValue: setWhProducerPm,
                  start: whProducerPmStart,
                  setStart: setWhProducerPmStart,
                  end: whProducerPmEnd,
                  setEnd: setWhProducerPmEnd,
                  options: withSelectedContacts(whiteHouseProducers, [whProducerAm, whProducerPm]),
                  single: false,
                },
              ].map((person) => {
                const isEditingHours = whEditingHoursFor === person.key;
                const useDefaultSingleHours =
                  person.single && !whCustomSingleHours[person.key];
                const shownStart = useDefaultSingleHours ? "09:00" : person.start;
                const shownEnd = useDefaultSingleHours ? "17:00" : person.end;

                return (
                  <div key={person.key} className="rounded border border-slate-700 bg-slate-800 p-3">
                    <div className="flex items-center gap-3">
                      <div className="w-24 shrink-0 text-sm font-semibold text-slate-300">{person.label}</div>
                      <select
                        className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 p-2"
                        value={person.value}
                        onChange={(e) => {
                          const nextValue = e.target.value;
                          person.setValue(nextValue);
                          if (!nextValue && whEditingHoursFor === person.key) {
                            setWhEditingHoursFor(null);
                          }
                        }}
                      >
                        <option value="">None</option>
                        {person.options.map((c) => (
                          <option key={c.id} value={c.id}>{c.full_name}</option>
                        ))}
                      </select>
                    </div>

                    {person.value && (
                      <div className="ml-[108px] mt-2">
                        {isEditingHours ? (
                          <div className="flex items-center gap-2">
                            <select
                              className="rounded border border-slate-700 bg-slate-900 p-2 text-sm"
                              value={shownStart}
                              onChange={(e) => {
                                person.setStart(e.target.value);
                                if (person.single) {
                                  setWhCustomSingleHours((current) => ({ ...current, [person.key]: true }));
                                }
                              }}
                            >
                              {timeOptions.map((t) => <option key={t} value={t}>Start {t} ET</option>)}
                            </select>
                            <select
                              className="rounded border border-slate-700 bg-slate-900 p-2 text-sm"
                              value={shownEnd}
                              onChange={(e) => {
                                person.setEnd(e.target.value);
                                if (person.single) {
                                  setWhCustomSingleHours((current) => ({ ...current, [person.key]: true }));
                                }
                              }}
                            >
                              {timeOptions.map((t) => <option key={t} value={t}>End {t} ET</option>)}
                            </select>
                            <button
                              type="button"
                              onClick={() => setWhEditingHoursFor(null)}
                              className="rounded bg-blue-600 px-3 py-2 text-xs font-semibold hover:bg-blue-500"
                            >
                              Done
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="text-xs italic text-slate-400">
                              {formatTime(shownStart)} ET - {formatTime(shownEnd)} ET{useDefaultSingleHours ? "/Lid" : ""}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (person.single && !whCustomSingleHours[person.key]) {
                                  person.setStart("09:00");
                                  person.setEnd("17:00");
                                }
                                setWhEditingHoursFor(person.key);
                              }}
                              className="rounded bg-slate-700 px-2 py-1 text-[11px] font-semibold hover:bg-slate-600"
                            >
                              Edit Hours
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {[
                { label: "Photog", value: whPhotogAm, setValue: setWhPhotogAm },
                { label: "Photog 2", value: whPhotogPm, setValue: setWhPhotogPm },
              ].map((person) => (
                <div key={person.label} className="rounded border border-slate-700 bg-slate-800 p-3">
                  <div className="flex items-center gap-3">
                    <div className="w-24 shrink-0 text-sm font-semibold text-slate-300">{person.label}</div>
                    <select
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 p-2"
                      value={person.value}
                      onChange={(e) => person.setValue(e.target.value)}
                    >
                      <option value="">None</option>
                      {withSelectedContacts(whiteHousePhotogs, [whPhotogAm, whPhotogPm]).map((c) => (
                        <option key={c.id} value={c.id}>{c.full_name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={editingAssignmentId ? saveWhiteHouseRemote : createWhiteHouseRemote}
              className="w-full rounded bg-red-700 p-2 font-bold hover:bg-red-600"
            >
              {editingAssignmentId ? "Save White House" : "Add White House"}
            </button>

            {editingAssignmentId && (
              <button
                type="button"
                onClick={deleteCurrentAssignment}
                className="w-full rounded bg-red-800 p-2 font-bold hover:bg-red-700"
              >
                {hasShootEmailBeenSent(assignments.find((a) => a.id === editingAssignmentId) || ({} as Assignment)) ? "Cancel Shoot" : "Delete"}
              </button>
            )}
          </div>
        </div>
      </div>
    )}

    {capitolOpen && (
      <div className="fixed inset-0 z-50 bg-black/70 p-8">
        <div className="mx-auto max-h-[90vh] max-w-5xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">Capitol Hill</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setBeatPoolManagerBeat("capitol_hill");
                  setBeatPoolManagerOpen(true);
                }}
                className="rounded bg-slate-700 px-3 py-1 text-xs font-semibold hover:bg-slate-600"
              >
                Edit Talent / Producer / Photog List
              </button>
              <button onClick={resetCapitolState}>Close</button>
            </div>
          </div>
<input
  type="date"
  className="rounded border border-slate-700 bg-slate-800 p-4 font-bold"
  value={specialRemoteDate}
  onChange={(e) => setSpecialRemoteDate(e.target.value)}
/>

          <div className="space-y-6">
            <div className="rounded border border-slate-700 bg-slate-800 p-4">
              <div className="mb-3 font-semibold">Talent</div>

              {(() => {
                const talentRows = [
                  { id: capitolReporterAli, setId: setCapitolReporterAli, start: capitolReporterAliStart, setStart: setCapitolReporterAliStart, end: capitolReporterAliEnd, setEnd: setCapitolReporterAliEnd, bureau: capitolReporterAliBureau, setBureau: setCapitolReporterAliBureau },
                  { id: capitolReporterKevin, setId: setCapitolReporterKevin, start: capitolReporterKevinStart, setStart: setCapitolReporterKevinStart, end: capitolReporterKevinEnd, setEnd: setCapitolReporterKevinEnd, bureau: capitolReporterKevinBureau, setBureau: setCapitolReporterKevinBureau },
                  { id: capitolReporterMychael, setId: setCapitolReporterMychael, start: capitolReporterMychaelStart, setStart: setCapitolReporterMychaelStart, end: capitolReporterMychaelEnd, setEnd: setCapitolReporterMychaelEnd, bureau: capitolReporterMychaelBureau, setBureau: setCapitolReporterMychaelBureau },
                ];
                const selectedIds = talentRows.map((row) => row.id).filter(Boolean);
                const addTalent = (contactId: string) => {
                  if (!contactId || selectedIds.includes(contactId)) return;
                  const contact = getContactById(contactId);
                  const isAli = contact?.full_name === "Ali Vitali";
                  const openRow = talentRows.find((row) => !row.id);
                  if (!openRow) return;
                  openRow.setId(contactId);
                  openRow.setStart(isAli ? "06:00" : "09:00");
                  openRow.setEnd(isAli ? "12:30" : "16:00");
                  openRow.setBureau(false);
                };
                return <>
                  <select className="mb-3 w-full rounded border border-slate-700 bg-slate-900 p-2" value="" onChange={(e) => addTalent(e.target.value)}>
                    <option value="">Add Talent</option>
                    {withSelectedContacts(capitolReporters, selectedIds).map((contact) => <option key={contact.id} value={contact.id}>{contact.full_name}</option>)}
                  </select>
                  <div className="space-y-2">
                    {talentRows.filter((row) => row.id).map((reporter) => {
                      const contact = getContactById(reporter.id);
                      return <div key={reporter.id} className="flex flex-wrap items-center gap-2 rounded bg-slate-900 p-2 text-sm">
                        <span className="min-w-40 flex-1">{contact?.full_name || "Talent"}</span>
                        <select className="rounded border border-slate-700 bg-slate-800 p-2" value={reporter.start} onChange={(e) => reporter.setStart(e.target.value)}>{timeOptions.map((time) => <option key={time} value={time}>{time} ET</option>)}</select>
                        <span className="text-slate-500">–</span>
                        <select className="rounded border border-slate-700 bg-slate-800 p-2" value={reporter.end} onChange={(e) => reporter.setEnd(e.target.value)}>{timeOptions.map((time) => <option key={time} value={time}>{time} ET</option>)}</select>
                        <label className="flex items-center gap-1 text-xs text-slate-300"><input type="checkbox" checked={reporter.bureau} onChange={(e) => reporter.setBureau(e.target.checked)} /> Bureau</label>
                        <button type="button" onClick={() => reporter.setId("")} className="text-red-300">Delete</button>
                      </div>;
                    })}
                  </div>
                </>;
              })()}
            </div>

            <div className="rounded border border-slate-700 bg-slate-800 p-4">
              <div className="mb-3 font-semibold">Producers</div>

              <select
                className="mb-3 w-full rounded border border-slate-700 bg-slate-900 p-2"
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  if (!capitolProducerIds.includes(e.target.value)) {
                    setCapitolProducerIds([
                      ...capitolProducerIds,
                      e.target.value,
                    ]);
                  }
                }}
              >
                <option value="">Add Producer</option>
                {withSelectedContacts(capitolProducers, capitolProducerIds).map((producer) => (
                  <option key={producer.id} value={producer.id}>
                    {producer.full_name}
                  </option>
                ))}
              </select>

              <div className="space-y-2">
                {capitolProducerIds.map((id) => {
                  const producer = getContactById(id);

                  return (
                    <div key={id} className="flex items-center justify-between rounded bg-slate-900 p-2 text-sm">
                      <span>{producer?.full_name || "Producer"}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCapitolProducerIds(
                            capitolProducerIds.filter(
                              (producerId) => producerId !== id
                            )
                          )
                        }
                        className="text-red-300"
                      >
                        Delete
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded border border-slate-700 bg-slate-800 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="font-semibold">Camera Positions</div>

                <button
                  type="button"
                  onClick={() =>
                    setCapitolPositions([
                      ...capitolPositions,
                      emptyCapitolPosition(),
                    ])
                  }
                  className="rounded bg-blue-700 px-3 py-1 text-sm"
                >
                  + Add Position
                </button>
              </div>

              <div className="space-y-4">
                {capitolPositions.map((position) => (
                  <div key={position.id} className="space-y-3 rounded border border-slate-700 bg-slate-900 p-4">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <select
                        className="rounded border border-slate-700 bg-slate-800 p-2"
                        value={position.position}
                        onChange={(e) =>
                          setCapitolPositions((rows) =>
                            rows.map((row) =>
                              row.id === position.id
                                ? {
                                    ...row,
                                    position:
                                      e.target.value as CapitolPositionName,
                                    useLiveU:
                                      e.target.value === "Will Rogers" ||
                                      e.target.value === "Roving Cam"
                                        ? true
                                        : row.useLiveU,
                                  }
                                : row
                            )
                          )
                        }
                      >
                        <option value="Russell Rotunda">Russell Rotunda</option>
                        <option value="Cannon Rotunda">Cannon Rotunda</option>
                        <option value="Will Rogers">Will Rogers</option>
                        <option value="Roving Cam">Roving Cam</option>
                      </select>

                      <select
                        className="rounded border border-slate-700 bg-slate-800 p-2"
                        value={position.liveReady}
                        onChange={(e) =>
                          setCapitolPositions((rows) =>
                            rows.map((row) =>
                              row.id === position.id
                                ? { ...row, liveReady: e.target.value }
                                : row
                            )
                          )
                        }
                      >
                        {timeOptions.map((t) => (
                          <option key={t} value={t}>
                            Live Ready {t} ET
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rounded bg-slate-800 p-2 text-sm text-slate-300">
                      TX Window: {capitolTxStartFromLiveReady(position.liveReady)} ET -{" "}
                      {capitolTxEndFromPosition(position)} ET
                    </div>

                    {(position.position === "Russell Rotunda" ||
                      position.position === "Cannon Rotunda") && (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={position.useLiveU}
                          onChange={(e) =>
                            setCapitolPositions((rows) =>
                              rows.map((row) =>
                                row.id === position.id
                                  ? { ...row, useLiveU: e.target.checked }
                                  : row
                              )
                            )
                          }
                        />
                        Use photog LiveU instead of Fiber
                      </label>
                    )}

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      <select
                        className="rounded border border-slate-700 bg-slate-800 p-2"
                        value={position.photogAm}
                        onChange={(e) =>
                          setCapitolPositions((rows) =>
                            rows.map((row) =>
                              row.id === position.id
                                ? { ...row, photogAm: e.target.value }
                                : row
                            )
                          )
                        }
                      >
                        <option value="">Photog / Photog AM</option>
                        {withSelectedContacts(capitolPhotogs, [position.photogAm, position.photogPm]).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.full_name}
                            {c.default_liveu ? ` — ${c.default_liveu}` : ""}
                          </option>
                        ))}
                      </select>

                      <select
                        className="rounded border border-slate-700 bg-slate-800 p-2"
                        value={position.photogPm}
                        onChange={(e) =>
                          setCapitolPositions((rows) =>
                            rows.map((row) =>
                              row.id === position.id
                                ? { ...row, photogPm: e.target.value }
                                : row
                            )
                          )
                        }
                      >
                        <option value="">Photog PM optional</option>
                        {withSelectedContacts(capitolPhotogs, [position.photogAm, position.photogPm]).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.full_name}
                            {c.default_liveu ? ` — ${c.default_liveu}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setCapitolPositions((rows) =>
                          rows.filter((row) => row.id !== position.id)
                        )
                      }
                      className="text-sm text-red-300"
                    >
                      Remove position
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={
                editingAssignmentId
                  ? saveCapitolHillRemote
                  : createCapitolHillRemote
              }
              className="w-full rounded bg-red-700 p-2 font-bold hover:bg-red-600"
            >
              {editingAssignmentId
                ? "Save Capitol Hill"
                : "Add Capitol Hill"}
            </button>
            {editingAssignmentId && (
  <button
    type="button"
    onClick={deleteCurrentAssignment}
    className="w-full rounded bg-red-800 p-2 font-bold hover:bg-red-700"
  >
    {hasShootEmailBeenSent(assignments.find((a) => a.id === editingAssignmentId) || ({} as Assignment)) ? "Cancel Shoot" : "Delete"}
  </button>
)}
          </div>
        </div>
      </div>
    )}




{manageUsersOpen && userType === "admin" && (
  <div className="fixed inset-0 z-[80] overflow-y-auto bg-black/70 p-3 md:p-8">
    <div className="mx-auto max-h-[94vh] max-w-5xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-4 md:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Admin</h2>
        </div>
        <div className="flex gap-2">
          {adminSection !== "home" && (
            <button type="button" onClick={() => setAdminSection("home")} className="rounded bg-slate-700 px-3 py-1 text-sm hover:bg-slate-600">Back</button>
          )}
          <button type="button" onClick={() => setManageUsersOpen(false)} className="rounded bg-slate-700 px-3 py-1 text-sm hover:bg-slate-600">Close</button>
        </div>
      </div>

      {adminSection === "home" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <button
            type="button"
            onClick={() => { setManageUsersOpen(false); openNativeCrewRequest(); }}
            className="rounded-xl border border-cyan-800 bg-slate-950 p-6 text-left transition hover:border-cyan-500 hover:bg-slate-800"
          >
            <div className="text-lg font-bold text-cyan-200">+ Crew Request</div>
            <div className="mt-2 text-sm text-slate-400">File a Mission Control-native crew request.</div>
          </button>
          <button
            type="button"
            onClick={async () => { setAdminSection("users"); await loadManagedUsers(); }}
            className="rounded-xl border border-cyan-800 bg-slate-950 p-6 text-left transition hover:border-cyan-500 hover:bg-slate-800"
          >
            <div className="text-lg font-bold text-cyan-200">Mission Control Users</div>
            <div className="mt-2 text-sm text-slate-400">Add or delete logins and change Admin, Logistics, or Desk access.</div>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection("personnel")}
            className="rounded-xl border border-emerald-800 bg-slate-950 p-6 text-left transition hover:border-emerald-500 hover:bg-slate-800"
          >
            <div className="text-lg font-bold text-emerald-200">Personnel Editing</div>
            <div className="mt-2 text-sm text-slate-400">Add, edit, or delete talent, producers, staff photogs, and freelancers.</div>
          </button>
          <button
            type="button"
            onClick={async () => { setAdminSection("client_comms"); await loadClientCommsRecipients(); }}
            className="rounded-xl border border-blue-800 bg-slate-950 p-6 text-left transition hover:border-blue-500 hover:bg-slate-800"
          >
            <div className="text-lg font-bold text-blue-200">Client Comms</div>
            <div className="mt-2 text-sm text-slate-400">Maintain direct email lists for each client or show.</div>
          </button>
          <button
            type="button"
            onClick={() => setAdminSection("reports")}
            className="rounded-xl border border-violet-800 bg-slate-950 p-6 text-left transition hover:border-violet-500 hover:bg-slate-800"
          >
            <div className="text-lg font-bold text-violet-200">Reports</div>
            <div className="mt-2 text-sm text-slate-400">Generate staffing and freelance-cost reports for any date range.</div>
          </button>
        </div>
      )}

      {adminSection === "client_comms" && (
        <div className="rounded-lg border border-blue-800 bg-slate-950 p-4">
          <div className="mb-1 font-semibold">Client Comms</div>
          <div className="mb-3 grid gap-2 md:grid-cols-[220px_1fr_1fr_auto]">
            <select value={clientCommsClient} onChange={(e) => setClientCommsClient(e.target.value as AssignmentClient)} className="rounded border border-slate-700 bg-slate-900 p-2">
              {CLIENT_OPTIONS.map((client) => <option key={client} value={client}>{client}</option>)}
            </select>
            <input value={clientCommsName} onChange={(e) => setClientCommsName(e.target.value)} placeholder="Name (optional)" className="rounded border border-slate-700 bg-slate-900 p-2" />
            <input value={clientCommsEmail} onChange={(e) => setClientCommsEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addClientCommsRecipient(); } }} placeholder="first.last@versantmedia.com" className="rounded border border-slate-700 bg-slate-900 p-2" />
            <button type="button" onClick={addClientCommsRecipient} className="rounded bg-blue-700 px-4 py-2 font-semibold hover:bg-blue-600">Add</button>
          </div>
          <div className="max-h-[55vh] overflow-y-auto rounded border border-slate-800">
            {clientCommsRecipients.filter((recipient) => recipient.client === clientCommsClient).map((recipient) => (
              <div key={recipient.id} className="flex items-center justify-between gap-3 border-b border-slate-800 px-3 py-2">
                <span className="min-w-0"><span className="block font-medium">{recipient.display_name || recipient.email}</span><span className="block truncate text-xs text-slate-400">{recipient.email}</span></span>
                <button type="button" onClick={() => removeClientCommsRecipient(recipient.id)} className="text-sm text-red-300 hover:text-red-200">Remove</button>
              </div>
            ))}
            {clientCommsRecipients.filter((recipient) => recipient.client === clientCommsClient).length === 0 && <div className="p-3 text-sm text-slate-400">No Client Comms recipients added yet.</div>}
          </div>
        </div>
      )}

      {adminSection === "users" && (
        <div className="rounded-lg border border-cyan-800 bg-slate-950 p-4">
          <div className="mb-3 font-semibold">Mission Control Users</div>
          <div className="mb-4 grid grid-cols-1 gap-2 md:grid-cols-[1fr_1.4fr_190px_auto]">
            <input type="text" value={newUserName} onChange={(e) => setNewUserName(e.target.value)} placeholder="Name" className="rounded border border-slate-600 bg-slate-900 p-2 text-sm" />
            <input type="email" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} placeholder="name@versantmedia.com" className="rounded border border-slate-600 bg-slate-900 p-2 text-sm" />
            <select value={newUserType} onChange={(e) => setNewUserType(e.target.value as MissionControlUserType)} className="rounded border border-slate-600 bg-slate-900 p-2 text-sm">
              <option value="desk">Desk View</option>
              <option value="logistics">Logistics View</option>
              <option value="admin">Admin</option>
            </select>
            <button type="button" onClick={addMissionControlUser} disabled={addingUser} className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold hover:bg-emerald-600 disabled:opacity-50">{addingUser ? "Sending..." : "Add User"}</button>
          </div>

          {manageUsersLoading ? (
            <div className="py-6 text-center text-sm text-slate-400">Loading users...</div>
          ) : (
            <div className="space-y-2">
              {managedUsers.map((row) => (
                <div key={row.user_id} className="grid grid-cols-1 items-center gap-2 rounded border border-slate-700 bg-slate-800 p-3 md:grid-cols-[1fr_220px_auto]">
                  {editingManagedUserId === row.user_id ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input type="text" value={editingManagedUserName} onChange={(e) => setEditingManagedUserName(e.target.value)} placeholder="Name" className="rounded border border-slate-600 bg-slate-900 p-2 text-sm" />
                      <input type="email" value={editingManagedUserEmail} onChange={(e) => setEditingManagedUserEmail(e.target.value)} placeholder="name@versantmedia.com" className="rounded border border-slate-600 bg-slate-900 p-2 text-sm" />
                    </div>
                  ) : (
                    <div>
                      <div className="font-semibold">{row.display_name || row.email.split("@")[0]}</div>
                      <div className="text-xs text-slate-400">{row.email}</div>
                    </div>
                  )}
                  <select value={row.user_type} onChange={(e) => setManagedUserType(row.user_id, e.target.value as MissionControlUserType)} className="rounded border border-slate-600 bg-slate-900 p-2 text-sm">
                    <option value="admin">Admin</option>
                    <option value="logistics">Logistics View</option>
                    <option value="desk">Desk View</option>
                  </select>
                  <div className="flex flex-wrap gap-2">
                    {editingManagedUserId === row.user_id ? <>
                      <button type="button" onClick={() => saveManagedUserDetails(row)} disabled={savingManagedUser} className="rounded bg-emerald-700 px-3 py-2 text-xs font-semibold hover:bg-emerald-600 disabled:opacity-50">{savingManagedUser ? "Saving…" : "Save"}</button>
                      <button type="button" onClick={() => setEditingManagedUserId(null)} disabled={savingManagedUser} className="rounded bg-slate-600 px-3 py-2 text-xs font-semibold hover:bg-slate-500 disabled:opacity-50">Cancel</button>
                    </> : <button type="button" onClick={() => startEditingManagedUser(row)} className="rounded bg-slate-600 px-3 py-2 text-xs font-semibold hover:bg-slate-500">Edit</button>}
                    <button type="button" onClick={() => deleteMissionControlUser(row)} disabled={row.user_id === session?.user?.id || savingManagedUser} className="rounded bg-red-900 px-3 py-2 text-xs font-semibold hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-40">Delete User</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {adminSection === "personnel" && (
        <div className="rounded-lg border border-emerald-800 bg-slate-950 p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">Personnel Editing</div>
              <div className="text-xs text-slate-500">Select a person to edit their master Mission Control contact card.</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded bg-violet-800 px-3 py-2 text-xs font-semibold hover:bg-violet-700">
                {freelancerImporting ? "Importing…" : "Import Freelancer Intake CSV"}
                <input type="file" accept=".csv,text/csv" className="hidden" disabled={freelancerImporting} onChange={async (event) => { const file = event.target.files?.[0]; if (file) await importFreelancerIntakeCsv(file); event.currentTarget.value = ""; }} />
              </label>
              <button type="button" onClick={() => openNewContactEditor("reporter", "staff")} className="rounded bg-cyan-800 px-3 py-2 text-xs font-semibold">+ Talent</button>
              <button type="button" onClick={() => openNewContactEditor("producer", "staff")} className="rounded bg-cyan-800 px-3 py-2 text-xs font-semibold">+ Producer</button>
              <button type="button" onClick={() => openNewContactEditor("photog", "staff")} className="rounded bg-cyan-800 px-3 py-2 text-xs font-semibold">+ Staff Photog</button>
              <button type="button" onClick={() => openNewContactEditor("photog", "freelance")} className="rounded bg-emerald-800 px-3 py-2 text-xs font-semibold">+ Freelancer Photog</button>
              <button type="button" onClick={() => openNewContactEditor("audio", "freelance")} className="rounded bg-emerald-800 px-3 py-2 text-xs font-semibold">+ Freelancer Audio</button>
            </div>
          </div>

          <input
            type="text"
            value={personnelSearch}
            onChange={(e) => setPersonnelSearch(e.target.value)}
            placeholder="Search personnel..."
            className="mb-4 w-full rounded border border-slate-700 bg-slate-900 p-2 text-sm"
          />

          {[
            { title: "Talent", rows: contacts.filter((c) => c.role_type === "reporter") },
            { title: "Producers", rows: contacts.filter((c) => (c.role_type === "producer" || c.role_type === "producer_photog") && c.staff_or_freelance !== "freelance") },
            { title: "Staff Photogs", rows: contacts.filter((c) => (c.role_type === "photog" || c.role_type === "producer_photog") && c.staff_or_freelance === "staff") },
            { title: "Freelance Photogs", rows: contacts.filter((c) => c.staff_or_freelance === "freelance" && (c.role_type === "photog" || c.role_type === "producer_photog")) },
            { title: "Freelance Audio", rows: contacts.filter((c) => c.staff_or_freelance === "freelance" && c.role_type === "audio") },
          ].map((section) => ({ ...section, rows: section.rows.filter((c) => !personnelSearch.trim() || c.full_name.toLowerCase().includes(personnelSearch.trim().toLowerCase()) || (c.email || "").toLowerCase().includes(personnelSearch.trim().toLowerCase())) })).filter((section) => section.rows.length > 0).map((section) => (
            <div key={section.title} className="mb-4 last:mb-0">
              <div className="mb-2 text-sm font-bold text-slate-300">{section.title} <span className="font-normal text-slate-500">({section.rows.length})</span></div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {[...section.rows].sort((a, b) => a.full_name.localeCompare(b.full_name)).map((contact) => {
                  const role = contact.role_type === "reporter" ? "reporter" : contact.role_type === "audio" ? "audio" : contact.role_type === "producer" ? "producer" : contact.role_type === "producer_photog" && contact.staff_or_freelance !== "freelance" ? "producer" : "photog";
                  return (
                    <button key={`${section.title}-${contact.id}`} type="button" onClick={() => openContactEditor(contact, role as "reporter" | "producer" | "photog" | "audio")} className="rounded border border-slate-700 bg-slate-900 p-3 text-left hover:bg-slate-800">
                      <div className="font-semibold">{contact.full_name}</div>
                      <div className="mt-1 text-xs text-slate-400">{[contact.phone, contact.email, contact.default_liveu].filter(Boolean).join(" | ") || "No contact details"}</div>
                      {contact.staff_or_freelance === "freelance" && (
                        <div className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                          Freelance {contact.role_type === "photog" ? "Photog" : contact.role_type === "audio" ? "Audio" : contact.role_type}
                          {contact.has_liveu ? " • LiveU" : ""}{contact.has_drone ? " • Drone" : ""}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {adminSection === "reports" && (
        <div className="rounded-lg border border-violet-800 bg-slate-950 p-4">
          <div className="mb-4">
            <div className="font-semibold">Newsgathering Logistics Report</div>
            <div className="text-xs text-slate-500">Print-ready staffing, coverage, utilization, and estimated freelance spend. T&amp;E is excluded.</div>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto_auto]">
            <input type="date" value={reportStartDate} onChange={(e) => setReportStartDate(e.target.value)} className="rounded border border-slate-700 bg-slate-900 p-2" />
            <input type="date" value={reportEndDate} onChange={(e) => setReportEndDate(e.target.value)} className="rounded border border-slate-700 bg-slate-900 p-2" />
            <button
              type="button"
              onClick={downloadReportSpreadsheet}
              className="rounded bg-emerald-700 px-4 py-2 font-semibold hover:bg-emerald-600"
            >
              Download Excel
            </button>
            <button
              type="button"
              onClick={() => {
                const start = reportStartDate || "0000-01-01";
                const end = reportEndDate || "9999-12-31";
                const reportAssignments = assignments.filter((a) => {
                  const d = a.coverage_date || a.start_date || "";
                  return d >= start && d <= end && a.status === "fulfilled";
                });

                const escapeHtml = (value: unknown) =>
                  String(value ?? "")
                    .replace(/&/g, "&amp;")
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;")
                    .replace(/"/g, "&quot;")
                    .replace(/'/g, "&#039;");

                const fullStateToAbbr: Record<string, string> = {
                  alabama:"AL", alaska:"AK", arizona:"AZ", arkansas:"AR", california:"CA", colorado:"CO", connecticut:"CT", delaware:"DE", florida:"FL", georgia:"GA", hawaii:"HI", idaho:"ID", illinois:"IL", indiana:"IN", iowa:"IA", kansas:"KS", kentucky:"KY", louisiana:"LA", maine:"ME", maryland:"MD", massachusetts:"MA", michigan:"MI", minnesota:"MN", mississippi:"MS", missouri:"MO", montana:"MT", nebraska:"NE", nevada:"NV", "new hampshire":"NH", "new jersey":"NJ", "new mexico":"NM", "new york":"NY", "north carolina":"NC", "north dakota":"ND", ohio:"OH", oklahoma:"OK", oregon:"OR", pennsylvania:"PA", "rhode island":"RI", "south carolina":"SC", "south dakota":"SD", tennessee:"TN", texas:"TX", utah:"UT", vermont:"VT", virginia:"VA", washington:"WA", "west virginia":"WV", wisconsin:"WI", wyoming:"WY", "district of columbia":"DC"
                };
                const validStateCodes = new Set(Object.values(fullStateToAbbr));
                const normalizeState = (a: Assignment) => {
                  const raw = String(a.state || "").trim();
                  if (validStateCodes.has(raw.toUpperCase())) return raw.toUpperCase();
                  if (fullStateToAbbr[raw.toLowerCase()]) return fullStateToAbbr[raw.toLowerCase()];
                  const location = `${a.location_label || ""} ${a.city || ""} ${a.state || ""}`;
                  const codeMatch = location.match(/(?:,|\s)([A-Z]{2})(?:\b|$)/);
                  if (codeMatch && validStateCodes.has(codeMatch[1])) return codeMatch[1];
                  const lower = location.toLowerCase();
                  const fullName = Object.keys(fullStateToAbbr).find((name) => lower.includes(name));
                  return fullName ? fullStateToAbbr[fullName] : "";
                };

                type FreelanceReportRow = {
                  key: string;
                  name: string;
                  role: string;
                  location: string;
                  title: string;
                  date: string;
                  labor: number;
                  camera: number;
                  liveu: number;
                  drone: number;
                  total: number;
                };

                const freelancerRows: FreelanceReportRow[] = [];
                const seenFreelance = new Set<string>();
                const seenStaffPhotog = new Set<string>();
                const staffPhotogDays: Record<string, number> = {};
                const staffPhotogStories: Record<string, Record<string, number>> = {};
                const talentStories: Record<string, Record<string, number>> = {};
                const producerStories: Record<string, Record<string, number>> = {};
                const stateCoverage: Record<string, number> = {};
                const coverageTypeCounts = { live: 0, gathering: 0, hfr: 0, other: 0 };

                reportAssignments.forEach((a) => {
                  const stateCode = normalizeState(a);
                  if (stateCode) stateCoverage[stateCode] = (stateCoverage[stateCode] || 0) + 1;

                  if (a.assignment_day_type === "live") coverageTypeCounts.live += 1;
                  else if (a.assignment_day_type === "newsgathering" && a.newsgathering_label === "hfr") coverageTypeCounts.hfr += 1;
                  else if (a.assignment_day_type === "newsgathering") coverageTypeCounts.gathering += 1;
                  else coverageTypeCounts.other += 1;

                  (a.assignment_personnel || []).forEach((p) => {
                    const c = p.contacts;
                    if (!c || !c.full_name || c.full_name.trim().toLowerCase() === "n/a") return;
                    const coverageDates = normalizedCoverageDates(p.coverage_dates);
                    const assignmentDate = a.coverage_date || a.start_date || "";
                    // Grouped shoots copy personnel to each daily assignment;
                    // reports must count a freelancer only on dates they cover.
                    if (coverageDates.length && assignmentDate && !coverageDates.includes(assignmentDate)) return;
                    const title = a.title || "Untitled";
                    const location = a.location_label || [a.city, a.state].filter(Boolean).join(", ") || "—";
                    const assignmentKey = a.id || `${a.coverage_date || ""}-${title}`;
                    const personKey = c.id || p.contact_id || c.email || c.full_name;

                    if (c.staff_or_freelance === "freelance" && (p.role === "photog" || p.role === "audio")) {
                      const dedupeKey = `${assignmentKey}|${personKey}|${p.role}`;
                      if (!seenFreelance.has(dedupeKey)) {
                        seenFreelance.add(dedupeKey);
                        const labor = p.role === "photog" ? FREELANCE_RATES.photogLaborDay : FREELANCE_RATES.audioLaborDay;
                        const camera =
                          p.role === "photog" &&
                          (p.freelancer_gear_used === true || p.freelancer_gear_used == null)
                            ? FREELANCE_RATES.cameraPackageDay
                            : 0;
                        const transmission = (a.transmission_details || "").toLowerCase();
                        const legacyLiveUUsed =
                          p.role === "photog" &&
                          c.has_liveu &&
                          c.default_liveu &&
                          transmission.includes(c.default_liveu.toLowerCase());
                        const liveu =
                          p.freelancer_liveu_used === true ||
                          (p.freelancer_liveu_used == null && legacyLiveUUsed)
                            ? FREELANCE_RATES.liveUDay
                            : 0;
                        const drone =
                          p.freelancer_drone_used === true
                            ? FREELANCE_RATES.droneDay
                            : 0;
                        freelancerRows.push({
                          key: dedupeKey,
                          name: c.full_name,
                          role: p.role === "photog" ? "Photog" : "Audio",
                          location,
                          title,
                          date: a.coverage_date || "",
                          labor,
                          camera,
                          liveu,
                          drone,
                          total: labor + camera + liveu + drone,
                        });
                      }
                    }

                    const isInzamamContributor = c.full_name.trim().toLowerCase().includes("inzamam");

                    if (c.staff_or_freelance === "staff" && p.role === "photog" && !isInzamamContributor) {
                      const dedupeKey = `${assignmentKey}|${personKey}`;
                      if (!seenStaffPhotog.has(dedupeKey)) {
                        seenStaffPhotog.add(dedupeKey);
                        staffPhotogDays[c.full_name] = (staffPhotogDays[c.full_name] || 0) + 1;
                        staffPhotogStories[c.full_name] ||= {};
                        staffPhotogStories[c.full_name][title] = (staffPhotogStories[c.full_name][title] || 0) + 1;
                      }
                    }

                    if (p.role === "reporter" || p.role === "reporter_producer") {
                      talentStories[c.full_name] ||= {};
                      talentStories[c.full_name][title] = (talentStories[c.full_name][title] || 0) + 1;
                    }
                    if ((p.role === "producer" || p.role === "reporter_producer") && !isInzamamContributor) {
                      producerStories[c.full_name] ||= {};
                      producerStories[c.full_name][title] = (producerStories[c.full_name][title] || 0) + 1;
                    }
                  });
                });

                const shootGroups = new Map<string, Assignment[]>();
                reportAssignments.forEach((a) => {
                  const shootKey = a.crew_request_group_id || a.id;
                  const group = shootGroups.get(shootKey) || [];
                  group.push(a);
                  shootGroups.set(shootKey, group);
                });
                const uniqueShoots = shootGroups.size;
                const freelancerPhotogDays = freelancerRows.filter((r) => r.role === "Photog").length;
                const freelancerAudioDays = freelancerRows.filter((r) => r.role === "Audio").length;
                const staffPhotogTotalDays = Object.values(staffPhotogDays).reduce((sum, days) => sum + days, 0);

                const coverageShootCounts = { live: 0, newsgathering: 0 };
                const clientShootCounts: Record<string, number> = {};
                shootGroups.forEach((group) => {
                  const first = group[0];
                  const isNewsgathering = group.some((a) => a.assignment_day_type === "newsgathering");
                  if (isNewsgathering) coverageShootCounts.newsgathering += 1;
                  else coverageShootCounts.live += 1;
                  const client = String(first?.client || "MS NOW").trim() || "MS NOW";
                  clientShootCounts[client] = (clientShootCounts[client] || 0) + 1;
                });

                const costParts = {
                  "Camera labor": freelancerRows.filter((r) => r.role === "Photog").reduce((sum, r) => sum + r.labor, 0),
                  "Audio labor": freelancerRows.filter((r) => r.role === "Audio").reduce((sum, r) => sum + r.labor, 0),
                  "Camera rental": freelancerRows.reduce((sum, r) => sum + r.camera, 0),
                  "LiveU rental": freelancerRows.reduce((sum, r) => sum + r.liveu, 0),
                  "Drone rental": freelancerRows.reduce((sum, r) => sum + r.drone, 0),
                };
                const freelancerTotal = Object.values(costParts).reduce((sum, value) => sum + value, 0);

                const colorPalette = ["#2546F4", "#FF4438", "#101B38", "#6076FF", "#FF8A80", "#9AA8FF"];
                const donut = (title: string, values: { label: string; value: number }[], centerText = "") => {
                  const filtered = values.filter((item) => item.value > 0);
                  const total = filtered.reduce((sum, item) => sum + item.value, 0);
                  if (!total) return `<div class="chart-card"><div class="chart-title">${escapeHtml(title)}</div><div class="empty-chart">No data</div></div>`;
                  let cursor = 0;
                  const stops = filtered.map((item, index) => {
                    const startPct = cursor;
                    const endPct = cursor + (item.value / total) * 100;
                    cursor = endPct;
                    return `${colorPalette[index % colorPalette.length]} ${startPct.toFixed(2)}% ${endPct.toFixed(2)}%`;
                  }).join(",");
                  const legend = filtered.map((item, index) => `<div class="legend-row"><span class="legend-swatch" style="background:${colorPalette[index % colorPalette.length]}"></span><span>${escapeHtml(item.label)}</span><b>${item.value.toLocaleString()}</b></div>`).join("");
                  return `<div class="chart-card"><div class="chart-title">${escapeHtml(title)}</div><div class="chart-wrap"><div class="donut" style="background:conic-gradient(${stops})"><div class="donut-hole">${escapeHtml(centerText || total.toLocaleString())}</div></div><div class="legend">${legend}</div></div></div>`;
                };

                const clientRows = Object.entries(clientShootCounts).sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]));
                const maxClientShoots = Math.max(1, ...clientRows.map(([,count]) => count));
                const clientBars = clientRows.map(([client,count], index) => `<div class="client-row"><div class="client-label">${escapeHtml(client)}</div><div class="client-track"><div class="client-fill ${index === 0 ? "primary" : "secondary"}" style="width:${Math.max(3,(count/maxClientShoots)*100)}%"></div></div><b>${count}</b></div>`).join("") || `<div class="empty-state">No client data.</div>`;

                const freelancerSummary: Record<string, { role: string; days: number; cost: number; assignments: Record<string, number> }> = {};
                freelancerRows.forEach((r) => {
                  const key = `${r.name}|${r.role}`;
                  freelancerSummary[key] ||= { role: r.role, days: 0, cost: 0, assignments: {} };
                  freelancerSummary[key].days += 1;
                  freelancerSummary[key].cost += r.total;
                  freelancerSummary[key].assignments[r.title] = (freelancerSummary[key].assignments[r.title] || 0) + 1;
                });

                const storyTotal = (stories: Record<string, number>) => Object.values(stories).reduce((sum, days) => sum + days, 0);
                const storyList = (stories: Record<string, number>) => Object.entries(stories)
                  .sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]))
                  .map(([slug, days]) => `${escapeHtml(slug)}${days > 1 ? ` <b>${days}x</b>` : ""}`)
                  .join(` <span class="story-sep">·</span> `);

                const peopleCards = (groups: Record<string, Record<string, number>>, emptyText: string) => {
                  const rows = Object.entries(groups).sort((a,b) => storyTotal(b[1]) - storyTotal(a[1]) || a[0].localeCompare(b[0]));
                  if (!rows.length) return `<div class="empty-state">${escapeHtml(emptyText)}</div>`;
                  return rows.map(([name, stories]) => `<div class="person-row"><div class="person-name">${escapeHtml(name)}</div><div class="story-list">${storyList(stories)}</div></div>`).join("");
                };

                const freelancerSummaryRows = Object.entries(freelancerSummary)
                  .sort((a,b) => b[1].days - a[1].days || b[1].cost - a[1].cost || a[0].localeCompare(b[0]))
                  .map(([key, summary]) => {
                    const name = key.split("|")[0];
                    const assignments = Object.entries(summary.assignments)
                      .sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]))
                      .map(([slug,count]) => `${escapeHtml(slug)}${count > 1 ? ` <b>${count}x</b>` : ""}`)
                      .join(` <span class="story-sep">·</span> `);
                    return `<div class="freelancer-summary-row"><div class="freelancer-name"><b>${escapeHtml(name)}</b><span>${summary.role}</span></div><div class="days-number">${summary.days}</div><div class="freelancer-assignments story-list">${assignments || "—"}</div><div class="money">$${summary.cost.toLocaleString()}</div></div>`;
                  }).join("") || `<div class="empty-state">No freelance hires in range.</div>`;

                const freelancerDetailRows = [...freelancerRows]
                  .sort((a,b) => a.name.localeCompare(b.name) || a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
                  .map((r) => `<tr><td>${escapeHtml(r.date)}</td><td><b>${escapeHtml(r.name)}</b></td><td>${escapeHtml(r.role)}</td><td>${escapeHtml(r.title)}</td><td>${escapeHtml(r.location)}</td><td class="money">$${r.total.toLocaleString()}</td></tr>`).join("");

                const staffRows = Object.entries(staffPhotogDays)
                  .sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]))
                  .map(([name,days]) => {
                    const assignments = storyList(staffPhotogStories[name] || {});
                    return `<div class="staff-row"><div class="staff-name">${escapeHtml(name)}</div><div class="staff-days">${days}</div><div class="staff-regions story-list">${assignments || "—"}</div></div>`;
                  }).join("") || `<div class="empty-state">No staff photog assignments in range.</div>`;

                const formatReportDate = (value: string) => {
                  if (!value) return "";
                  const d = new Date(`${value}T12:00:00`);
                  if (Number.isNaN(d.getTime())) return value;
                  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
                };
                const rangeLabel = `${reportStartDate ? formatReportDate(reportStartDate) : "All dates"} – ${reportEndDate ? formatReportDate(reportEndDate) : "Present"}`;
                const reportFileName = `MS NOW Newsgathering Logistics Report - ${rangeLabel}`;
                const popup = window.open("", "_blank", "width=1200,height=900");
                if (!popup) return;
                const mapDataJson = JSON.stringify(stateCoverage);
                popup.document.write(`<!doctype html><html><head><title>${escapeHtml(reportFileName)}</title><style>
                  @page{size:letter portrait;margin:12mm 13mm}
                  *{box-sizing:border-box}html,body{margin:0;padding:0;color:#101b38;font-family:Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
                  html{background:#dfe3ea}body{background:#dfe3ea;font-size:11px}.print{position:fixed;z-index:99;right:18px;top:18px;background:#2546f4;color:#fff;border:0;border-radius:8px;padding:10px 16px;font-size:12px;font-weight:800;box-shadow:0 4px 14px #0003;cursor:pointer}
                  .page{width:216mm;min-height:279.4mm;margin:10px auto;background:#fff;padding:12mm 13mm;overflow:hidden}.cover-page{break-after:page;page-break-after:always}.section-page{break-before:page;page-break-before:always}
                  .hero{background:#2546f4;color:#fff;border-radius:14px;padding:19px 22px;margin-bottom:10px}.hero h1{font-size:25px;line-height:1.06;margin:0 0 7px;font-weight:900;letter-spacing:-.01em}.hero .range{font-size:15px;font-weight:800;color:#fff}
                  .metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:7px}.metric{border:1px solid #cfd8ff;border-top:4px solid #2546f4;border-radius:10px;padding:10px 11px;background:#fff}.metric:nth-child(3){border-top-color:#ff4438}.metric span{display:block;font-size:8.5px;text-transform:uppercase;letter-spacing:.08em;color:#526492;margin-bottom:4px}.metric b{font-size:21px;line-height:1;color:#101b38}.metric-disclaimer{display:block;font-size:6.5px;line-height:1.15;color:#6b789d;font-weight:500;margin-top:4px;max-width:150px}.note{font-size:8.5px;color:#526492;margin:2px 0 8px}
                  .charts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:8px}.chart-card{border:1px solid #cfd8ff;border-radius:10px;padding:10px;min-height:145px;background:#fff}.chart-title{font-size:10.5px;font-weight:900;margin-bottom:8px;color:#101b38}.chart-wrap{display:flex;align-items:center;gap:10px}.donut{width:88px;height:88px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:0 0 88px}.donut-hole{width:53px;height:53px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font-size:10px;font-weight:900;padding:3px;color:#101b38}.legend{flex:1;min-width:0}.legend-row{display:grid;grid-template-columns:9px minmax(0,1fr) auto;gap:5px;align-items:center;font-size:8.2px;margin:4px 0}.legend-swatch{width:9px;height:9px;border-radius:2px}.legend-row b{font-size:8.2px}
                  .map-client-grid{display:grid;grid-template-columns:1fr;gap:8px}.map-card,.client-card{border:1px solid #cfd8ff;border-radius:10px;padding:10px;background:#fff}.map-head,.client-head{display:flex;justify-content:space-between;align-items:end;margin-bottom:6px}.map-head b,.client-head b{font-size:10.5px}.client-head span{font-size:8px;color:#526492}.us-map{width:100%;height:250px;display:block;overflow:hidden}.us-map svg{display:block;width:100%;height:100%}.client-bars{display:flex;flex-direction:column;gap:6px}.client-row{display:grid;grid-template-columns:135px minmax(0,1fr) 42px;gap:8px;align-items:center;font-size:9px}.client-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.client-track{height:10px;background:#edf0ff;border-radius:99px;overflow:hidden}.client-fill{height:100%;border-radius:99px}.client-fill.primary{background:#2546f4}.client-fill.secondary{background:#ff4438}.client-row b{text-align:right;font-size:9px}
                  .empty-chart,.empty-state{padding:16px;border:1px dashed #c7d2fe;border-radius:9px;text-align:center;color:#526492}.section-head{display:flex;align-items:flex-end;justify-content:flex-start;border-bottom:3px solid #2546f4;padding-bottom:7px;margin-bottom:10px}.section-head h2{font-size:21px;margin:0;color:#101b38}.section-head span{color:#526492;font-size:8.5px}.section-kicker{text-transform:uppercase;letter-spacing:.14em;font-size:7.5px;color:#ff4438;margin-bottom:3px;font-weight:900}
                  .list-head{display:grid;grid-template-columns:160px 80px minmax(0,1fr) 80px;gap:10px;padding:0 4px 6px;border-bottom:2px solid #dbe2ff;color:#526492;font-size:7.5px;font-weight:900;text-transform:uppercase;letter-spacing:.05em}.list-head div:last-child{text-align:right}.freelancer-summary-row{display:grid;grid-template-columns:160px 80px minmax(0,1fr) 80px;gap:10px;align-items:start;border-bottom:1px solid #e4e8ff;padding:8px 4px;break-inside:avoid}.freelancer-name b{font-size:10px;font-weight:900}.freelancer-name span{display:block;color:#526492;font-size:7px;margin-top:1px}.days-number{font-size:10.5px;font-weight:900;color:#2546f4}.freelancer-assignments{font-size:9px;color:#26375f;line-height:1.45}.money{text-align:right;font-variant-numeric:tabular-nums;font-weight:900;font-size:9px}.detail-title{font-size:9px;font-weight:800;margin:12px 0 4px;color:#2546f4}table{width:100%;border-collapse:collapse;font-size:7.8px;line-height:1.25;table-layout:fixed}th{background:#eef1ff;color:#435580;text-transform:uppercase;letter-spacing:.04em;font-size:6.7px}th,td{text-align:left;vertical-align:top;border-bottom:1px solid #e4e8ff;padding:4px;overflow-wrap:anywhere}th:nth-child(1),td:nth-child(1){width:68px}th:nth-child(2),td:nth-child(2){width:105px}th:nth-child(3),td:nth-child(3){width:48px}th:nth-child(6),td:nth-child(6){width:65px}
                  .staff-head{display:grid;grid-template-columns:160px 80px minmax(0,1fr);gap:10px;padding:0 4px 6px;border-bottom:2px solid #dbe2ff;color:#526492;font-size:7.5px;font-weight:900;text-transform:uppercase;letter-spacing:.05em}.staff-row{display:grid;grid-template-columns:160px 80px minmax(0,1fr);gap:10px;align-items:start;padding:8px 4px;border-bottom:1px solid #e4e8ff}.staff-name{font-weight:900;font-size:10px}.staff-days{font-size:10.5px;color:#2546f4;font-weight:900}.staff-regions{font-size:9px;color:#26375f;line-height:1.35}.person-row{display:grid;grid-template-columns:150px minmax(0,1fr);gap:12px;padding:8px 4px;border-bottom:1px solid #e4e8ff;align-items:start;break-inside:avoid}.person-name{font-weight:900;font-size:10px}.person-name span{display:block;color:#526492;font-size:7.5px;font-weight:400;margin-top:2px}.story-list{font-size:9px;color:#26375f;line-height:1.45}.story-list b{color:#2546f4;font-weight:900}.story-sep{color:#9aa8c9;margin:0 2px}.footer-note{margin-top:8px;color:#526492;font-size:7.5px}
                  @media print{html,body{background:#fff!important}.print{display:none!important}.page{width:auto;min-height:0;margin:0!important;padding:0;overflow:visible}.section-page{break-before:page;page-break-before:always}.cover-page{break-after:page;page-break-after:always}.freelancer-summary-row,.staff-row,.person-row,tr{break-inside:avoid;page-break-inside:avoid}.us-map svg{display:block!important;width:100%!important;height:100%!important}}
                </style></head><body>
                  <button class="print" onclick="if(window.__missionControlMapReady){window.print()}else{alert('Map is still loading. Try again in a moment.')}">Download PDF</button>
                  
                  <section class="page cover-page">
                    <div class="hero"><h1>MS NOW Newsgathering Logistics Report</h1><div class="range">${escapeHtml(rangeLabel)}</div></div>
                    <div class="metrics">
                      <div class="metric"><span>MS NOW Field Shoots</span><b>${uniqueShoots.toLocaleString()}</b></div>
                      <div class="metric"><span>Freelance Daily Hires</span><b>${freelancerRows.length.toLocaleString()}</b></div>
                      <div class="metric"><span>Estimated Freelance Cost</span><b>$${freelancerTotal.toLocaleString()}</b><small class="metric-disclaimer">* Estimated freelance cost excludes T&amp;E.</small></div>
                    </div>
                    <div class="charts">
                      ${donut("Estimated Freelance Cost Breakdown", [
                        {label:"Camera labor",value:costParts["Camera labor"]},
                        {label:"Audio labor",value:costParts["Audio labor"]},
                        {label:"Camera rental",value:costParts["Camera rental"]},
                        {label:"LiveU rental",value:costParts["LiveU rental"]},
                        {label:"Drone rental",value:costParts["Drone rental"]},
                      ], `$${Math.round(freelancerTotal / 1000)}k`)}
                      ${donut("Staff/Freelance Ratio", [
                        {label:"Staff",value:staffPhotogTotalDays},
                        {label:"Freelance",value:freelancerPhotogDays},
                      ], `${staffPhotogTotalDays + freelancerPhotogDays}`)}
                      ${donut("Coverage Type", [
                        {label:"Live Offer",value:coverageShootCounts.live},
                        {label:"Newsgathering/HFR",value:coverageShootCounts.newsgathering},
                      ], `${uniqueShoots}`)}
                    </div>
                    <div class="map-client-grid">
                      <div class="map-card"><div class="map-head"><b>US Coverage Footprint</b></div><div id="us-map" class="us-map" aria-label="US coverage map"><div class="empty-chart">Loading map…</div></div></div>
                      <div class="client-card"><div class="client-head"><b>Clients</b><span>Shoots</span></div><div class="client-bars">${clientBars}</div></div>
                    </div>
                  </section>

                  <section class="page section-page">
                    <div class="section-head"><div><h2>Freelance Hires</h2></div></div>
                    <div class="list-head"><div>Name</div><div>Days Hired</div><div>Assignments</div><div>Est. Cost</div></div>
                    ${freelancerSummaryRows}
                  </section>

                  <section class="page section-page">
                    <div class="section-head"><div><h2>Freelance Daily Hire Details</h2></div></div>
                    <table><thead><tr><th>Date</th><th>Freelancer</th><th>Role</th><th>Assignment</th><th>Location</th><th style="text-align:right">Est. Cost</th></tr></thead><tbody>${freelancerDetailRows || '<tr><td colspan="6">No freelance hires in range.</td></tr>'}</tbody></table>
                  </section>

                  <section class="page section-page">
                    <div class="section-head"><div><div class="section-kicker">Assignments</div><h2>Staff Photogs</h2></div></div>
                    <div class="staff-head"><div>Name</div><div>MS NOW Shoot Days</div><div>Assignments</div></div>
                    ${staffRows}
                  </section>

                  <section class="page section-page">
                    <div class="section-head"><div><div class="section-kicker">Assignments</div><h2>Talent</h2></div></div>
                    ${peopleCards(talentStories, "No talent assignments in range.")}
                  </section>

                  <section class="page section-page">
                    <div class="section-head"><div><div class="section-kicker">Assignments</div><h2>Producers</h2></div></div>
                    ${peopleCards(producerStories, "No producer assignments in range.")}
                  </section>
                  <script src="https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js"></script>
                  <script src="https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js"></script>
                  <script>
                    (function(){
                      var coverage=${mapDataJson};
                      var fipsToCode={"01":"AL","02":"AK","04":"AZ","05":"AR","06":"CA","08":"CO","09":"CT","10":"DE","11":"DC","12":"FL","13":"GA","15":"HI","16":"ID","17":"IL","18":"IN","19":"IA","20":"KS","21":"KY","22":"LA","23":"ME","24":"MD","25":"MA","26":"MI","27":"MN","28":"MS","29":"MO","30":"MT","31":"NE","32":"NV","33":"NH","34":"NJ","35":"NM","36":"NY","37":"NC","38":"ND","39":"OH","40":"OK","41":"OR","42":"PA","44":"RI","45":"SC","46":"SD","47":"TN","48":"TX","49":"UT","50":"VT","51":"VA","53":"WA","54":"WV","55":"WI","56":"WY"};
                      function drawCoverageMap(){
                        var el=document.getElementById("us-map");
                        Promise.resolve().then(function(){return fetch("https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json")}).then(function(r){if(!r.ok)throw new Error("map");return r.json()}).then(function(us){
                          el.innerHTML="";
                          var width=Math.max(760,el.clientWidth||760),height=250;
                          var svg=d3.select(el).append("svg").attr("viewBox","0 0 "+width+" "+height).attr("preserveAspectRatio","xMidYMid meet");
                          var states=topojson.feature(us,us.objects.states).features.filter(function(d){return Boolean(fipsToCode[String(d.id).padStart(2,"0")])});
                          var projection=d3.geoAlbersUsa().fitExtent([[18,12],[width-18,height-12]],{type:"FeatureCollection",features:states});
                          var path=d3.geoPath(projection);
                          var values=states.map(function(d){var code=fipsToCode[String(d.id).padStart(2,"0")];return Number(coverage[code]||0)});
                          var max=Math.max(1,d3.max(values)||1);
                          var color=d3.scaleSequential().domain([0,max]).interpolator(function(t){return d3.interpolateRgbBasis(["#e5eaff","#8da3ff","#4564ff","#2546f4","#101b38"])(Math.pow(t,.6))});
                          svg.selectAll("path").data(states).join("path").attr("d",path).attr("fill",function(d){var code=fipsToCode[String(d.id).padStart(2,"0")];var v=Number(coverage[code]||0);return v===0?"#eef1ff":color(v)}).attr("stroke","#ffffff").attr("stroke-width",1.2);
                          var borders=topojson.mesh(us,us.objects.states,function(a,b){return a!==b});
                          svg.append("path").datum(borders).attr("d",path).attr("fill","none").attr("stroke","#ffffff").attr("stroke-width",.6).attr("pointer-events","none");
                          window.__missionControlMapReady=true;
                        }).catch(function(){el.innerHTML='<div class="empty-state">US coverage map could not load.</div>';window.__missionControlMapReady=false;});
                      }
                      window.__missionControlMapReady=false;
                      if(window.d3&&window.topojson){drawCoverageMap()}else{setTimeout(drawCoverageMap,300)}
                    })();
                  </script>
                </body></html>`);
                popup.document.close();
              }}
              className="rounded bg-violet-700 px-4 py-2 font-semibold hover:bg-violet-600"
            >
              Generate Report
            </button>
          </div>
        </div>
      )}
    </div>
  </div>
)}

<div className={crewRequestPanelOpen ? "hidden" : "md:hidden"}>
  <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
    <div className="flex min-w-0 items-center gap-2">
      <img src="/msnow-logo.png" alt="MS NOW" className="h-9 w-9 shrink-0 object-contain" />
      <div className="min-w-0">
        <div className="truncate text-sm font-bold">Mission Control</div>
        <div className="text-[11px] text-slate-400">Newsgathering Logistics</div>
      </div>
    </div>
    <button type="button" onClick={() => supabase.auth.signOut()} className="rounded bg-slate-700 px-2 py-1 text-xs">Log Out</button>
  </div>

  <div className="mb-3 grid grid-cols-4 gap-2 rounded-xl border border-slate-700 bg-slate-900 p-2">
    {[
      ["today", "Today"],
      ["tomorrow", "Tomorrow"],
      ["planning", "Planning"],
      ["archive", "Archive"],
    ].map(([key, label]) => (
      <button
        key={key}
        type="button"
        onClick={() => setActiveTab(key as any)}
        className={`rounded-lg px-1 py-2 text-xs font-semibold ${activeTab === key ? "bg-blue-600" : "bg-slate-800"}`}
      >
        {label}
      </button>
    ))}
  </div>

  <div className="pb-24">
    {mobileSection === "assignments" && (
      <section className="space-y-3">
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Quick Add</div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => { resetForm(); setCrewRequestPanelOpen(true); }} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold">+ Fulfill Slack Request</button>
            <button type="button" onClick={openNativeCrewRequest} className="rounded-lg bg-cyan-700 px-3 py-2 text-sm font-semibold">+ Crew Request</button>
            <button type="button" onClick={() => { setEditingAssignmentId(null); resetWhiteHouseState(); setSpecialRemoteDate(activeTab === "planning" ? addDays(tomorrowStr, 1) : tomorrowStr); setWhiteHouseOpen(true); }} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-bold">+ White House</button>
            <button type="button" onClick={() => { setEditingAssignmentId(null); resetCapitolState(); setSpecialRemoteDate(activeTab === "planning" ? addDays(tomorrowStr, 1) : tomorrowStr); setCapitolPositions([emptyCapitolPosition("Russell Rotunda")]); setCapitolOpen(true); }} className="rounded-lg bg-red-800 px-3 py-2 text-sm font-bold">+ Capitol Hill</button>
            <button type="button" onClick={() => { setEditingAssignmentId(null); setSpecialRemoteDate(activeTab === "planning" ? addDays(tomorrowStr, 1) : tomorrowStr); setDcStbyPhotog(""); setStbyMarket("DC"); setDcStbyOpen(true); }} className="rounded-lg bg-red-950 px-3 py-2 text-sm font-bold">+ STBY</button>
          </div>
        </div>

        {nativeCrewRequests.length > 0 && (
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <button
              type="button"
              onClick={() => setPendingAssignmentsCollapsed((value) => !value)}
              className="flex w-full items-center justify-between text-left text-sm font-bold text-amber-200"
            >
              <span>Crew Requests ({nativeCrewRequests.length})</span>
              <span>{pendingAssignmentsCollapsed ? "+" : "−"}</span>
            </button>
            {!pendingAssignmentsCollapsed && (
              <div className="mt-2 space-y-2">
                {nativeCrewRequests.map((a) => (
                  <button key={a.id} onClick={() => openDraft(a)} className="block w-full rounded-lg bg-slate-950 p-3 text-left text-sm">
                    <div className="font-bold underline">{a.state ? `${a.state}/` : ""}{a.title}</div>
                    <div className="mt-1 text-xs text-slate-400">{crewRequestDateRange(a)} · {a.special_payload?.request_firmness === "tentative" ? "Tentative" : "Firm"}</div>
                    {a.special_payload?.submitted_by_name && <div className="mt-1 text-xs text-cyan-300">Submitted by {a.special_payload.submitted_by_name}</div>}
                    {a.assignment_personnel?.some((person) => person.role === "reporter" || person.role === "producer") && <div className="mt-1 text-xs text-slate-300">{["reporter", "producer"].map((role) => { const names = (a.assignment_personnel || []).filter((person) => person.role === role).map((person) => person.contacts?.full_name).filter(Boolean).join(", "); return names ? <div key={role}>{role === "reporter" ? "Talent" : "Producer"}: {names}</div> : null; })}</div>}
                    {a.shoot_details && <div className="mt-1 line-clamp-2 text-xs text-slate-400">{a.shoot_details}</div>}
                    {a.notes && <div className="mt-1 line-clamp-2 text-xs text-yellow-300">Notes: {a.notes}</div>}
                    {a.missing_fields?.length ? <div className="mt-1 text-xs text-red-300">Needs: {a.missing_fields.join(", ")}</div> : null}
                    {canViewAssignmentAttribution && lastEditedBy(a) && <div className="mt-1 text-xs text-cyan-300">Last edited by {lastEditedBy(a)}</div>}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {slackPendingAssignments.length > 0 && (
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <div className="mb-2 text-sm font-bold text-slate-200">Pending Assignments ({slackPendingAssignments.length})</div>
            <div className="space-y-2">{slackPendingAssignments.map((a) => <button key={a.id} onClick={() => openDraft(a)} className="block w-full rounded-lg bg-slate-950 p-3 text-left text-sm"><div className="font-bold underline">{a.state ? `${a.state}/` : ""}{a.title}</div><div className="mt-1 text-xs text-slate-400">{a.coverage_date ? formatLongDate(a.coverage_date) : "No date"}</div>{a.notes ? <div className="mt-1 line-clamp-2 text-xs text-yellow-300">Notes: {a.notes}</div> : null}{a.missing_fields?.length ? <div className="mt-1 text-xs text-red-300">Needs: {a.missing_fields.join(", ")}</div> : null}{canViewAssignmentAttribution && lastEditedBy(a) ? <div className="mt-1 text-xs text-cyan-300">Last edited by {lastEditedBy(a)}</div> : null}</button>)}</div>
          </div>
        )}

        {activeTab === "archive" ? (
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <div className="mb-3 text-sm font-bold">Archive</div>
            <div className="grid grid-cols-1 gap-2">
              <input type="date" value={archiveDate} onChange={(e) => setArchiveDate(e.target.value)} className="rounded border border-slate-700 bg-slate-950 p-2 text-sm" />
              <input type="text" value={archiveAssignmentSearch} onChange={(e) => setArchiveAssignmentSearch(e.target.value)} placeholder="Assignment name" className="rounded border border-slate-700 bg-slate-950 p-2 text-sm" />
              <div className="relative">
                <input type="text" value={archivePersonSearch} onChange={(e) => searchArchivePeople(e.target.value)} placeholder="Talent / producer / crew name" className="w-full rounded border border-slate-700 bg-slate-950 p-2 text-sm" />
                {archivePersonSearch.trim() && archivePersonSuggestions.length > 0 && (
                  <div className="mt-1 max-h-40 overflow-auto rounded border border-slate-700 bg-slate-950">
                    {archivePersonSuggestions.slice(0, 8).map((name) => <button key={name} type="button" onClick={() => { setArchivePersonId(""); setArchivePersonSearch(name); setArchivePersonSuggestions([]); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-800">{name}</button>)}
                  </div>
                )}
              </div>
              {archiveLocationInput("w-full rounded border border-slate-700 bg-slate-950 p-2 text-sm", true)}
              <select value={archiveClient} onChange={(e) => setArchiveClient(e.target.value)} className="rounded border border-slate-700 bg-slate-950 p-2 text-sm">
                <option value="">All clients</option>
                {CLIENT_OPTIONS.map((client) => <option key={client} value={client}>{client}</option>)}
              </select>
              <button type="button" onClick={fetchArchive} className="rounded bg-blue-700 px-3 py-2 text-sm font-semibold">Search Archive</button>
            </div>
            <div className="mt-3 space-y-2">
              {archiveHasSearched && archiveResults.length === 0 && (
                <div className="rounded-lg border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">No matching archived assignments.</div>
              )}
              {archiveResults.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm">
                  {exactAssignmentBlock(a, true, true)}
                  <button type="button" onClick={async () => { if (!(await acquireEditLock(a))) return; if (a.special_type === "custom_remote") openCustomRemoteEdit(a); else if (a.title.toLowerCase() === "white house") openWhiteHouseEdit(a); else if (a.special_type === "capitol_hill" || a.title.toLowerCase() === "capitol hill") openCapitolHillEdit(a); else if (isStandbyAssignment(a)) openDcStbyEdit(a); else openDraft(a); }} className="mt-3 rounded bg-slate-700 px-3 py-2 text-xs">Edit</button>
                </div>
              ))}
            </div>
          </div>
        ) : activeTab === "planning" ? (
          Object.entries(planningByDate)
            .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
            .map(([date, remotes]) => (
              <div key={date} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
                <div className="mb-3 text-base font-bold">{formatLongDate(date)}</div>
                <div className="space-y-2">
                  {remotes.sort((a, b) => (a.live_ready_time_et || a.roll_time_et || "").localeCompare(b.live_ready_time_et || b.roll_time_et || "")).map((a) => (
                    <div key={a.id} className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm">
                      {exactAssignmentBlock(a, false)}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" onClick={async () => { if (!(await acquireEditLock(a))) return; if (a.special_type === "custom_remote") openCustomRemoteEdit(a); else if (a.title.toLowerCase() === "white house") openWhiteHouseEdit(a); else if (a.special_type === "capitol_hill" || a.title.toLowerCase() === "capitol hill") openCapitolHillEdit(a); else if (isStandbyAssignment(a)) openDcStbyEdit(a); else openDraft(a); }} className="rounded bg-slate-700 px-3 py-2 text-xs">Edit</button>
                        {canShowOmsButton(a) && <button type="button" onClick={() => openOmsPicker(a)} className={`rounded px-3 py-2 text-xs font-semibold ${omsButtonLabel(a) === "Edit OMS #" ? "bg-pink-950 text-pink-200" : "bg-pink-600"}`}>{omsButtonLabel(a)}</button>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
        ) : tabAssignments.length ? (
          tabAssignments.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm">
              {exactAssignmentBlock(a, false)}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={async () => { if (!(await acquireEditLock(a))) return; if (a.special_type === "custom_remote") openCustomRemoteEdit(a); else if (a.title.toLowerCase() === "white house") openWhiteHouseEdit(a); else if (a.special_type === "capitol_hill" || a.title.toLowerCase() === "capitol hill") openCapitolHillEdit(a); else if (isStandbyAssignment(a)) openDcStbyEdit(a); else openDraft(a); }} className="rounded bg-slate-700 px-3 py-2 text-xs">Edit</button>
                {canShowOmsButton(a) && <button type="button" onClick={() => openOmsPicker(a)} className={`rounded px-3 py-2 text-xs font-semibold ${omsButtonLabel(a) === "Edit OMS #" ? "bg-pink-950 text-pink-200" : "bg-pink-600"}`}>{omsButtonLabel(a)}</button>}
                {(!isSpecialRemote(a) || a.special_type === "custom_remote") && a.status === "fulfilled" && <button type="button" disabled={hasEntireShootEmailBeenSent(a) && !shootEmailNeedsUpdate(a)} onClick={() => handleShootEmailAction(a)} className={`rounded px-3 py-2 text-xs font-semibold ${hasEntireShootEmailBeenSent(a) && !shootEmailNeedsUpdate(a) ? "bg-slate-600 opacity-50" : hasEntireShootEmailBeenSent(a) ? "bg-yellow-600" : "bg-blue-700"}`}>{hasEntireShootEmailBeenSent(a) ? (shootEmailNeedsUpdate(a) ? "Send Update" : fulfilledButtonLabel(a)) : "Send Shoot Email"}</button>}
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">No assignments for this view.</div>
        )}
      </section>
    )}

    {mobileSection === "map" && (
      <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-3">
        <CoverageMap
          assignments={activeTab === "planning" ? tabAssignments.filter((assignment, index, all) => { const key = assignment.crew_request_group_id || assignment.id; return index === all.findIndex((other) => (other.crew_request_group_id || other.id) === key); }) : tabAssignments}
          showLiveDots={activeTab === "today"}
          onOpenRem={(assignment) => {
            const isCapitolHill = assignment.special_type === "capitol_hill" || assignment.title.toLowerCase() === "capitol hill";
            if (isCapitolHill) { setCapitolMapAssignment(assignment); return; }
            const [firstRem] = assignmentRemSelections(assignment);
            if (firstRem) { setActiveRemAssignment({ ...assignment, rem_id: firstRem.rem_id, rem_url: firstRem.rem_url }); setMobileSection("rems"); }
            else setStatus("No REM feed URL saved for this remote.");
          }}
        />
        <NewsroomClockWall assignments={mediaAssignments} />
      </section>
    )}

    {mobileSection === "rems" && (
      <section className="space-y-3">
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-3">
          <div className="mb-2 text-sm font-bold text-red-300">MS NOW Air</div>
          <div className="aspect-video overflow-hidden rounded-lg border border-slate-800 bg-black">
            <iframe src={mobileFeedUrl(airFeedUrl)} className="h-full w-full" allow="autoplay; fullscreen; picture-in-picture" />
          </div>
        </div>
        {activeRemAssignment?.rem_url && (
          <div className="rounded-xl border border-cyan-700 bg-slate-900 p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-sm font-bold text-cyan-300">{activeRemAssignment.title}</div>
              <button type="button" onClick={() => setActiveRemAssignment(null)} className="text-xs text-slate-400">Clear</button>
            </div>
            <div className="aspect-video overflow-hidden rounded-lg border border-slate-800 bg-black">
              <iframe src={mobileFeedUrl(activeRemAssignment.rem_url)} className="h-full w-full" allow="autoplay; fullscreen; picture-in-picture" />
            </div>
          </div>
        )}

        {activeTab === "planning" ? (
          <div className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">REM feeds are shown for Today and Tomorrow.</div>
        ) : mobileRemItems.length ? (
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">Assigned REMs</div>
            {mobileRemItems.map((feed) => (
              <button
                key={feed.key}
                type="button"
                onClick={() => {
                  const assignment = tabAssignments.find((a) => a.id === feed.assignmentId);
                  if (assignment) setActiveRemAssignment({ ...assignment, rem_url: feed.url, rem_id: feed.remId });
                }}
                className="block w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-left"
              >
                <div className="text-sm font-bold text-cyan-200">{feed.label}</div>
                {feed.remId && <div className="mt-1 text-xs text-slate-500">REM {feed.remId.replace("ECREM", "")}</div>}
                <div className="mt-2 aspect-video overflow-hidden rounded-lg border border-slate-800 bg-black">
                  <iframe src={mobileFeedUrl(feed.url)} className="pointer-events-none h-full w-full" allow="autoplay; fullscreen; picture-in-picture" />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">No REM feeds assigned for this day.</div>
        )}
      </section>
    )}

    {mobileSection === "more" && (
      <section className="space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-3">
        {userType === "admin" && <button type="button" onClick={openManageUsers} className="w-full rounded-lg bg-cyan-700 px-3 py-3 text-left text-sm font-semibold">Admin</button>}
        <a href="/?view=fieldops" className="block w-full rounded-lg bg-violet-700 px-3 py-3 text-left text-sm font-semibold">Field Ops</a>
        <button type="button" onClick={() => setShowDeskView(true)} className="w-full rounded-lg bg-slate-800 px-3 py-3 text-left text-sm font-semibold">Open Desk View</button>
        <button type="button" onClick={() => { setActiveTab("archive"); setMobileSection("assignments"); }} className="w-full rounded-lg bg-slate-800 px-3 py-3 text-left text-sm font-semibold">Archive</button>
        <button type="button" onClick={() => supabase.auth.signOut()} className="w-full rounded-lg bg-red-950 px-3 py-3 text-left text-sm font-semibold">Log Out</button>
        {status && <div className="rounded-lg bg-slate-950 p-3 text-xs text-slate-300">{status}</div>}
      </section>
    )}
  </div>

  <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-700 bg-slate-950/95 p-2 backdrop-blur md:hidden">
    {[
      ["assignments", "Assignments"],
      ["map", "Map"],
      ["rems", "REMs"],
      ["more", "More"],
    ].map(([key, label]) => (
      <button key={key} type="button" onClick={() => setMobileSection(key as "assignments" | "map" | "rems" | "more")} className={`rounded-lg px-1 py-3 text-[11px] font-semibold ${mobileSection === key ? "bg-cyan-700 text-white" : "text-slate-400"}`}>{label}</button>
    ))}
  </nav>
</div>

<div className="mb-3 hidden shrink-0 items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 md:flex">
  <div className="flex items-center gap-3">
    <img
      src="/msnow-logo.png"
      alt="MS NOW"
      className="h-10 w-10 object-contain"
    />
    <div className="text-lg font-bold">{isFieldOpsView ? "Field Operations Mission Control" : "Newsgathering Logistics Mission Control"}</div>
  </div>

  <div className="flex items-center gap-2">
    {userType === "admin" && (
      <button
        type="button"
        onClick={openManageUsers}
        className="rounded bg-cyan-700 px-3 py-1 text-xs font-semibold hover:bg-cyan-600"
      >
        Admin
      </button>
    )}
    {isFieldOpsView ? (
      <a href="/" className="rounded bg-violet-700 px-3 py-1 text-xs font-semibold hover:bg-violet-600">Logistics View</a>
    ) : (
      <a href="/?view=fieldops" className="rounded bg-violet-700 px-3 py-1 text-xs font-semibold hover:bg-violet-600">Field Ops</a>
    )}
    {isFieldOpsView && <a href="/operations" className="rounded bg-slate-700 px-3 py-1 text-xs font-semibold hover:bg-slate-600">People Views</a>}
    <button
      type="button"
      onClick={() => setShowDeskView(true)}
      className="rounded bg-slate-700 px-3 py-1 text-xs font-semibold hover:bg-slate-600"
    >
      Desk View
    </button>
    <button
      type="button"
      onClick={() => supabase.auth.signOut()}
      className="rounded bg-slate-700 px-3 py-1 text-xs hover:bg-slate-600"
    >
      Log Out
    </button>
  </div>
</div>

<div className={`${crewRequestPanelOpen || isFieldOpsView ? "grid" : "hidden"} min-h-0 flex-1 grid-cols-1 gap-6 md:grid xl:grid-cols-[1fr_1fr_1fr]`}>
      

<section className="h-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6">

  <div className="mb-6 rounded-xl border border-slate-700 bg-slate-800 p-4">
    <div className="mb-4 flex flex-wrap gap-2">
      <button
        onClick={() => {
          resetForm();
          setCrewRequestPanelOpen(true);
        }}
        className="rounded bg-emerald-700 px-3 py-2 text-sm font-semibold"
      >
        + Fulfill Slack Request
      </button>
      <button
        type="button"
        onClick={openNativeCrewRequest}
        className="rounded bg-cyan-700 px-3 py-2 text-sm font-semibold hover:bg-cyan-600"
      >
        + Crew Request
      </button>

      <button
        type="button"
        onClick={() => {
          setEditingAssignmentId(null);
          resetWhiteHouseState();
          setSpecialRemoteDate(
            activeTab === "planning" ? addDays(tomorrowStr, 1) : tomorrowStr
          );
          setWhiteHouseOpen(true);
        }}
        className="rounded bg-red-700 px-3 py-2 text-sm font-bold hover:bg-red-600"
      >
        + White House
      </button>

      <button
        type="button"
        onClick={() => {
          setEditingAssignmentId(null);
          resetCapitolState();
          setSpecialRemoteDate(
            activeTab === "planning" ? addDays(tomorrowStr, 1) : tomorrowStr
          );
          setCapitolPositions([emptyCapitolPosition("Russell Rotunda")]);
          setCapitolOpen(true);
        }}
        className="rounded bg-red-800 px-3 py-2 text-sm font-bold hover:bg-red-700"
      >
        + Capitol Hill
      </button>

      <button
        type="button"
        onClick={() => {
          setEditingAssignmentId(null);
          setSpecialRemoteDate(
            activeTab === "planning" ? addDays(tomorrowStr, 1) : tomorrowStr
          );
          setDcStbyPhotog("");
          setStbyMarket("DC");
          setStbyAddPhotogOpen(false);
          setStbyAddPhotogName("");
          setStbyAddPhotogPhone("");
          setStbyAddPhotogEmail("");
          setStbyAddPhotogLiveU("");
          setStbyAddPhotogType("staff");
          setDcStbyOpen(true);
        }}
        className="rounded bg-red-950 px-3 py-2 text-sm font-bold hover:bg-red-900"
      >
        + STBY
      </button>
    </div>

    {myNativeCrewRequests.length > 0 && (
      <div className="mb-4 rounded-lg border border-cyan-800/70 bg-slate-950 p-3">
        <div className="mb-2 text-sm font-semibold text-cyan-200">My Crew Requests</div>
        <div className="space-y-2">{myNativeCrewRequests.map((request) => <button key={request.id} type="button" onClick={() => openNativeCrewRequestForEdit(request)} className="block w-full rounded bg-slate-900 p-2 text-left text-sm hover:text-cyan-200"><div className="font-semibold">{request.title}</div><div className="text-xs text-slate-400">{crewRequestDateRange(request)}</div></button>)}</div>
      </div>
    )}

    <button
      type="button"
      onClick={() => setPendingAssignmentsCollapsed((value) => !value)}
      className="mb-3 flex w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-left font-semibold"
    >
      <span>Crew Requests ({nativeCrewRequests.length})</span>
      <span className="text-slate-400">{pendingAssignmentsCollapsed ? "+" : "−"}</span>
    </button>

    {!pendingAssignmentsCollapsed && (
      <div className="space-y-2">
        {nativeCrewRequests.map((a) => (
          <button
            key={a.id}
            onClick={() => openDraft(a)}
            className="block w-full rounded bg-slate-900 p-3 text-left text-sm hover:bg-slate-700"
          >
            <div className="font-bold underline">
              {a.state ? `${a.state}/` : ""}
              {a.title}
            </div>

            <div className="text-slate-400">
              {crewRequestDateRange(a)} · {a.special_payload?.request_firmness === "tentative" ? "Tentative" : "Firm"}
            </div>

            {a.special_payload?.submitted_by_name && (
              <div className="mt-1 text-xs text-cyan-300">Submitted by {a.special_payload.submitted_by_name}</div>
            )}

            {a.assignment_personnel?.some((person) => person.role === "reporter" || person.role === "producer") && (
              <div className="mt-1 text-xs text-slate-300">{["reporter", "producer"].map((role) => { const names = (a.assignment_personnel || []).filter((person) => person.role === role).map((person) => person.contacts?.full_name).filter(Boolean).join(", "); return names ? <div key={role}>{role === "reporter" ? "Talent" : "Producer"}: {names}</div> : null; })}</div>
            )}

            {a.shoot_details && <div className="mt-1 line-clamp-2 text-xs text-slate-400">{a.shoot_details}</div>}

            {a.missing_fields?.length ? (
              <div className="mt-1 text-xs text-red-300">
                Needs: {a.missing_fields.join(", ")}
              </div>
            ) : null}

            {a.notes && (
              <div className="mt-1 text-xs text-yellow-300">
                Notes: {a.notes}
              </div>
            )}

            {canViewAssignmentAttribution && lastEditedBy(a) && (
              <div className="mt-1 text-xs text-cyan-300">
                Last edited by {lastEditedBy(a)}
              </div>
            )}
          </button>
        ))}
      </div>
    )}

    {slackPendingAssignments.length > 0 && (
      <div className="mt-4">
        <div className="mb-2 text-sm font-semibold text-slate-300">Pending Assignments ({slackPendingAssignments.length})</div>
        <div className="space-y-2">{slackPendingAssignments.map((a) => <button key={a.id} onClick={() => openDraft(a)} className="block w-full rounded bg-slate-900 p-3 text-left text-sm hover:bg-slate-700"><div className="font-bold underline">{a.state ? `${a.state}/` : ""}{a.title}</div><div className="text-slate-400">{a.coverage_date ? formatLongDate(a.coverage_date) : "No date"}</div>{a.notes ? <div className="mt-1 line-clamp-2 text-xs text-yellow-300">Notes: {a.notes}</div> : null}{a.missing_fields?.length ? <div className="mt-1 text-xs text-red-300">Needs: {a.missing_fields.join(", ")}</div> : null}{canViewAssignmentAttribution && lastEditedBy(a) ? <div className="mt-1 text-xs text-cyan-300">Last edited by {lastEditedBy(a)}</div> : null}</button>)}</div>
      </div>
    )}
  </div>


{dcStbyOpen && (
  <div className="fixed inset-0 z-50 bg-black/70 p-8">
    <div className="mx-auto max-w-xl rounded-xl border border-slate-700 bg-slate-900 p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">STBY</h2>
        <button onClick={() => setDcStbyOpen(false)}>Close</button>
      </div>

      <div className="space-y-4">
        <input
          type="date"
          className="w-full rounded border border-slate-700 bg-slate-800 p-2"
          value={specialRemoteDate}
          onChange={(e) => setSpecialRemoteDate(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setStbyMarket("DC");
              setDcStbyPhotog("");
            }}
            className={`rounded px-3 py-2 font-semibold ${
              stbyMarket === "DC" ? "bg-red-800" : "bg-slate-700"
            }`}
          >
            DC
          </button>
          <button
            type="button"
            onClick={() => {
              setStbyMarket("NY");
              setDcStbyPhotog("");
            }}
            className={`rounded px-3 py-2 font-semibold ${
              stbyMarket === "NY" ? "bg-red-800" : "bg-slate-700"
            }`}
          >
            NY
          </button>
        </div>

        <div className="rounded bg-slate-800 p-2 text-sm text-slate-300">
          Location: {stbyMarket === "DC" ? "Washington, DC" : "New York, NY"}
          <br />
          TX Window: 08:00 ET - 18:00 ET
        </div>

        <select
          className="w-full rounded border border-slate-700 bg-slate-800 p-2"
          value={dcStbyPhotog}
          onChange={(e) => setDcStbyPhotog(e.target.value)}
        >
          <option value="">Select {stbyMarket} Photog</option>
          {(stbyMarket === "DC" ? capitolPhotogs : nyStbyPhotogs).map((c) => (
            <option key={c.id} value={c.id}>
              {c.full_name}
              {c.staff_or_freelance === "freelance" ? " (F/L)" : ""}
              {c.default_liveu ? ` — ${c.default_liveu}` : ""}
            </option>
          ))}
        </select>

        <div className="rounded border border-slate-700 bg-slate-800/60 p-3">
          <div className="mb-2 text-xs font-semibold text-slate-400">
            Not in the {stbyMarket} list?
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              className="w-full rounded border border-slate-700 bg-slate-900 p-2 text-sm"
              value=""
              onChange={(e) => {
                if (e.target.value) setDcStbyPhotog(e.target.value);
              }}
            >
              <option value="">Select any staff / F/L photog</option>
              {allStbyPhotogs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                  {c.staff_or_freelance === "freelance" ? " (F/L)" : ""}
                  {c.default_liveu ? ` — ${c.default_liveu}` : ""}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setStbyAddPhotogOpen((open) => !open)}
              className="whitespace-nowrap rounded bg-emerald-700 px-3 py-2 text-sm font-semibold hover:bg-emerald-600"
            >
              {stbyAddPhotogOpen ? "Cancel New Photog" : "+ New Photog"}
            </button>
          </div>

          {stbyAddPhotogOpen && (
            <div className="mt-3 space-y-2 rounded border border-emerald-800 bg-slate-950 p-3">
              <div className="text-sm font-semibold text-emerald-300">
                Add {stbyMarket} Photog
              </div>

              <select
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                value={stbyAddPhotogType}
                onChange={(e) =>
                  setStbyAddPhotogType(
                    e.target.value as "staff" | "freelance"
                  )
                }
              >
                <option value="staff">Staff</option>
                <option value="freelance">Freelance</option>
              </select>

              <input
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                placeholder="Name"
                value={stbyAddPhotogName}
                onChange={(e) => setStbyAddPhotogName(e.target.value)}
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  className="rounded border border-slate-700 bg-slate-800 p-2"
                  placeholder="Phone"
                  value={stbyAddPhotogPhone}
                  onChange={(e) => setStbyAddPhotogPhone(e.target.value)}
                />

                <input
                  className="rounded border border-slate-700 bg-slate-800 p-2"
                  placeholder="Email"
                  value={stbyAddPhotogEmail}
                  onChange={(e) => setStbyAddPhotogEmail(e.target.value)}
                />
              </div>

              <input
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                placeholder={
                  stbyMarket === "NY"
                    ? "LiveU (EC-... if applicable)"
                    : "LiveU (DC-... if applicable)"
                }
                value={stbyAddPhotogLiveU}
                onChange={(e) => setStbyAddPhotogLiveU(e.target.value)}
              />

              <div className="text-xs text-slate-500">
                Location will be saved as{" "}
                {stbyMarket === "DC" ? "Washington, DC" : "New York, NY"}.
              </div>

              <button
                type="button"
                onClick={addAndSelectStbyPhotog}
                className="w-full rounded bg-emerald-700 p-2 text-sm font-semibold hover:bg-emerald-600"
              >
                Add & Select Photog
              </button>
            </div>
          )}
        </div>

        {dcStbyPhotog && (
          <div className="rounded bg-slate-800 p-2 text-sm text-blue-300">
            LiveU: {getContactById(dcStbyPhotog)?.default_liveu || "TBD"}
          </div>
        )}

        <button
          type="button"
          onClick={editingAssignmentId ? saveDcStbyRemote : createDcStbyRemote}
          className="w-full rounded bg-red-900 p-2 font-bold hover:bg-red-800"
        >
          {editingAssignmentId ? `Save ${stbyMarket}/STBY` : `Add ${stbyMarket}/STBY`}
        </button>

        {editingAssignmentId && (
          <button
            type="button"
            onClick={deleteCurrentAssignment}
            className="w-full rounded bg-red-800 p-2 font-bold hover:bg-red-700"
          >
            {hasShootEmailBeenSent(assignments.find((a) => a.id === editingAssignmentId) || ({} as Assignment)) ? "Cancel Shoot" : "Delete"}
          </button>
        )}
      </div>
    </div>
  </div>
)}

      {crewRequestPanelOpen && (
        <div id="assignment-editor" className="scroll-mt-4">
          <h2 className="mb-4 text-xl font-semibold">
            {editingAssignmentId ? "Edit Assignment" : "New Assignment"}
          </h2>

          {editingAssignmentId && assignments.find((assignment) => assignment.id === editingAssignmentId)?.special_payload?.request_source === "mission_control" && (() => {
            const request = assignments.find((assignment) => assignment.id === editingAssignmentId)!;
            const details = request.special_payload || {};
            const requestedDays = (dates: string[] = []) => dates.length ? dates.map(assignmentDayLabel).join(", ") : "None";
            return <div className="mb-4 rounded-xl border border-cyan-800/70 bg-cyan-950/20 p-3 text-sm"><div className="mb-2 font-semibold text-cyan-200">Crew Request · {request.work_order_number}</div><div className="grid gap-1 md:grid-cols-2"><div><span className="text-slate-400">Submitted by:</span> {details.submitted_by_name || "Mission Control user"}</div><div><span className="text-slate-400">Status:</span> {details.request_firmness === "tentative" ? "Tentative" : "Firm"}</div><div><span className="text-slate-400">Cameras requested:</span> {details.requested_camera_count || 1}</div><div><span className="text-slate-400">Transmission:</span> {String(details.requested_transmission || "liveu").toUpperCase()}</div><div><span className="text-slate-400">Audio:</span> {requestedDays(details.requested_audio_dates)}</div><div><span className="text-slate-400">Drone:</span> {requestedDays(details.requested_drone_dates)}</div><div><span className="text-slate-400">Security:</span> {requestedDays(details.requested_security_dates)}</div>{details.requested_special_gear && <div><span className="text-slate-400">Special gear:</span> {details.requested_special_gear}</div>}</div>{request.shoot_details && <div className="mt-3 border-t border-cyan-900/70 pt-3"><div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Shoot details</div><div className="whitespace-pre-wrap text-slate-200">{request.shoot_details}</div></div>}</div>;
          })()}

          <div className="space-y-4">
            <input
              className="w-full rounded border border-slate-700 bg-slate-800 p-2"
              placeholder="Story Slug"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <input
              className="w-full rounded border border-slate-700 bg-slate-800 p-2"
              placeholder="Crew Request #"
              value={workOrderNumber}
              onChange={(e) => setWorkOrderNumber(e.target.value)}
              readOnly={Boolean(editingAssignmentId && assignments.find((assignment) => assignment.id === editingAssignmentId)?.special_payload?.request_source === "mission_control")}
            />

            <div>
              <input
                list="assignment-client-options"
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                value={assignmentClient}
                onChange={(e) => setAssignmentClient(e.target.value as AssignmentClient)}
                placeholder="Client"
              />
              <datalist id="assignment-client-options">
                {CLIENT_OPTIONS.map((client) => <option key={client} value={client} />)}
              </datalist>
            </div>

            <div className="space-y-2">
              <input
                className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                placeholder="Search location or address"
                value={locationQuery}
                onChange={(e) => searchLocations(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    saveManualLocation();
                  }
                }}
              />

              {locationResults.map((feature: any, index: number) => {
  const name =
    feature.name ||
    feature.text ||
    feature.properties?.name ||
    "";

  const subtitle =
    feature.place_formatted ||
    feature.properties?.place_formatted ||
    feature.place_name ||
    "";

  return (
    <button
      key={feature.mapbox_id || feature.id || `${name}-${index}`}
      type="button"
      onClick={() => selectLocation(feature)}
      className="block w-full p-2 text-left hover:bg-slate-700"
    >
      <div className="font-semibold">{name}</div>
      <div className="text-xs text-slate-400">{subtitle}</div>
    </button>
  );
})}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  aria-label="Shoot date range"
                  onClick={() => {
                    const selectedDate = startDate ? new Date(`${startDate}T12:00:00`) : new Date();
                    setDateRangePickerMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
                    setPendingDateRangeStart(null);
                    setDateRangePickerOpen(true);
                  }}
                  className="min-w-56 rounded border border-slate-700 bg-slate-800 px-3 py-2 text-left"
                >
                  {startDate
                    ? `${formatPickerDate(startDate)}${endDate && endDate !== startDate ? ` – ${formatPickerDate(endDate)}` : ""}`
                    : "Start - End Date"}
                </button>
                {dateRangePickerOpen && (() => {
                  const year = dateRangePickerMonth.getFullYear();
                  const month = dateRangePickerMonth.getMonth();
                  const firstDay = new Date(year, month, 1).getDay();
                  const daysInMonth = new Date(year, month + 1, 0).getDate();
                  const monthLabel = dateRangePickerMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });
                  const toIso = (day: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                  return (
                    <div className="absolute z-40 mt-2 w-80 rounded-lg border border-slate-700 bg-slate-950 p-3 shadow-2xl">
                      <div className="mb-3 flex items-center justify-between">
                        <button type="button" onClick={() => setDateRangePickerMonth(new Date(year, month - 1, 1))} className="rounded px-2 py-1 hover:bg-slate-800">‹</button>
                        <span className="font-semibold">{monthLabel}</span>
                        <button type="button" onClick={() => setDateRangePickerMonth(new Date(year, month + 1, 1))} className="rounded px-2 py-1 hover:bg-slate-800">›</button>
                      </div>
                      <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}
                      </div>
                      <div className="mt-1 grid grid-cols-7 gap-1">
                        {Array.from({ length: firstDay + daysInMonth }, (_, index) => {
                          if (index < firstDay) return <span key={`empty-${index}`} />;
                          const day = index - firstDay + 1;
                          const iso = toIso(day);
                          const inRange = !pendingDateRangeStart && startDate && endDate && iso >= startDate && iso <= endDate;
                          const selected = iso === pendingDateRangeStart || (!pendingDateRangeStart && (iso === startDate || iso === endDate));
                          const isToday = iso === todayStr;
                          return <button key={iso} type="button" onClick={() => selectDateRangeDate(iso)} className={`rounded px-1 py-2 text-sm ${selected ? "bg-blue-600 text-white" : inRange ? "bg-blue-900/70" : isToday ? "ring-1 ring-cyan-400/70 text-cyan-100 hover:bg-slate-800" : "hover:bg-slate-800"}`}>{day}</button>;
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
              <button
                type="button"
                disabled={!isMultiDay}
                onClick={() => {
                  const checked = !isMultiCity;
                  setIsMultiCity(checked);
                  if (checked) setDayBlocks((days) => days.map((day) => day.locationQuery ? day : { ...day, locationQuery: selectedLocationLabel || locationQuery || "", locationLabel: selectedLocationLabel || locationQuery || "", city: assignmentCity || "", state: assignmentState || "", latitude: assignmentLat, longitude: assignmentLng }));
                }}
                className={`rounded border px-3 py-2 text-sm ${isMultiCity ? "border-blue-500 bg-blue-700" : "border-slate-700 bg-slate-800"} disabled:cursor-not-allowed disabled:opacity-40`}
              >
                Multi-City
              </button>
              <button
                type="button"
                disabled={!isMultiDay}
                onClick={() => {
                  const checked = !isMultiTitle;
                  setIsMultiTitle(checked);
                  if (checked) setDayBlocks((days) => days.map((day) => ({ ...day, title: day.title || title })));
                }}
                className={`rounded border px-3 py-2 text-sm ${isMultiTitle ? "border-blue-500 bg-blue-700" : "border-slate-700 bg-slate-800"} disabled:cursor-not-allowed disabled:opacity-40`}
              >
                Multi-Slug
              </button>
            </div>

            <div className="space-y-3 rounded border border-slate-700 p-3">

              {dayBlocks.map((day) => (
                <div key={day.id} className="space-y-2 rounded bg-slate-800 p-3">
                  <div className="font-semibold">{formatLongDate(day.date)}</div>

                  {isMultiTitle && (
                    <input
                      className="w-full rounded border border-slate-700 bg-slate-900 p-2"
                      value={day.title || ""}
                      onChange={(e) =>
                        setDayBlocks((days) =>
                          days.map((d) => d.id === day.id ? { ...d, title: e.target.value } : d)
                        )
                      }
                      placeholder="Assignment title for this day"
                    />
                  )}

                  {isMultiCity && (
                    <div className="relative">
                      <input
                        className="w-full rounded border border-slate-700 bg-slate-900 p-2"
                        value={day.locationQuery}
                        onChange={(e) =>
                          searchDayLocations(day.id, e.target.value)
                        }
                        placeholder="Search and select location for this day"
                      />
                      {(dayLocationResults[day.id] || []).length > 0 && (
                        <div className="absolute z-30 mt-1 max-h-52 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">
                          {(dayLocationResults[day.id] || []).map((feature: any, index) => (
                            <button key={feature.mapbox_id || index} type="button" onClick={() => selectDayLocation(day.id, feature)} className="block w-full border-b border-slate-800 p-2 text-left text-sm hover:bg-slate-800">
                              <div className="font-semibold">{feature.name || feature.text}</div>
                              <div className="text-xs text-slate-400">{feature.place_formatted || feature.properties?.place_formatted || ""}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDayBlocks((days) =>
                          days.map((d) =>
                            d.id === day.id
                              ? {
                                  ...d,
                                  type: "newsgathering",
                                  newsgatheringLabel: d.newsgatheringLabel || "newsgathering",
                                  txStart: subtractMinutes(d.rollTime || "09:00", 60),
                                  txEnd: addMinutesToTime(d.rollTime || "09:00", 9 * 60),
                                }
                              : d
                          )
                        )
                      }
                      className={`rounded px-3 py-1 text-sm ${
                        day.type === "newsgathering"
                          ? "bg-purple-700"
                          : "bg-slate-700"
                      }`}
                    >
                      Newsgathering
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setDayBlocks((days) =>
                          days.map((d) =>
                            d.id === day.id
                              ? {
                                  ...d,
                                  type: "live",
                                  onSite: d.onSiteOverride
                                    ? d.onSite
                                    : defaultOnSiteLocal(
                                        d.liveReady || "09:00",
                                        isMultiCity ? d.state : assignmentState
                                      ),
                                  txStart: subtractMinutes(d.liveReady || "09:00", 60),
                                  txEnd: addMinutesToTime(d.liveReady || "09:00", 9 * 60),
                                }
                              : d
                          )
                        )
                      }
                      className={`rounded px-3 py-1 text-sm ${
                        day.type === "live" ? "bg-blue-700" : "bg-slate-700"
                      }`}
                    >
                      Offering Live
                    </button>
                  </div>

                  <div className="grid gap-2 md:grid-cols-2">
                      {day.type === "newsgathering" && assignmentClient === "MS NOW" && (
                        <select
                          className="rounded border border-slate-700 bg-slate-900 p-2"
                          value={day.newsgatheringLabel}
                          onChange={(e) =>
                            setDayBlocks((days) =>
                              days.map((d) =>
                                d.id === day.id
                                  ? {
                                      ...d,
                                      newsgatheringLabel: e.target.value as
                                        | "newsgathering"
                                        | "hfr",
                                    }
                                  : d
                              )
                            )
                          }
                        >
                          <option value="newsgathering">Newsgathering</option>
                          <option value="hfr">HFR</option>
                        </select>
                      )}
                      <select
                        value={day.transmissionMode || "liveu"}
                        onChange={(e) => {
                          const nextMode = e.target.value as "liveu" | "fiber" | "mimir" | "card" | "other";
                          if (nextMode !== "liveu") {
                            setPhotogs((rows) => rows.map((row) => ({ ...row, useFreelancerLiveU: false, liveuOverride: "", liveuSn: "" })));
                            setAudios((rows) => rows.map((row) => ({ ...row, useFreelancerLiveU: false, liveuOverride: "", liveuSn: "" })));
                          }
                          if (nextMode === "fiber") setAdditionalTransmissionUnits([]);
                          if (["other", "mimir", "card"].includes(nextMode)) setAdditionalTransmissionUnits([]);
                          setDayBlocks((days) =>
                            days.map((d) =>
                              d.id === day.id
                                ? {
                                    ...d,
                                    transmissionMode: nextMode,
                                    txStart: ["other", "mimir", "card"].includes(nextMode) ? "" : d.txStart,
                                    txEnd: ["other", "mimir", "card"].includes(nextMode) ? "" : d.txEnd,
                                  }
                                : d
                            )
                          );
                        }}
                        className="rounded border border-slate-700 bg-slate-900 p-2"
                      >
                        <option value="liveu">Transmission: LiveU</option>
                        <option value="fiber">Transmission: Fiber</option>
                        {day.type === "newsgathering" && <><option value="mimir">Transmission: Mimir</option><option value="card">Transmission: Card</option><option value="other">Transmission: Other</option></>}
                      </select>
                      {day.transmissionMode === "other" && (
                        <input
                          value={day.transmissionOther || ""}
                          onChange={(e) =>
                            setDayBlocks((days) =>
                              days.map((d) =>
                                d.id === day.id
                                  ? { ...d, transmissionOther: e.target.value }
                                  : d
                              )
                            )
                          }
                          className="rounded border border-slate-700 bg-slate-900 p-2"
                          placeholder="Transmission details"
                        />
                      )}
                  </div>

                  <select
                    className="w-full appearance-none rounded border border-slate-700 bg-slate-900 p-2"
                    value={day.type === "live" ? day.liveReady : day.rollTime}
                    onChange={(e) =>
                      setDayBlocks((days) =>
                        days.map((d) =>
                          d.id === day.id
                            ? day.type === "live"
                              ? {
                                  ...d,
                                  liveReady: e.target.value,
                                  onSite: d.onSiteOverride
                                    ? d.onSite
                                    : defaultOnSiteLocal(
                                        e.target.value,
                                        isMultiCity ? d.state : assignmentState
                                      ),
                                  txStart: e.target.value
                                    ? subtractMinutes(e.target.value, 60)
                                    : "",
                                  txEnd: e.target.value
                                    ? addMinutesToTime(e.target.value, 9 * 60)
                                    : "",
                                }
                              : {
                                  ...d,
                                  rollTime: e.target.value,
                                  txStart: e.target.value
                                    ? subtractMinutes(e.target.value, 60)
                                    : "",
                                  txEnd: e.target.value
                                    ? addMinutesToTime(e.target.value, 9 * 60)
                                    : "",
                                }
                            : d
                        )
                      )
                    }
                  >
                    {timeOptions.map((t) => (
                      <option key={t} value={t}>
                        {t} ET
                      </option>
                    ))}
                  </select>

                  {!(["other", "mimir", "card"].includes(day.transmissionMode || "liveu")) && <div className="flex items-center justify-between rounded border border-slate-700 bg-slate-900/60 px-3 py-2">
                    <div className="text-xs text-slate-300">
                      TX Window: <span className="font-semibold text-slate-100">{day.txStart || "TBD"} ET - {day.txEnd || "TBD"} ET</span>
                    </div>

                    <div className="ml-3 flex gap-1">
                      {day.type === "live" && (isMultiCity ? day.state : assignmentState) !== "INTL" && (
                        <button
                          type="button"
                          onClick={() => {
                            setDayBlocks((days) => days.map((item) => item.id === day.id && !item.onSiteOverride
                              ? { ...item, onSite: defaultOnSiteLocal(item.liveReady, isMultiCity ? item.state : assignmentState) }
                              : item));
                            setOnSiteEditingDayIds((ids) => ids.includes(day.id) ? ids.filter((id) => id !== day.id) : [...ids, day.id]);
                          }}
                          className="rounded bg-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-600"
                        >
                          Edit On Site
                        </button>
                      )}
                      {day.type === "live" && (
                        <button
                          type="button"
                          onClick={() => setHardOutEditingDayIds((ids) => ids.includes(day.id) ? ids.filter((id) => id !== day.id) : [...ids, day.id])}
                          className="rounded bg-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-600"
                        >
                          Hard Out
                        </button>
                      )}
                      {editingAssignmentId && (
                        <button
                          type="button"
                          onClick={() => setTxWindowEditingDayIds((ids) => ids.includes(day.id) ? ids.filter((id) => id !== day.id) : [...ids, day.id])}
                          className="rounded bg-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-600"
                        >
                          Edit TX Window
                        </button>
                      )}
                    </div>
                  </div>}

                  {day.type === "live" && (isMultiCity ? day.state : assignmentState) !== "INTL" && onSiteEditingDayIds.includes(day.id) && (
                    <div className="rounded border border-slate-700 bg-slate-900/60 p-3">
                      <label className="mb-1 block text-xs text-slate-400">
                        On Site ({isMultiCity ? localTzByState[day.state || ""] || "ET" : localTzByState[assignmentState || ""] || "ET"})
                      </label>
                      <select
                        value={day.onSite || ""}
                        onChange={(e) => setDayBlocks((days) => days.map((d) => d.id === day.id ? { ...d, onSite: e.target.value, onSiteOverride: true } : d))}
                        className="w-full appearance-none rounded border border-slate-700 bg-slate-950 p-2"
                      >
                        {timeOptions.map((time) => <option key={time} value={time}>{time}</option>)}
                      </select>
                      <button type="button" onClick={() => setOnSiteEditingDayIds((ids) => ids.filter((id) => id !== day.id))} className="mt-2 rounded bg-slate-700 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-600">Done</button>
                    </div>
                  )}

                  {day.type === "live" && hardOutEditingDayIds.includes(day.id) && (
                    <div className="flex items-end gap-2 rounded border border-slate-700 bg-slate-900/60 p-3">
                      <label className="min-w-0 flex-1 text-xs text-slate-400">
                        Hard Out (ET)
                        <select
                          value={day.hardOut || ""}
                          onChange={(e) => setDayBlocks((days) => days.map((d) => d.id === day.id ? {
                            ...d,
                            hardOut: e.target.value,
                            txStart: e.target.value ? subtractMinutes(d.liveReady, 60) : d.txStart,
                            txEnd: e.target.value ? addMinutesToTime(e.target.value, 60) : d.txEnd,
                          } : d))}
                          className="mt-1 block w-full appearance-none rounded border border-slate-700 bg-slate-950 p-2"
                        >
                          <option value="">Hard Out</option>
                          {timeOptions.map((time) => <option key={time} value={time}>{time} ET</option>)}
                        </select>
                      </label>
                      {day.hardOut && (
                        <button
                          type="button"
                          onClick={() => setDayBlocks((days) => days.map((d) => d.id === day.id ? { ...d, hardOut: "", txEnd: d.liveReady ? addMinutesToTime(d.liveReady, 9 * 60) : d.txEnd } : d))}
                          className="rounded bg-slate-700 px-2 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-600"
                        >
                          Clear
                        </button>
                      )}
                      <button type="button" onClick={() => setHardOutEditingDayIds((ids) => ids.filter((id) => id !== day.id))} className="rounded bg-slate-700 px-2 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-600">Done</button>
                    </div>
                  )}

                  {editingAssignmentId && txWindowEditingDayIds.includes(day.id) && (
                    <div className="rounded border border-slate-700 bg-slate-900/60 p-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">TX Start (ET)</label>
                        <select
                          value={day.txStart}
                          onChange={(e) =>
                            setDayBlocks((days) =>
                              days.map((d) =>
                                d.id === day.id ? { ...d, txStart: e.target.value } : d
                              )
                            )
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 p-2"
                        >
                          <option value="">Select start — ET</option>
                          {timeOptions.map((time) => <option key={time} value={time}>{time} ET</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs text-slate-400">TX End (ET)</label>
                        <select
                          value={day.txEnd}
                          onChange={(e) =>
                            setDayBlocks((days) =>
                              days.map((d) =>
                                d.id === day.id ? { ...d, txEnd: e.target.value } : d
                              )
                            )
                          }
                          className="w-full rounded border border-slate-700 bg-slate-950 p-2"
                        >
                          <option value="">Select end — ET</option>
                          {timeOptions.map((time) => <option key={time} value={time}>{time} ET</option>)}
                        </select>
                      </div>
                    </div>
                    <button type="button" onClick={() => setTxWindowEditingDayIds((ids) => ids.filter((id) => id !== day.id))} className="mt-2 rounded bg-slate-700 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-600">Done</button>
                    </div>
                  )}

                </div>
              ))}
            </div>

            {renderCrewRows(
              "Talent",
              reporters,
              setReporters,
              reporterContacts,
              false,
              "reporter"
            )}

            {renderCrewRows(
              "Producer",
              producers,
              setProducers,
              producerContacts,
              true,
              "producer"
            )}

            {renderCrewRows(
              "Photog",
              photogs,
              setPhotogs,
              staffPhotogContacts,
              false,
              "photog"
            )}

            {dayBlocks.some((day) => ["liveu", "fiber"].includes(day.transmissionMode || "liveu")) && <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  setAdditionalTransmissionUnits((units) => [
                    ...units,
                    { id: crypto.randomUUID(), value: "" },
                  ])
                }
                className="rounded bg-slate-700 px-2 py-1 text-xs font-semibold hover:bg-slate-600"
              >
                + Additional Transmission Unit
              </button>
              {additionalTransmissionUnits.map((unit) => {
                const usesFiber = dayBlocks.some(
                  (day) => day.transmissionMode === "fiber"
                );
                return (
                  <div key={unit.id} className="flex gap-2">
                    <input
                      value={unit.value}
                      onChange={(e) =>
                        setAdditionalTransmissionUnits((units) =>
                          units.map((item) =>
                            item.id === unit.id
                              ? { ...item, value: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder={usesFiber ? "Fiber code" : "LiveU S/N"}
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 p-2"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAdditionalTransmissionUnits((units) =>
                          units.filter((item) => item.id !== unit.id)
                        )
                      }
                      className="text-sm text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                );
              })}
            </div>}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => openFinder("audio", crypto.randomUUID())} className="rounded bg-emerald-700 px-3 py-2 text-sm font-semibold">+ Audio</button>
                <button type="button" onClick={() => setAdditionalRoleModalOpen(true)} className="rounded bg-slate-700 px-3 py-2 text-sm font-semibold">+ Add Role</button>
                <button
                  type="button"
                  onClick={() => {
                    const requested = !dayBlocks.some((day) => day.securityRequested);
                    setDayBlocks((days) => days.map((day) => ({ ...day, securityRequested: requested })));
                  }}
                  className={`rounded px-3 py-2 text-sm font-semibold ${dayBlocks.some((day) => day.securityRequested) ? "bg-blue-700" : "bg-slate-700"}`}
                >
                  Request Security
                </button>
              </div>
              {additionalRolesBeforeAudio && renderAdditionalRoleRows()}
              <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  const roleId = event.dataTransfer.getData("application/x-msnow-role");
                  if (roleId) setAdditionalRolesBeforeAudio(true);
                }}
              >
                {renderCrewRows("Audio", audios, setAudios, [], false, "audio", () => setAdditionalRolesBeforeAudio(true))}
              </div>
              {!additionalRolesBeforeAudio && renderAdditionalRoleRows()}
            </div>

            {additionalRoleModalOpen && (
              <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4">
                <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
                  <div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-bold">Add Role</h3><button type="button" onClick={() => setAdditionalRoleModalOpen(false)} className="text-slate-400 hover:text-white">Close</button></div>
                  <div className="space-y-3">
                    <input value={additionalRoleLabel} onChange={(e) => setAdditionalRoleLabel(e.target.value)} placeholder="Role (Lighting, Grip, PA...)" className="w-full rounded border border-slate-700 bg-slate-800 p-2" />
                    {!additionalRoleManual && (
                      <div className="relative">
                        <input
                          value={additionalRoleSearch}
                          onChange={(e) => { setAdditionalRoleSearch(e.target.value); setAdditionalRoleContactId(""); }}
                          placeholder="Type to select contact"
                          className="w-full rounded border border-slate-700 bg-slate-800 p-2"
                        />
                        {additionalRoleSearch.trim() && !additionalRoleContactId && (
                          <div className="absolute z-10 mt-1 max-h-52 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">
                            {[...contacts].filter((contact) => contact.full_name.toLowerCase().includes(additionalRoleSearch.trim().toLowerCase())).sort((a, b) => a.full_name.localeCompare(b.full_name)).slice(0, 12).map((contact) => (
                              <button key={contact.id} type="button" onClick={() => { setAdditionalRoleContactId(contact.id); setAdditionalRoleSearch(contact.full_name); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-800">{contact.full_name}</button>
                            ))}
                          </div>
                        )}
                        {additionalRoleContactId && <div className="mt-2 text-sm text-emerald-300">Selected: {contacts.find((contact) => contact.id === additionalRoleContactId)?.full_name}</div>}
                      </div>
                    )}
                    <button type="button" onClick={() => { setAdditionalRoleManual((manual) => !manual); setAdditionalRoleContactId(""); setAdditionalRoleSearch(""); }} className="text-sm text-blue-300 hover:text-blue-200">{additionalRoleManual ? "Select existing contact instead" : "+ New contact"}</button>
                    {additionalRoleManual && <div className="grid gap-2 md:grid-cols-3"><input value={additionalRoleName} onChange={(e) => setAdditionalRoleName(e.target.value)} placeholder="Name" className="rounded border border-slate-700 bg-slate-800 p-2" /><input value={additionalRolePhone} onChange={(e) => setAdditionalRolePhone(e.target.value)} placeholder="Phone" className="rounded border border-slate-700 bg-slate-800 p-2" /><input value={additionalRoleEmail} onChange={(e) => setAdditionalRoleEmail(e.target.value)} placeholder="Email" className="rounded border border-slate-700 bg-slate-800 p-2" /></div>}
                  </div>
                  <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setAdditionalRoleModalOpen(false)} className="rounded bg-slate-700 px-4 py-2">Cancel</button><button type="button" onClick={addAdditionalRole} className="rounded bg-emerald-700 px-4 py-2 font-semibold hover:bg-emerald-600">Add</button></div>
                </div>
              </div>
            )}

            {dayBlocks.length > 1 && dayBlocks.some((day) => day.securityRequested) && <div className="rounded-lg border border-slate-700 bg-slate-800 p-3">
                <div className="border-t border-slate-700 pt-3">
                  <div className="mb-2 text-xs text-slate-400">Security requested for:</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {dayBlocks.map((day) => (
                      <label key={day.id} className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                        <input
                          type="checkbox"
                          checked={day.securityRequested}
                          onChange={(e) =>
                            setDayBlocks((days) =>
                              days.map((item) =>
                                item.id === day.id
                                  ? { ...item, securityRequested: e.target.checked }
                                  : item
                              )
                            )
                          }
                        />
                        {formatLongDate(day.date)}
                      </label>
                    ))}
                  </div>
                </div>
            </div>}

            {selectedFreelancerEstimates.length > 0 && (
              <div className="flex items-center justify-between rounded-lg border border-amber-700/60 bg-amber-950/20 px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-amber-200">Estimated F/L Cost</div>
                  <div className="text-xs text-slate-500">T&amp;E not included</div>
                </div>
                <div className="text-2xl font-bold text-amber-100">
                  ${comprehensiveFreelanceEstimate.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </div>
              </div>
            )}

<div>
  <label className="mb-1 block text-sm font-semibold text-slate-300">
    Notes
  </label>

  <textarea
    className="min-h-[90px] w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
    placeholder="Internal notes"
    value={assignmentNotes}
    onChange={(e) => setAssignmentNotes(e.target.value)}
  />
</div>

<div>
  <label className="mb-1 block text-sm font-semibold text-slate-300">
    Shoot Details
  </label>

  <textarea
    className="min-h-[100px] w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
    placeholder="Details here will be included in the shoot email."
    value={shootDetails}
    onChange={(e) => setShootDetails(e.target.value)}
  />
</div>

<div className="grid grid-cols-4 gap-3">
  <button
    type="button"
    onClick={() => saveAssignment("draft")}
    disabled={assignmentSaving}
    className="rounded bg-slate-700 p-2 font-semibold hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
  >
    {assignmentSaving ? "Saving…" : "Save Draft"}
  </button>

  <button
    type="button"
    onClick={() => saveAssignment("fulfilled")}
    disabled={assignmentSaving}
    className="rounded bg-blue-600 p-2 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
  >
    {assignmentSaving ? "Saving…" : editingAssignmentId ? "Save / Fulfill" : "Fulfill Crew Request"}
  </button>

  <button
    type="button"
    onClick={deleteCurrentAssignment}
    disabled={!editingAssignmentId}
    className="rounded bg-red-700 p-2 font-semibold disabled:opacity-40"
  >
    {editingAssignmentId && hasShootEmailBeenSent(assignments.find((a) => a.id === editingAssignmentId) || ({} as Assignment)) ? "Cancel Shoot" : "Delete"}
  </button>

  <button
    type="button"
    onClick={async () => {
  setCrewRequestPanelOpen(false);
}}
    className="rounded bg-slate-600 p-2 font-semibold hover:bg-slate-500"
  >
    Close
  </button>
</div>

{status && <p className="text-sm text-slate-300">{status}</p>}
</div>
</div>
)}
</section>


<section className="hidden min-h-0 h-full flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 p-6 md:flex">
  <div className="mb-4 grid grid-cols-2 gap-4">
    <div className="rounded-xl border border-slate-700 bg-slate-950 p-2">
      <div className="mb-2 flex items-center justify-between">
        <div className="text-sm font-bold text-cyan-300">
          REM Feed {activeRemAssignment ? `— ${activeRemAssignment.title}` : ""}
        </div>

        {activeRemAssignment && (
          <button
            type="button"
            onClick={() => setActiveRemAssignment(null)}
            className="text-xs text-slate-400 hover:text-white"
          >
            Clear
          </button>
        )}
      </div>

      {activeRemAssignment?.rem_url ? (
        <iframe
          src={mutedFeedUrl(activeRemAssignment.rem_url)}
          className="h-95 w-full rounded-lg border border-slate-800"
          allow="autoplay; fullscreen; picture-in-picture"
        />
      ) : (
        <div className="flex h-95 items-center justify-center rounded-lg border border-dashed border-slate-700 text-sm text-slate-500">
          REM
        </div>
      )}
    </div>

    <div className="rounded-xl border border-slate-700 bg-slate-950 p-2">
      <div className="mb-2 text-sm font-bold text-red-300">MS NOW</div>

      <iframe
        src={mutedFeedUrl(airFeedUrl)}
        className="h-95 w-full rounded-lg border border-slate-800"
        allow="autoplay; fullscreen; picture-in-picture"
      />
    </div>
  </div>

  <div className="min-h-0 flex-1">
  {isFieldOpsView && <div className="mb-2 flex justify-end"><select value={fieldOpsMapDate} onChange={(event) => setFieldOpsMapDate(event.target.value)} className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs">{[...new Set(assignments.map((assignment) => assignment.coverage_date).filter((date): date is string => Boolean(date)))].sort().map((date) => <option key={date} value={date}>{formatLongDate(date)}</option>)}</select></div>}
  <CoverageMap
    assignments={
      isFieldOpsView
        ? assignments.filter((assignment) => assignment.coverage_date === fieldOpsMapDate && assignment.status === "fulfilled")
        : activeTab === "planning"
        ? tabAssignments.filter((assignment, index, all) => {
            const key = assignment.crew_request_group_id || assignment.id;

            return (
              index ===
              all.findIndex((other) => {
                const otherKey = other.crew_request_group_id || other.id;
                return otherKey === key;
              })
            );
          })
        : tabAssignments
    }
    showLiveDots={activeTab === "today"}
    onOpenRem={(assignment) => {
  const isCapitolHill =
    assignment.special_type === "capitol_hill" ||
    assignment.title.toLowerCase() === "capitol hill";

  if (isCapitolHill) {
    setCapitolMapAssignment(assignment);
    return;
  }

  const [firstRem] = assignmentRemSelections(assignment);
  if (firstRem) {
    setActiveRemAssignment({ ...assignment, rem_id: firstRem.rem_id, rem_url: firstRem.rem_url });
  } else {
    setStatus("No REM feed URL saved for this remote.");
  }
}}
    fillAvailableHeight
  />
  </div>

  <NewsroomClockWall assignments={mediaAssignments} className="shrink-0 p-2" />
</section>


<section className="hidden md:block h-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6">
  {false ? (() => {
    const year = fieldOpsCalendarMonth.getFullYear();
    const month = fieldOpsCalendarMonth.getMonth();
    const monthStart = new Date(year, month, 1);
    const gridStart = new Date(year, month, 1 - monthStart.getDay());
    const visibleDates = fieldOpsCalendarMode === "month"
      ? Array.from({ length: 42 }, (_, index) => addDays(gridStart.toISOString().slice(0, 10), index))
      : Array.from({ length: 7 }, (_, index) => addDays(fieldOpsWeekStart, index));
    const selectedShoots = fieldOpsSelectedDate ? assignments.filter((assignment) => assignment.coverage_date === fieldOpsSelectedDate && assignment.status === "fulfilled") : [];
    const displayTitle = fieldOpsCalendarMode === "month" ? fieldOpsCalendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" }) : `${formatLongDate(visibleDates[0])} – ${formatLongDate(visibleDates[6])}`;
    const reporterSuffix = (assignment: Assignment) => (assignment.assignment_personnel || []).filter((person) => person.role === "reporter").map((person) => person.contacts?.full_name).filter(Boolean).join(", ");
    return <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><div className="text-lg font-bold">Confirmed shoots</div><div className="text-xs text-slate-400">Select a day to review its shoots; Edit opens the left fulfillment pane.</div></div><div className="flex items-center gap-1"><button type="button" onClick={() => fieldOpsCalendarMode === "month" ? setFieldOpsCalendarMonth(new Date(year, month - 1, 1)) : setFieldOpsWeekStart(addDays(fieldOpsWeekStart, -7))} className="rounded bg-slate-700 px-2 py-1">‹</button><button type="button" onClick={() => { setFieldOpsCalendarMonth(new Date()); setFieldOpsWeekStart(todayStr); }} className="rounded bg-slate-700 px-2 py-1 text-xs">Today</button><button type="button" onClick={() => fieldOpsCalendarMode === "month" ? setFieldOpsCalendarMonth(new Date(year, month + 1, 1)) : setFieldOpsWeekStart(addDays(fieldOpsWeekStart, 7))} className="rounded bg-slate-700 px-2 py-1">›</button></div></div>
      <div className="mb-3 flex items-center justify-between"><div className="font-semibold">{displayTitle}</div><div className="flex rounded bg-slate-800 p-1 text-xs"><button type="button" onClick={() => setFieldOpsCalendarMode("month")} className={`rounded px-2 py-1 ${fieldOpsCalendarMode === "month" ? "bg-cyan-700" : ""}`}>Month</button><button type="button" onClick={() => setFieldOpsCalendarMode("week")} className={`rounded px-2 py-1 ${fieldOpsCalendarMode === "week" ? "bg-cyan-700" : ""}`}>Week</button></div></div>
      <div className="grid grid-cols-7 border border-slate-700 text-center text-[10px] font-semibold text-slate-400">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div key={day} className="border-r border-slate-700 py-2 last:border-r-0">{day}</div>)}</div>
      <div className="grid grid-cols-7 border-l border-b border-slate-700">{visibleDates.map((date) => { const shoots = assignments.filter((assignment) => assignment.coverage_date === date && assignment.status === "fulfilled"); const dateObj = new Date(`${date}T12:00:00`); const outsideMonth = fieldOpsCalendarMode === "month" && dateObj.getMonth() !== month; return <button key={date} type="button" onClick={() => setFieldOpsSelectedDate(date)} className={`min-h-24 border-r border-t border-slate-700 p-1.5 text-left hover:bg-slate-800 ${outsideMonth ? "bg-slate-950/60 text-slate-600" : "bg-slate-900"} ${date === todayStr ? "ring-1 ring-inset ring-cyan-400" : ""}`}><div className="mb-1 text-xs">{dateObj.getDate()}</div>{shoots.slice(0, 3).map((assignment) => <div key={assignment.id} className="mb-1 truncate rounded bg-cyan-950 px-1 py-0.5 text-[10px] text-cyan-100">{assignment.title}{reporterSuffix(assignment) ? ` (${reporterSuffix(assignment)})` : ""}</div>)}{shoots.length > 3 && <div className="text-[10px] text-slate-400">+{shoots.length - 3} more</div>}</button>; })}</div>
      {fieldOpsSelectedDate && <div className="mt-4 rounded-xl border border-slate-700 bg-slate-800 p-3"><div className="mb-3 flex items-center justify-between"><div className="font-semibold">{formatLongDate(fieldOpsSelectedDate)}</div><button type="button" onClick={() => setFieldOpsSelectedDate(null)} className="text-xs text-slate-400">Close</button></div>{selectedShoots.length ? <div className="space-y-2">{selectedShoots.map((assignment) => <div key={assignment.id} className="rounded-lg border border-slate-700 bg-slate-900 p-3"><div className="text-xs font-semibold text-cyan-200">{assignment.live_ready_time_et || assignment.roll_time_et || "Time TBD"}</div><div className="mt-1 font-semibold">{assignment.title}{reporterSuffix(assignment) ? ` (${reporterSuffix(assignment)})` : ""}</div><button type="button" onClick={async () => { if (await acquireEditLock(assignment)) openDraft(assignment); }} className="mt-2 rounded bg-slate-700 px-3 py-1 text-xs font-semibold">Edit</button></div>)}</div> : <div className="text-sm text-slate-500">No confirmed shoots.</div>}</div>}
    </div>;
  })() : <>
  <div className="mb-4 flex flex-wrap items-center gap-2">


<div className="mb-4 flex flex-wrap items-center gap-2">
    {[
      ["today", "Today"],
      ["tomorrow", "Tomorrow"],
      ["planning", "Planning"],
      ["archive", "Archive"],
    ].map(([key, label]) => (
      <button
        key={key}
        onClick={() => setActiveTab(key as any)}
        className={`rounded px-3 py-1 text-sm ${
  key === "archive" ? "ml-auto" : ""
} ${activeTab === key ? "bg-blue-600" : "bg-slate-700"}`}
      >
        {label}
      </button>
    ))}
  </div>

  </div>

{activeTab === "tomorrow" && !tomorrowHasWhiteHouse && (
    <button
      type="button"
      onClick={() => {
  setEditingAssignmentId(null);
  resetWhiteHouseState();
  setSpecialRemoteDate(tomorrowStr);
  setWhiteHouseOpen(true);
}}
      className="mb-4 rounded bg-red-700 px-3 py-2 text-sm font-bold hover:bg-red-600"
    >
      + White House
    </button>
  )}

{activeTab === "tomorrow" && !tomorrowHasCapitolHill && (
  <button
    type="button"
    onClick={() => {
  console.log("Opening Capitol Hill modal");
  setEditingAssignmentId(null);
  resetCapitolState();
  setSpecialRemoteDate(tomorrowStr);
  setCapitolPositions([emptyCapitolPosition("Russell Rotunda")]);
  setCapitolOpen(true);
}}
    className="mb-4 ml-2 rounded bg-red-800 px-3 py-2 text-sm font-bold hover:bg-red-700"
  >
    + Capitol Hill
  </button>
)}


{activeTab === "archive" ? (
  <div className="space-y-4">
    <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">
      <div className="mb-3 text-lg font-bold">Archive</div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-6">
        <input
          type="date"
          className="rounded border border-slate-700 bg-slate-900 p-2"
          value={archiveDate}
          onChange={(e) => setArchiveDate(e.target.value)}
        />
        <input
          type="text"
          className="rounded border border-slate-700 bg-slate-900 p-2"
          value={archiveAssignmentSearch}
          onChange={(e) => setArchiveAssignmentSearch(e.target.value)}
          placeholder="Assignment name"
        />
        <div className="relative">
          <input
            type="text"
            className="w-full rounded border border-slate-700 bg-slate-900 p-2"
            value={archivePersonSearch}
            onChange={(e) => searchArchivePeople(e.target.value)}
            placeholder="Talent / producer / crew name"
          />
          {archivePersonSearch.trim() && archivePersonSuggestions.length > 0 && (
            <div className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded border border-slate-700 bg-slate-950 shadow-xl">
              {archivePersonSuggestions
                .map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setArchivePersonId("");
                      setArchivePersonSearch(name);
                      setArchivePersonSuggestions([]);
                    }}
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-800"
                  >
                    {name}
                  </button>
                ))}
            </div>
          )}
        </div>
        {archiveLocationInput("w-full rounded border border-slate-700 bg-slate-900 p-2")}
        <select
          value={archiveClient}
          onChange={(e) => setArchiveClient(e.target.value)}
          className="rounded border border-slate-700 bg-slate-900 p-2"
        >
          <option value="">All clients</option>
          {CLIENT_OPTIONS.map((client) => (
            <option key={client} value={client}>
              {client}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={fetchArchive}
          className="rounded bg-emerald-700 p-2 font-semibold hover:bg-emerald-600"
        >
          Search Archive
        </button>
      </div>
    </div>

    {archiveHasSearched && archiveResults.length === 0 && (
      <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
        No matching archived assignments.
      </div>
    )}

    {archiveResults.map((a) => (
      <div
        key={a.id}
        className="w-full rounded border border-slate-700 bg-slate-800 p-4 text-left"
      >
        {exactAssignmentBlock(a, true, true)}
        <button
          type="button"
          onClick={async () => {
            if (!(await acquireEditLock(a))) return;

            if (a.title.toLowerCase() === "white house") {
              openWhiteHouseEdit(a);
            } else if (
              a.special_type === "capitol_hill" ||
              a.title.toLowerCase() === "capitol hill"
            ) {
              openCapitolHillEdit(a);
            } else if (isStandbyAssignment(a)) {
              openDcStbyEdit(a);
            } else {
              openDraft(a);
            }
          }}
          className="mt-3 rounded bg-slate-700 px-3 py-1 text-xs hover:bg-slate-600"
        >
          Edit
        </button>
      </div>
    ))}
  </div>
) : activeTab === "planning" ? (
  <div className="space-y-4">
    {Object.entries(planningByDate)
  .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
  .map(([date, remotes]) => (
      <div
        key={date}
        className="rounded-xl border border-slate-700 bg-slate-800 p-4"
      >
        <div className="mb-3 text-lg font-bold">{formatLongDate(date)}</div>

        <div className="space-y-3">
          {remotes
  .sort((a, b) =>
    (a.live_ready_time_et || a.roll_time_et || "").localeCompare(
      b.live_ready_time_et || b.roll_time_et || ""
    )
  )
  .map((a) => (
            <div
              key={a.id}
              className="rounded border border-slate-700 bg-slate-900 p-3"
            >
              {exactAssignmentBlock(a, false)}

              <button
                type="button"
                onClick={async () => {
  if (!(await acquireEditLock(a))) return;

  if (a.special_type === "custom_remote") {
    openCustomRemoteEdit(a);
  } else if (a.title.toLowerCase() === "white house") {
    openWhiteHouseEdit(a);
  } else if (
    a.special_type === "capitol_hill" ||
    a.title.toLowerCase() === "capitol hill"
  ) {
    openCapitolHillEdit(a);
  } else if (isStandbyAssignment(a)) {
    openDcStbyEdit(a);
  } else {
    openDraft(a);
  }
}}
                className="mt-3 rounded bg-slate-700 px-3 py-1 text-xs hover:bg-slate-600"
              >
                Edit
              </button>

              {canShowOmsButton(a) && (
                <button
                  type="button"
                  onClick={() => openOmsPicker(a)}
                  className={`ml-2 mt-3 rounded px-3 py-1 text-xs font-semibold ${
                    omsButtonLabel(a) === "Edit OMS #"
                      ? "bg-pink-950 text-pink-200 hover:bg-pink-900"
                      : "bg-pink-600 hover:bg-pink-500"
                  }`}
                >
                  {omsButtonLabel(a)}
                </button>
              )}

              {!isFieldOpsView && (!isSpecialRemote(a) || a.special_type === "custom_remote") && a.status === "fulfilled" && (
                <button
                  type="button"
                  disabled={hasEntireShootEmailBeenSent(a) && !shootEmailNeedsUpdate(a)}
                  onClick={() => handleShootEmailAction(a)}
                  className={`ml-2 mt-3 rounded px-3 py-1 text-xs font-semibold ${
                    hasEntireShootEmailBeenSent(a) && !shootEmailNeedsUpdate(a)
                      ? "bg-slate-600 opacity-50"
                      : hasEntireShootEmailBeenSent(a)
                      ? "bg-yellow-600"
                      : "bg-green-700 hover:bg-green-600"
                  }`}
                >
                  {hasEntireShootEmailBeenSent(a)
                    ? shootEmailNeedsUpdate(a)
                      ? "Send Update to Crew"
                      : fulfilledButtonLabel(a)
                    : "Send Shoot Email"}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
) : (
  <div className="space-y-3">
    {tabAssignments.map((a) => (
      <div
        key={a.id}
        className="w-full rounded border border-slate-700 bg-slate-800 p-4 text-left"
      >
        {exactAssignmentBlock(a, false)}

        <button
          type="button"
          onClick={async () => {
  if (!(await acquireEditLock(a))) return;

  if (a.special_type === "custom_remote") {
    openCustomRemoteEdit(a);
  } else if (a.title.toLowerCase() === "white house") {
    openWhiteHouseEdit(a);
  } else if (
    a.special_type === "capitol_hill" ||
    a.title.toLowerCase() === "capitol hill"
  ) {
    openCapitolHillEdit(a);
  } else if (isStandbyAssignment(a)) {
    openDcStbyEdit(a);
  } else {
    openDraft(a);
  }
}}
          className="mt-3 rounded bg-slate-700 px-3 py-1 text-xs hover:bg-slate-600"
        >
          Edit
        </button>

        {(activeTab === "today" || activeTab === "tomorrow") &&
  a.special_type !== "capitol_hill" &&
  a.title.toLowerCase() !== "capitol hill" &&
  assignmentTransmissionUnitLabels(a).length > 0 && (
    <button
      type="button"
      onClick={() => {
        setRemPickerAssignment(a);
        setSelectedRemId(a.rem_id || "");
        setSelectedRemIds(assignmentRemSelections(a).map((feed) => feed.rem_id));
        setCapitolRemPickerAssignmentId(null);
        setCapitolRemPickerPositionId(null);
      }}
      className={`ml-2 mt-3 rounded px-3 py-1 text-xs ${
        assignmentRemSelections(a).length
          ? "bg-slate-700 text-slate-200 hover:bg-slate-600"
          : "bg-cyan-700 hover:bg-cyan-600"
      }`}
    >
      {assignmentRemSelections(a).length
        ? `REM${assignmentRemSelections(a).length > 1 ? "s" : ""} ${assignmentRemSelections(a).map((feed) => feed.rem_id.replace("ECREM", "")).join(", ")}`
        : "Add REM"}
    </button>
  )}


        {canShowOmsButton(a) && (
            <button
              type="button"
              onClick={() => openOmsPicker(a)}
              className={`ml-2 mt-3 rounded px-3 py-1 text-xs font-semibold ${
                omsButtonLabel(a) === "Edit OMS #"
                  ? "bg-pink-950 text-pink-200 hover:bg-pink-900"
                  : "bg-pink-600 hover:bg-pink-500"
              }`}
            >
              {omsButtonLabel(a)}
            </button>
          )}

        {!isFieldOpsView && (!isSpecialRemote(a) || a.special_type === "custom_remote") && a.status === "fulfilled" && (
          <button
            type="button"
            disabled={hasEntireShootEmailBeenSent(a) && !shootEmailNeedsUpdate(a)}
            onClick={() => handleShootEmailAction(a)}
            className={`ml-2 mt-3 rounded px-3 py-1 text-xs font-semibold ${
              hasEntireShootEmailBeenSent(a) && !shootEmailNeedsUpdate(a)
                ? "bg-slate-600 opacity-50"
                : hasEntireShootEmailBeenSent(a)
                ? "bg-yellow-600"
                : "bg-green-700 hover:bg-green-600"
            }`}
          >
            {hasEntireShootEmailBeenSent(a)
              ? shootEmailNeedsUpdate(a)
                ? "Send Update to Crew"
                : fulfilledButtonLabel(a)
              : "Send Shoot Email"}
          </button>
        )}

        {a.status === "needs_crew" && a.missing_fields?.length ? (
          <div className="mt-3 rounded bg-yellow-950 p-2 text-xs text-yellow-200">
            Needs: {a.missing_fields.join(", ")}
          </div>
        ) : null}
      </div>
    ))}
  </div>
)}


{activeTab === "tomorrow" && (
  <div className="mt-4">
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
  <button
    onClick={async () => {
      const tomorrowDate = formatLongDate(tomorrowStr);
      const subject = `MS NOW Field CVG | ${tomorrowDate}`;

      const COVERAGE_CC = "fieldremotes@ms.now, transmission@versantmedia.com, ingest@versantmedia.com, archives@versantmedia.com"
      const stateNames: Record<string, string> = {
        Alabama: "AL",
        Alaska: "AK",
        Arizona: "AZ",
        Arkansas: "AR",
        California: "CA",
        Colorado: "CO",
        Connecticut: "CT",
        Delaware: "DE",
        Florida: "FL",
        Georgia: "GA",
        Hawaii: "HI",
        Idaho: "ID",
        Illinois: "IL",
        Indiana: "IN",
        Iowa: "IA",
        Kansas: "KS",
        Kentucky: "KY",
        Louisiana: "LA",
        Maine: "ME",
        Maryland: "MD",
        Massachusetts: "MA",
        Michigan: "MI",
        Minnesota: "MN",
        Mississippi: "MS",
        Missouri: "MO",
        Montana: "MT",
        Nebraska: "NE",
        Nevada: "NV",
        "New Hampshire": "NH",
        "New Jersey": "NJ",
        "New Mexico": "NM",
        "New York": "NY",
        "North Carolina": "NC",
        "North Dakota": "ND",
        Ohio: "OH",
        Oklahoma: "OK",
        Oregon: "OR",
        Pennsylvania: "PA",
        "Rhode Island": "RI",
        "South Carolina": "SC",
        "South Dakota": "SD",
        Tennessee: "TN",
        Texas: "TX",
        Utah: "UT",
        Vermont: "VT",
        Virginia: "VA",
        Washington: "WA",
        "West Virginia": "WV",
        Wisconsin: "WI",
        Wyoming: "WY",
      };

const formatLocationForEmail = (a: any) => {
  const raw = a.location_label || [a.city, a.state].filter(Boolean).join(", ");
  if (!raw) return "";

  let result = raw
    .replace(/,\s*United States$/i, "")
    .replace(/,\s*USA$/i, "")
    .replace(/\b\d{5}(?:-\d{4})?\b/g, "");

  result = result
    .replace(/\bWashington,\s*DC\b/gi, "__WASHINGTON_DC__")
    .replace(/\bWashington,\s*District of Columbia\b/gi, "__WASHINGTON_DC__");

};

      const emailLink = (email?: string | null) =>
        email ? `<a href="mailto:${email}">${email}</a>` : "";

      const htmlContact = (c: Contact) =>
        `${c.full_name}${c.phone ? ` | ${c.phone}` : ""}${
          c.email ? ` | ${emailLink(c.email)}` : ""
        }`;

const dedupedCrewLinesHtml = (a: Assignment) => {
  return combinedCrewEntries(a)
    .map(({ contact, label, isFreelance }) => {
      const freelance = isFreelance ? ` <i>(F/L)</i>` : "";

      return `<div>${label}: ${htmlContact(contact)}${freelance}</div>`;
    })
    .join("");
};

const transmissionHtml = (a: Assignment) => {
  if (noTxWindowNeeded(a)) return "";
  if (!a.transmission_details) return "";

  return a.transmission_details
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const match = line.match(
        /^(Fiber|LiveU|LiveU S\/N):\s*(.*?)(\s+\((Primary|Secondary)\))?$/i
      );

      if (!match) {
        return `<div>${line}</div>`;
      }

      const label = match[1];
      const value = match[2];
      const note = match[3] || "";

      return `<div>${label}: <b>${value}</b>${note}</div>`;
    })
    .join("");
};

const whiteHouseBlockHtml = (a: Assignment) => `
  <div style="font-family: Arial, sans-serif; font-size: 14px; margin-bottom: 18px;">
    <div><b><u>DC/White House</u></b></div>
    <div>Location: ${a.location_label || "White House"}</div>
    <div>Live Ready: 09:00 ET</div>

    ${uniquePersonnelByContact((a.assignment_personnel || [])
      .filter((p) => p.role === "reporter" && p.contacts?.full_name?.trim().toLowerCase() !== "n/a"))
      .map(
        (p) =>
          `<div>Talent: ${htmlContact(p.contacts)}${
            p.shift_start_et && p.shift_end_et
              ? ` | <i>${formatTime(p.shift_start_et)} ET-${formatTime(p.shift_end_et)} ET${(p.display_label === "Talent" || p.display_label === "Reporter") && p.shift_start_et?.slice(0,5) === "09:00" && p.shift_end_et?.slice(0,5) === "17:00" ? "/Lid" : ""}</i>`
              : ""
          }</div>`
      )
      .join("")}

    ${uniquePersonnelByContact((a.assignment_personnel || [])
      .filter((p) => p.role === "producer" && p.contacts?.full_name?.trim().toLowerCase() !== "n/a"))
      .map(
        (p) =>
          `<div>Producer: ${htmlContact(p.contacts)}${
            p.shift_start_et && p.shift_end_et
              ? ` | <i>${formatTime(p.shift_start_et)} ET-${formatTime(p.shift_end_et)} ET${p.display_label === "Producer" && p.shift_start_et?.slice(0,5) === "09:00" && p.shift_end_et?.slice(0,5) === "17:00" ? "/Lid" : ""}</i>`
              : ""
          }</div>`
      )
      .join("")}

    ${(a.assignment_personnel || [])
      .filter((p) => p.role === "photog")
      .map(
        (p) =>
          `<div>${p.display_label || "Photog"}: ${htmlContact(p.contacts)}</div>`
      )
      .join("")}

    ${transmissionHtml(a)}
    <div>TX Window: 08:45 ET - 18:00 ET</div>
  </div>
`;

const capitolHillBlockHtml = (a: Assignment) => {
  const payload: any = a.special_payload || {};
  const reporters = payload.reporters || [];
  const positions: CapitolPositionBlock[] = payload.positions || [];

  const selectedReporterIds = (a.assignment_personnel || [])
    .filter((p) => p.role === "reporter" && p.contacts?.full_name?.trim().toLowerCase() !== "n/a")
    .map((p) => p.contact_id);

  const viaBureauIds = reporters
    .filter((r: any) => r.via_bureau)
    .map((r: any) => r.contact_id);

  const allReporterHitsViaBureau =
    selectedReporterIds.length > 0 &&
    selectedReporterIds.every((id) => viaBureauIds.includes(id));

return `
  <div style="font-family: Arial, sans-serif; font-size: 14px; margin-bottom: 18px;">
    <div>
      <b><u>DC/Capitol Hill</u></b>${
        allReporterHitsViaBureau
          ? ` <i>*All talent hits via DC Bureau</i>`
          : ""
      }
    </div>

    ${(a.assignment_personnel || [])
      .filter(
        (p) =>
          p.role === "reporter" &&
          p.contacts?.full_name?.trim().toLowerCase() !== "n/a"
      )
      .map((p) => {
        const isViaBureau = viaBureauIds.includes(p.contact_id);

        return `<div>Talent: ${htmlContact(p.contacts)}${
          p.shift_start_et && p.shift_end_et
            ? ` | <i>${formatTime(p.shift_start_et)} ET-${formatTime(
                p.shift_end_et
              )} ET</i>`
            : ""
        }${
          !allReporterHitsViaBureau && isViaBureau
            ? ` <i>*hits via DC Bureau</i>`
            : ""
        }</div>`;
      })
      .join("")}

    ${(a.assignment_personnel || [])
      .filter(
        (p) =>
          p.role === "producer" &&
          p.contacts?.full_name?.trim().toLowerCase() !== "n/a"
      )
      .map((p) => `<div>Producer: ${htmlContact(p.contacts)}</div>`)
      .join("")}

    ${orderedCapitolPositions(positions)
      .map((position) => {
        const photogAm = getContactById(position.photogAm);
        const photogPm = getContactById(position.photogPm);

        const useFiber =
          (position.position === "Russell Rotunda" ||
            position.position === "Cannon Rotunda") &&
          !position.useLiveU;

        const fiber = capitolFiberForPosition(position.position);

        const liveU =
          useFiber && position.position === "Russell Rotunda"
            ? "DC-7"
            : photogAm?.default_liveu ||
              photogPm?.default_liveu ||
              "";

        return `
          <br/>
          <div><b><i>*${position.displayName || position.position}</i></b></div>
          <div>Live Ready: ${formatTime(position.liveReady)} ET</div>

          ${
            photogAm
              ? `<div>${
                  photogPm ? "Photog AM" : "Photog"
                }: ${htmlContact(photogAm)}</div>`
              : ""
          }

          ${
            photogPm && photogPm.id !== photogAm?.id
              ? `<div>Photog PM: ${htmlContact(photogPm)}</div>`
              : ""
          }

          ${
            useFiber
              ? `
                <div>Fiber: <b>${fiber}</b> (Primary)</div>
                <div>LiveU: <b>${liveU || "TBD"}</b> (Secondary)</div>
              `
              : `
                <div>LiveU: <b>${liveU || "TBD"}</b></div>
              `
          }

          <div>TX Window: ${formatTime(
            capitolTxStartFromLiveReady(position.liveReady)
          )} ET - ${formatTime(
            capitolTxEndFromPosition(position)
          )} ET</div>
        `;
      })
      .join("")}
  </div>
`;
};

      const normalBlockHtml = (a: Assignment) => {
        const localTz = localTzByState[a.state || ""] || "ET";
        const liveLocal = localTimeFromET(a.live_ready_time_et, a.state);
        const rollLocal = localTimeFromET(a.roll_time_et, a.state);

        return `
          <div style="font-family: Arial, sans-serif; font-size: 14px; margin-bottom: 18px;">
            <div><b><u>${a.state ? `${a.state}/` : ""}${displayAssignmentTitle(a)}</u></b></div>
            Location: ${
  coverageLocation(a) || "Location TBD"
}

            ${
              isStandbyAssignment(a)
                ? ""
                : a.assignment_day_type === "live"
                ? `
                  ${a.state === "INTL" ? "" : `<div>On Site: ${onSiteTimeForAssignment(a)} ${localTz}</div>`}
                  <div>Live Ready: ${liveReadyWithHardOut(a)}</div>
                `
                : `
                  <div>Roll Time: ${formatTime(a.roll_time_et)} ET${
                    rollLocal ? ` | ${rollLocal}` : ""
                  }</div>
                `
            }

            ${dedupedCrewLinesHtml(a)}

            
            ${transmissionHtml(a)}

            ${displayTxWindow(a) ? `<div>TX Window: ${displayTxWindow(a)}</div>` : noTxWindowNeeded(a) ? `<div><b>No TX Window Needed</b></div>` : ""}
            ${a.oms_number && !noTxWindowNeeded(a) ? `<div><b>OMS #${a.oms_number}</b></div>` : ""}
          </div>
        `;
      };

      const assignmentBlockHtml = (a: Assignment) => {
        if (a.title.toLowerCase() === "white house") return whiteHouseBlockHtml(a);

        if (
          a.special_type === "capitol_hill" ||
          a.title.toLowerCase() === "capitol hill"
        ) {
          return capitolHillBlockHtml(a);
        }

        return normalBlockHtml(a);
      };

      const header = `
        <div style="font-family: Arial, sans-serif; font-size: 14px; margin-bottom: 20px;">
          <div><b>${subject}</b></div>
          <div>MS NOW Assignment Desk: 646-832-1010</div>
          <div>Slack Home: <a href="https://versantmedia.enterprise.slack.com/docs/T08T89577JA/F09K3FPT45R">#ms-assignmentdesk</a></div>
          <br/>
          <div>NOTE: Crews call into Versant Transmission at 201-735-4300. To feed video into WG-A, please call Ingest at 201-735-3333.</div>
          <br/>
          <div><i>For updates or questions, please reach out to MS NOW Newsgathering Logistics at <a href="mailto:logistics@ms.now">logistics@ms.now</a> or 646-832-1020.</i></div>
          <br/>
        </div>
      `;

      const body = tomorrowAssignments.map(assignmentBlockHtml).join("");
      const footer = `<div style="font-family: Arial, sans-serif; font-size: 14px;">## ## ##</div>`;
      const html = header + body + footer;

      const text = html
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/div>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

      const toEmails = Array.from(
  new Set(
    tomorrowAssignments.flatMap((a) =>
      (a.assignment_personnel || [])
        .filter(
          (p) =>
            p.contacts?.staff_or_freelance !== "freelance" &&
            (p.role === "producer" ||
              p.role === "photog" ||
              p.role === "audio" ||
              p.role === "reporter_producer")
        )
        .map((p) => p.contacts?.email)
        .filter(Boolean)
    )
  )
) as string[];

      localStorage.setItem("coverageEmailTo", toEmails.join(","));
      localStorage.setItem("coverageEmailCc", COVERAGE_CC);
      localStorage.setItem("coverageEmailSubject", subject);

      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([text], { type: "text/plain" }),
        }),
      ]);

      window.open(
  `mailto:${toEmails.join(",")}?cc=${encodeURIComponent(
    COVERAGE_CC
  )}&subject=${encodeURIComponent(subject)}`,
  "_blank"
);

      setStatus("Coverage copied. Email draft opened with To/CC/Subject ✅");
    }}
    className="w-full rounded bg-emerald-700 p-2 font-semibold"
  >
    Send Coverage Email
  </button>
  <button
    type="button"
    onClick={copyTomorrowToSlack}
    className="rounded bg-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-600"
  >
    Copy to Slack
  </button>
    </div>
  </div>
  
  )}
  </>}
</section>
</div>
{liveNotice && (
  <div className="fixed bottom-4 right-4 z-50 rounded-xl border border-cyan-700 bg-slate-950 px-4 py-3 text-sm text-cyan-200 shadow-xl">
    {liveNotice}
  </div>
)}
</main>
);
}
