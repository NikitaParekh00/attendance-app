import { getServerSupabase } from "@/lib/supabase-server";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    userId?: string;
    endpoint?: string;
    p256dh?: string;
    auth?: string;
  };

  if (!body.userId || !body.endpoint || !body.p256dh || !body.auth) {
    return Response.json({ error: "Missing subscription fields" }, { status: 400 });
  }

  const supabase = getServerSupabase();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", body.userId)
    .maybeSingle();

  if (profileError) return Response.json({ error: profileError.message }, { status: 500 });
  if (!profile || (profile.role !== "admin" && profile.role !== "manager")) {
    return Response.json({ error: "Only managers and admin can enable push" }, { status: 403 });
  }

  const { error } = await supabase.from("push_subscriptions").upsert({
    endpoint: body.endpoint,
    user_id: body.userId,
    p256dh: body.p256dh,
    auth: body.auth,
  });

  if (error) {
    const missing = error.message.toLowerCase().includes("push_subscriptions");
    return Response.json(
      {
        error: missing
          ? "Push table is missing. Run db/push.sql in the Supabase SQL Editor."
          : error.message,
      },
      { status: 500 },
    );
  }

  return Response.json({ ok: true });
}
