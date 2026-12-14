import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const jsonError = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });

export async function PATCH(request: NextRequest) {
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonError("Server configuration is incomplete.", 500);
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return jsonError("Unauthorized.", 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: callerData, error: callerError } = await admin.auth.getUser(token);
  if (callerError || !callerData.user) return jsonError("Unauthorized.", 401);

  const { data: callerProfile, error: profileError } = await admin
    .from("mission_control_users")
    .select("user_type")
    .eq("user_id", callerData.user.id)
    .maybeSingle();
  if (profileError || callerProfile?.user_type !== "admin") {
    return jsonError("Admin access is required.", 403);
  }

  const body = await request.json().catch(() => null);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!userId || !email) return jsonError("A user and email address are required.");

  const { data: updatedUser, error: authError } = await admin.auth.admin.updateUserById(userId, {
    email,
    user_metadata: { full_name: name || undefined },
  });
  if (authError) return jsonError(authError.message, 400);

  const { error: userRowError } = await admin
    .from("mission_control_users")
    .update({
      email,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (userRowError) return jsonError(userRowError.message, 400);

  return NextResponse.json({
    user: {
      id: updatedUser.user.id,
      email: updatedUser.user.email,
      display_name: updatedUser.user.user_metadata?.full_name || null,
    },
  });
}
