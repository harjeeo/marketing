# Marketing Automation SaaS — WhatsApp Marketing (Local MVP)

Scoped-down build for local, single-user use: Auth/Workspace foundation +
WhatsApp Marketing module (accounts, templates, contacts, campaigns, inbox).

## Stack

- Frontend: Next.js + TypeScript + Hugeicons
- Backend: NestJS + Prisma + PostgreSQL + Redis/BullMQ
- Storage: local disk (swap to Cloudflare R2 later via `STORAGE_DRIVER`)

## Local Setup

1. Start Postgres + Redis:
   ```bash
   docker compose up -d
   ```

2. Backend:
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npx prisma migrate dev --name init
   npm run start:dev
   ```
   Runs on http://localhost:4000

3. Frontend:
   ```bash
   cd frontend
   cp .env.local.example .env.local
   npm install
   npm run dev
   ```
   Runs on http://localhost:3000

## First Use

1. Open http://localhost:3000 → sign up (creates your workspace, you become Owner).
2. Go to **WhatsApp Accounts** → connect a Meta WhatsApp Business Cloud API number
   (needs a Meta developer app + test/production phone number).
3. Add **Templates**, **Contacts**, then create and launch a **Campaign**.
4. Message delivery/read status updates arrive via the `/webhooks/whatsapp`
   endpoint once you configure that URL in your Meta app's webhook settings
   (use a tunnel like `ngrok` for local testing).

## Notes

- Only the WhatsApp Marketing module is implemented. Other modules from the
  original product spec (CRM, Social Media, AI Assistant, Billing, etc.) are
  intentionally out of scope for now.
- WhatsApp access tokens are encrypted at rest (`TOKEN_ENCRYPTION_KEY` env var
  — change it before any real deployment).
- Moving to a server later only requires changing environment variables
  (`DATABASE_URL`, `REDIS_HOST`, `STORAGE_DRIVER`) — no code changes needed.
