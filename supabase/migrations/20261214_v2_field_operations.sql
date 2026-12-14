-- Mission Control V2: additive field-operations foundation.
-- This migration deliberately leaves existing assignments, contacts, personnel,
-- REM feeds, and V1 account types untouched.

create extension if not exists pgcrypto;

alter table public.mission_control_users
  add column if not exists portal_role text,
  add column if not exists region_scope text,
  add column if not exists contact_id uuid references public.contacts(id) on delete set null;

alter table public.contacts
  add column if not exists field_ops_region text;
alter table public.contacts
  drop constraint if exists contacts_field_ops_region_check;
alter table public.contacts
  add constraint contacts_field_ops_region_check check (
    field_ops_region is null or field_ops_region in ('dc', 'west_coast')
  );

alter table public.assignments
  add column if not exists revision integer not null default 1,
  add column if not exists fulfilled_by_user_id uuid,
  add column if not exists fulfilled_by_name text,
  add column if not exists fulfilled_at timestamptz,
  add column if not exists last_edited_by_user_id uuid,
  add column if not exists last_edited_by_name text,
  add column if not exists last_edited_at timestamptz;

create table if not exists public.staff_availability (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts(id) on delete cascade,
  availability_date date not null,
  status text not null default 'available'
    check (status in ('available', 'unavailable', 'working', 'traveling', 'off')),
  effective_location_label text,
  effective_city text,
  effective_state text,
  effective_latitude double precision,
  effective_longitude double precision,
  note text,
  created_by_user_id uuid,
  updated_by_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (contact_id, availability_date)
);

create index if not exists staff_availability_date_idx
  on public.staff_availability (availability_date, status);
create index if not exists staff_availability_contact_date_idx
  on public.staff_availability (contact_id, availability_date);

create table if not exists public.assignment_check_ins (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  assignment_personnel_id uuid references public.assignment_personnel(id) on delete set null,
  checked_in_at timestamptz not null default now(),
  checked_in_by_user_id uuid,
  checked_in_by_name text,
  note text,
  unique (assignment_id, contact_id)
);

create index if not exists assignment_check_ins_assignment_idx
  on public.assignment_check_ins (assignment_id, checked_in_at);

create table if not exists public.assignment_change_events (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid references public.assignments(id) on delete cascade,
  action text not null,
  summary text,
  actor_user_id uuid,
  actor_name text,
  actor_email text,
  before_snapshot jsonb,
  after_snapshot jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists assignment_change_events_assignment_idx
  on public.assignment_change_events (assignment_id, created_at desc);

create table if not exists public.mission_control_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_contact_id uuid references public.contacts(id) on delete cascade,
  recipient_user_id uuid,
  assignment_id uuid references public.assignments(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mission_control_notifications_recipient_idx
  on public.mission_control_notifications (recipient_user_id, read_at, created_at desc);

-- Use portal_role for new V2 views. The original user_type column remains
-- intact so V1 access continues to work during the transition.
alter table public.mission_control_users
  drop constraint if exists mission_control_users_portal_role_check;
alter table public.mission_control_users
  add constraint mission_control_users_portal_role_check check (
    portal_role is null or portal_role in (
      'admin', 'logistics', 'desk', 'field_ops', 'dc_field_ops',
      'west_coast_field_ops', 'producer', 'reporter', 'staff_photog'
    )
  );

alter table public.mission_control_users
  drop constraint if exists mission_control_users_region_scope_check;
alter table public.mission_control_users
  add constraint mission_control_users_region_scope_check check (
    region_scope is null or region_scope in ('all', 'dc', 'west_coast')
  );

-- Backfill existing users into V2 without changing their V1 role.
update public.mission_control_users
set portal_role = user_type::text,
    region_scope = case when user_type::text in ('admin', 'logistics') then 'all' else null end
where portal_role is null;

-- These V2 tables are intentionally private by default. Add policies suited to
-- your existing auth/RLS model before granting direct browser writes. The V2
-- server routes use the service-role key only after validating the caller.
alter table public.staff_availability enable row level security;
alter table public.assignment_check_ins enable row level security;
alter table public.assignment_change_events enable row level security;
alter table public.mission_control_notifications enable row level security;
