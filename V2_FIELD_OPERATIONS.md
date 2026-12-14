# Mission Control V2: Field Operations

This first V2 layer is additive. It does not replace the V1 assignment, crew,
work-order, REM, email, or freelancer workflows.

## One-time Supabase deployment

Run `supabase/migrations/20261214_v2_field_operations.sql` in the Supabase SQL
editor before deploying the code. It adds:

- `portal_role`, regional scope, and a contact link to Mission Control accounts
- a date-specific staff availability and effective-location calendar
- assignment check-ins and producer-facing notifications
- assignment change events and V2 assignment attribution columns
- a `field_ops_region` column for staff photogs (`dc` or `west_coast`)

Existing users are automatically backfilled into their current V1 role.

## V2 access setup

1. Deploy the migration.
2. Deploy the app.
3. As an admin, open `/operations` and choose **Manage** under **V2 view access**.
4. Set each account's V2 view and link Producer, Reporter, and Staff Photog
   accounts to their contact record.
5. For staff photogs, set `contacts.field_ops_region` to `dc` or `west_coast`
   where regional edit restrictions are required. Staff without this value fall
   back to their base-state region.

## Current V2 routes

- `/operations` — Field Ops calendar for Admin, Logistics, Field Ops, DC Field
  Ops, and West Coast Field Ops; individual schedule/call-sheet dashboard for
  Producer, Reporter, and Staff Photog accounts.
- `/api/v2/bootstrap` — scoped schedule, crew, REM, availability, check-in,
  and notification data.
- `/api/v2/availability` — availability/effective-location updates, restricted
  by Field Ops role and region.
- `/api/v2/staff-assignment` — Field Ops staff-photog assignment with an
  update flag for sent work orders.
- `/api/v2/check-in` — on-scene check-in plus assigned-producer notification.

Travel estimates in the staff picker are deliberately operational estimates,
not live flight data: nearby crews use drive time; distant crews use a buffered
air-travel estimate based on straight-line distance.
