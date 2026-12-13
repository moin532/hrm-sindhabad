# hrm-sindhabad

Electi HR (Sindabad / Master Key) — NestJS API + Next.js web.

## Quick start (local frontend + production API)

Use this when you only want the UI locally against live production:

```bash
# 1) Install
npm install

# 2) Point web at production API
cp apps/web/.env.example apps/web/.env.local
# NEXT_PUBLIC_API_URL=https://hr.electi.sa/api

# 3) Run frontend only
cd apps/web
npm run dev
# open http://localhost:3034  (or the port Next prints)
```

Login with your production credentials. Data comes from `https://hr.electi.sa/api`.

## Full local stack (frontend + backend)

```bash
npm install

# API env
cp apps/api/.env.example apps/api/.env
# set DATABASE_URL, JWT secrets, SMTP if needed

cd apps/api
npx prisma db push
npx prisma db seed   # optional demo data
npm run start:dev    # default http://127.0.0.1:4001 (or PORT in .env)

# Web — for local API instead of production, edit .env.local:
# NEXT_PUBLIC_API_URL=http://127.0.0.1:4001/api
cd apps/web
npm run dev
```

## Production URLs

| Service | URL |
|---------|-----|
| Web | https://hr.electi.sa |
| API | https://hr.electi.sa/api |

## Notes

- Do not commit `.env` / `.env.local` (secrets).
- Audit markdown reports (`HRMS_*.md`) are gitignored.
