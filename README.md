# Aderova Digital

International-facing digital growth and technology agency website.

## Project direction
- Canonical website domain: **https://aderova.online**
- Premium charcoal, signature red and warm-white visual identity.
- Conversion-led copy structured with AIDA and PAS.
- Responsive, accessible, mobile-first experience.
- Progressive Web App foundation.
- Next.js App Router + TypeScript + Tailwind CSS.
- Dedicated Supabase backend for lead management, conversations, proposals, appointments and AI knowledge.
- Vercel deployment is intentionally deferred until the full project passes production checks.

## Backend
The dedicated Supabase project is **Aderova-Digital-Platform** in `eu-west-1`.

- Project reference: `kovdlitaixdjvqxzyzlh`
- API URL: `https://kovdlitaixdjvqxzyzlh.supabase.co`
- Initial database schema has been applied and verified.
- All public-schema application tables have Row Level Security enabled.
- Public website lead submissions are designed to be written from the Next.js server using the service-role key. Never expose that key to the browser or commit it.
- Staff access is based on trusted `app_metadata.role` claims. Do not use editable user metadata for authorization.
- The initial owner account and role assignment must be configured before opening the admin dashboard.

## Local development
```bash
npm install
npm run dev
```

## Environment variables
Copy `.env.example` to `.env.local` locally. In Vercel, add each variable separately under Project Settings → Environment Variables; never upload or commit the local `.env` file.

Required production settings:
- `NEXT_PUBLIC_SITE_URL=https://aderova.online`
- `NEXT_PUBLIC_SUPABASE_URL=https://kovdlitaixdjvqxzyzlh.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Supabase publishable key)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only secret; never prefix with `NEXT_PUBLIC_`)
- `LEAD_IP_HASH_SECRET` (long random secret for privacy-preserving lead abuse controls)
- `CRON_SECRET` (long random secret for scheduled lead email processing)
- `OPENAI_API_KEY` (server-only secret for the website AI assistant)
- `OPENAI_MODEL` (optional; defaults to `gpt-4.1-mini`)
- `ADEROVA_PULSE_METRICS_URL=https://atdpobwfhzravvkcsdxc.supabase.co/functions/v1/agency-public-metrics`
- `ADEROVA_PULSE_METRICS_TOKEN` (server-only shared secret; must match `ADEROVA_WEBSITE_METRICS_TOKEN` in Aderova Pulse Supabase Edge Function secrets)
- `OPENAI_MODEL` (optional; defaults to `gpt-6.3-astra` in the assistant route)

Optional lead email delivery:
- `RESEND_API_KEY`
- `LEADS_FROM_EMAIL` (a verified sender on the configured email domain)
- `LEADS_TO_EMAIL`

The publishable key is safe for browser-side use; the service-role key is not. Never send secrets in chat or commit real credentials.

### Supabase Auth URL configuration
Set the Supabase Auth Site URL to `https://aderova.online` and add `https://aderova.online/auth/callback` to the allowed redirect URLs. Add the matching Vercel preview callback only if preview authentication is required. Configure a production SMTP provider before relying on invitation or sign-in email delivery.

## Quality checks
```bash
npm run lint
npm run typecheck
npm run build
```

## Deployment
Deploy to Vercel only after the public site, admin authentication, backend integrations, AI assistant, PWA, security checks and production build have been verified and the owner explicitly approves production deployment.


## Aderova Pulse CRM metrics bridge
The website reads only a small set of aggregate Pulse metrics through a server-side Next.js route. The Pulse Edge Function is restricted to requests from `https://aderova.online` and requires a shared secret header. It returns counts and currency-grouped totals only; customer names, email addresses, order numbers and lead records are never returned.

Configure `ADEROVA_WEBSITE_METRICS_TOKEN` as a Supabase Edge Function secret in the Pulse project and configure the exact same random 32-byte token as `ADEROVA_PULSE_METRICS_TOKEN` in the Aderova Digital Vercel project. The public endpoint URL is `https://atdpobwfhzravvkcsdxc.supabase.co/functions/v1/agency-public-metrics`. Keep the token server-only; never use a `NEXT_PUBLIC_` name. After adding Vercel Preview variables, redeploy the Preview deployment.
