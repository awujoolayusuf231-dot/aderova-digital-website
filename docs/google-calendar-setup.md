# Google Calendar integration setup

Phase 5 adds owner-authorized Google OAuth and automatic calendar events for confirmed consultations.

## 1. Configure Google Cloud

1. Open the Google Cloud project used for Aderova.
2. Enable **Google Calendar API**.
3. Configure the OAuth consent screen and add the Google account that owns the calendar as a test user if the app remains in testing.
4. Create an OAuth 2.0 **Web application** client.
5. Add this exact authorised redirect URI:

   `https://aderova.online/api/integrations/google-calendar/callback`

6. Keep the client ID and client secret private.

The integration requests `openid`, `email`, and `https://www.googleapis.com/auth/calendar.events`. The owner chooses the Google account during the OAuth consent flow.

## 2. Add Vercel environment variables

Add these to the Aderova website project in Vercel (Production and Preview as appropriate):

- `GOOGLE_CALENDAR_CLIENT_ID` — OAuth web client ID.
- `GOOGLE_CALENDAR_CLIENT_SECRET` — OAuth web client secret.
- `GOOGLE_CALENDAR_REDIRECT_URI` — `https://aderova.online/api/integrations/google-calendar/callback`.
- `GOOGLE_CALENDAR_ENCRYPTION_KEY` — a dedicated 32-byte key encoded as base64.
- `GOOGLE_CALENDAR_ID` — optional; defaults to `primary`.

Generate the encryption key locally with:

```bash
openssl rand -base64 32
```

Do not commit the generated key, place it in client-side variables, or send it in chat. Store it only in Vercel environment variables. Keep a secure backup: losing it means the saved refresh token must be reconnected.

## 3. Connect the calendar

After the environment variables are saved and the deployment is live:

1. Sign in to the Aderova admin workspace as the owner or an admin.
2. Open **Settings → Integrations & configuration → Google Calendar**.
3. Select **Connect Google Calendar** and approve access.
4. Return to Settings and confirm the connected Google account is shown.

## 4. Booking behaviour

- Auto-confirmed public and AI-assisted bookings create a Google Calendar event and invite the visitor by email through Google Calendar.
- Bookings requiring owner approval are added only after the owner approves them.
- Existing Resend booking emails and appointment records remain authoritative.
- Calendar errors do not cancel or roll back a valid booking; the appointment is marked for calendar-sync attention in the admin appointments view.
- Event IDs are deterministic per appointment so retries do not create duplicate calendar events.

Apply the accompanying Supabase migration before enabling this integration. The calendar connection table is service-role-only, and the OAuth refresh token is encrypted at rest with AES-256-GCM.
