# Reloan web

React + Vite + Tailwind CSS v4 front end for the loan management system.

```bash
npm install
cp .env.example .env
npm run dev
```

- `/login` has separate Borrower (phone) and Staff (company email) tabs.
- `/api` is proxied to `http://localhost:3000` (see `vite.config.ts`).
- Mock data in `src/data/mock.ts` mirrors the Prisma schema; replace it with API calls.
