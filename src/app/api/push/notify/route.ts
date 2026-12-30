import { sendNotification, setVapidDetails } from "web-push";
import { getServerSupabase } from "@/lib/supabase-server";

type PushRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
  user_id: string;
};

export async function POST(request: Request) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@company.test";
  if (!publicKey || !privateKey) {
    return Response.json({ error: "Push is not configured" }, { status: 500 });
  }

  const body = (await request.json()) as {
    title?: string;
    message?: string;
    excludeUserId?: string;
  };
  if (!body.message) {
    return Response.json({ error: "Missing message" }, { status: 400 });
  }

  setVapidDetails(subject, publicKey, privateKey);

  const supabase = getServerSupabase();
  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth, user_id");
  if (error) {
    return Response.json({ error: error.message, sent: 0 }, { status: 200 });
  }

  const payload = JSON.stringify({
    title: body.title || "Attendance",
    body: body.message,
    url: "/team",
  });

  let sent = 0;
  for (const row of (data ?? []) as PushRow[]) {
    if (body.excludeUserId && row.user_id === body.excludeUserId) continue;
    try {
      await sendNotification(
        {
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh, auth: row.auth },
        },
        payload,
      );
      sent += 1;
    } catch (err) {
      const status = typeof err === "object" && err && "statusCode" in err ? Number(err.statusCode) : 0;
      if (status === 404 || status === 410) {
        await supabase.from("push_subscriptions").delete().eq("endpoint", row.endpoint);
      }
    }
  }

  return Response.json({ ok: true, sent });
}
