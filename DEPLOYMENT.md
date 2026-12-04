# Access360 — Deployment Guide

## Why Vercel said "cannot find the main branch"

The GitHub repository was empty — it had no commits and no `main` branch at all,
so there was nothing for Vercel to import. Once the project is pushed to the
`main` branch, Vercel can find it normally.

## Important: SQLite + Vercel compatibility

Access360's backend is a long-running Express server that stores everything in
a local SQLite file (`server/access360.db`). Vercel runs code as short-lived
serverless functions with an **ephemeral filesystem**:

- The SQLite database file would be wiped between requests/restarts — users,
  passes and logs would not persist.
- A permanently-running Express server does not fit Vercel's function model
  without a rewrite.

So: **deploy the frontend on Vercel, and the backend on a host with a real
persistent disk.** No design or functionality changes are needed.

## Vercel-only mode (built in)

The project also runs **entirely on Vercel** — `api/index.js` hands every
`/api/*` request to the Express app as a serverless function, and `vercel.json`
builds the frontend from the same repo. Register/Login/passes all work.

One Vercel platform limit to know: the SQLite database lives in the function's
temporary storage (`/tmp`), so **data can reset when the deployment restarts or
a fresh instance starts** — accounts may need to be re-created. That is a
Vercel limitation, not an app bug. For data that must never reset, use the
split or single-host setups below (persistent disk).

## Recommended setup for permanent data

### 1. Backend → Render or Railway (persistent disk)

1. Create a Web Service from this repo.
2. Root directory: `server` · Build: `npm install` · Start: `npm start`
3. Attach a persistent disk mounted at the `server` folder (so
   `access360.db` and `.env` survive restarts).
4. Environment: `NODE_ENV=production`, `SEED_DEMO=false` (the JWT secret and
   demo accounts are generated automatically on first start otherwise).
5. Note the backend URL, e.g. `https://access360-server.onrender.com`.

### 2. Frontend → Vercel

1. Import this repo in Vercel. `vercel.json` at the root already sets:
   build command `npm --prefix client install && npm --prefix client run build`,
   output `client/dist`, framework Vite.
2. In `vercel.json`, replace `YOUR-BACKEND-URL` with your real backend URL
   from step 1, then redeploy. The `/api/*` rewrite forwards all API calls
   to the backend; every other route serves the app.

### Alternative: single-host deployment (simplest)

The Express server now also serves the built frontend. On any Node host
(Render, Railway, a VPS):

```bash
npm run install:all
npm run build        # builds client/dist
npm start            # one server for API + website, port 5000 (or $PORT)
```

SQLite persistence works naturally in this setup — just keep the
`server/access360.db` file on a persistent disk/volume.

## Local development (unchanged)

```bash
npm run install:all   # first time only
npm run dev           # frontend http://localhost:5173 · backend http://localhost:5000
```

Demo account passwords are generated on first start and written to
`server/.demo-credentials.txt` (git-ignored, never commit it).
