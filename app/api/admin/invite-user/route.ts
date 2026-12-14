import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

type MissionControlUserType = "admin" | "logistics" | "desk";

const getClientsAndCaller = async (request: NextRequest) => {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase server environment variables are not configured.");
  }

  const authorization = request.headers.get("authorization") || "";
  const accessToken = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";

  if (!accessToken) {
    return { error: NextResponse.json({ error: "Not authenticated." }, { status: 401 }) };
  }

  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const {
    data: { user },
    error: userError,
  } = await adminClient.auth.getUser(accessToken);

  if (userError || !user) {
    return { error: NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }) };
  }

  const { data: callerRole, error: roleError } = await adminClient
    .from("mission_control_users")
    .select("user_type")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError || callerRole?.user_type !== "admin") {
    return { error: NextResponse.json({ error: "Admin access required." }, { status: 403 }) };
  }

  return { adminClient, user };
};

export async function GET(request: NextRequest) {
  try {
    const auth = await getClientsAndCaller(request);
    if ("error" in auth) return auth.error;

    const { adminClient } = auth;

    const { data: profiles, error: profilesError } = await adminClient
      .from("mission_control_users")
      .select("user_id, email, user_type, created_at")
      .order("email", { ascending: true });

    if (profilesError) {
      return NextResponse.json({ error: profilesError.message }, { status: 500 });
    }

    const { data: authUsers, error: authUsersError } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });

    if (authUsersError) {
      return NextResponse.json({ error: authUsersError.message }, { status: 500 });
    }

    const authById = new Map(authUsers.users.map((u) => [u.id, u]));

    const users = (profiles || []).map((profile) => {
      const authUser = authById.get(profile.user_id);
      const metadata = authUser?.user_metadata || {};
      const displayName =
        metadata.full_name ||
        metadata.name ||
        metadata.display_name ||
        metadata.fullName ||
        null;

      return {
        ...profile,
        email: profile.email || authUser?.email || "",
        display_name: displayName,
      };
    });

    return NextResponse.json({ ok: true, users });
  } catch (error: any) {
    console.error("Mission Control list-users route error:", error);
    return NextResponse.json(
      { error: error?.message || "Could not load Mission Control users." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await getClientsAndCaller(request);
    if ("error" in auth) return auth.error;

    const { adminClient } = auth;
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const userType = String(body?.userType || "desk") as MissionControlUserType;

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    if (!( ["admin", "logistics", "desk"] as const).includes(userType)) {
      return NextResponse.json({ error: "Invalid Mission Control access level." }, { status: 400 });
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;

    const { data: inviteData, error: inviteError } =
      await adminClient.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${siteUrl}/reset-password`,
        data: name ? { full_name: name, name } : undefined,
      });

    if (inviteError) {
      return NextResponse.json({ error: inviteError.message }, { status: 400 });
    }

    const invitedUser = inviteData.user;
    if (!invitedUser?.id) {
      return NextResponse.json(
        { error: "Supabase did not return the invited user's ID." },
        { status: 500 }
      );
    }

    const { error: profileError } = await adminClient
      .from("mission_control_users")
      .upsert(
        {
          user_id: invitedUser.id,
          email,
          user_type: userType,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (profileError) {
      return NextResponse.json(
        {
          error: `Invite was sent, but Mission Control access could not be saved: ${profileError.message}`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      userId: invitedUser.id,
      email,
      display_name: name || null,
      userType,
    });
  } catch (error: any) {
    console.error("Mission Control invite-user route error:", error);
    return NextResponse.json(
      { error: error?.message || "Could not invite Mission Control user." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await getClientsAndCaller(request);
    if ("error" in auth) return auth.error;

    const { adminClient, user } = auth;
    const body = await request.json();
    const userId = String(body?.userId || "").trim();

    if (!userId) {
      return NextResponse.json({ error: "User ID is required." }, { status: 400 });
    }
    if (userId === user.id) {
      return NextResponse.json(
        { error: "You cannot delete your own signed-in account." },
        { status: 400 }
      );
    }

    const { error: profileDeleteError } = await adminClient
      .from("mission_control_users")
      .delete()
      .eq("user_id", userId);

    if (profileDeleteError) {
      return NextResponse.json({ error: profileDeleteError.message }, { status: 500 });
    }

    const { error: authDeleteError } = await adminClient.auth.admin.deleteUser(userId);
    if (authDeleteError) {
      return NextResponse.json({ error: authDeleteError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error("Mission Control delete-user route error:", error);
    return NextResponse.json(
      { error: error?.message || "Could not delete Mission Control user." },
      { status: 500 }
    );
  }
}
