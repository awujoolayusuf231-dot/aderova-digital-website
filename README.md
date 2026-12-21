# Aderova Digital

International-facing digital growth and technology agency website.

## Project direction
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
``

## Environment variables
Copy `.env.example` to `.env.local` and configure the values from the Supabase project settings.

Required for lead persistence:
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only; never prefix with `NEXT_PUBLIC_`)

The publishable key is intended only for browser-side Supabase operations when those are introduced. Optional Resend variables enable email notifications after a lead has been safely stored.

Never commit real credentials, tokens, private keys or customer data.

## Quality checks
```bash
npm run lint
npm run typecheck
npm run build
``

## Deployment
Deploy to Vercel only after the public site, admin authentication, backend integrations, AI assistant, PWA, security checks and production build have been verified.
