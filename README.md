# Attendance

GPS punch in/out, daily activity sheets, expense claims, and a simple payroll view.

Stack: **Next.js + TypeScript + Tailwind + Supabase** (same idea as the sports booking app, **separate** project).

## Setup

1. `.env.local` (already set for the Attendance app project):

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_publishable_anon_key
NEXT_PUBLIC_VAPID_PUBLIC_KEY=your_vapid_public_key
VAPID_PRIVATE_KEY=your_vapid_private_key
VAPID_SUBJECT=mailto:you@example.com
```

Generate a VAPID pair with `npx web-push generate-vapid-keys`. Restart `npm run dev` after changing env.

2. In Supabase: **SQL Editor → New query**, paste [`db/schema.sql`](db/schema.sql), click **Run**. If the project was already set up, also run [`db/device-lock.sql`](db/device-lock.sql) and [`db/push.sql`](db/push.sql).

3. Start the app:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in.

- Admin: `admin@company.test`
- Manager: `meera@company.test`
- Staff: `riya@company.test` or `arjun@company.test`
- Password: `attend123`

Admin and manager land on Team. Employees land on Punch. Punches, activity, and expenses save in this Supabase project.

## Rules (Asia/Kolkata)

- Shift start `10:00`, grace `15` minutes → punch after `10:15` is **late**
- First punch at or after `13:00`, or worked time under 4 hours, is **half day**
- Late penalty ₹200; half day pays 50% of daily rate
- Approved expenses are added to payroll
- Device lock is currently off while testing
- Admin and manager see login/logout in the bell. Enable **phone alerts** there to get the same message as a push notification.

## Phone push

Web push is free. Manager or admin must allow notifications on that browser/phone.

- Desktop Chrome / Android Chrome: open the site, sign in, tap the bell, **Enable phone alerts**
- iPhone: Share → Add to Home Screen, open the installed app, then enable alerts
- HTTPS is required except on `localhost`

On Netlify, keep `VAPID_PRIVATE_KEY` marked as a secret. `NEXT_PUBLIC_*` values are public by design; [`netlify.toml`](netlify.toml) excludes those names from secret scanning so the client bundle can include them.
