# Access360 – Smart Campus Access and Security Management System

**Tagline:** Smarter Access. Safer Campus.

Access360 digitizes campus entry and exit management, visitor registration, identity verification,
QR-based access, security monitoring and emergency reporting for the **SVCE campus**
(Sri Venkateswara College of Engineering, Sriperumbudur, Tamil Nadu).

---

## Technology Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React.js + Vite, Tailwind CSS, Recharts, Lucide React, html5-qrcode (QR scanning) |
| Backend   | Node.js + Express.js, JWT authentication, bcrypt password hashing, express-rate-limit |
| Database  | **SQLite only** (built-in `node:sqlite` — no external database, accounts or credentials) |
| QR        | `qrcode` package generates QR images from opaque pass tokens |
| Maps      | Google Maps embed + directions links (no paid API key required) |

## Project Structure

```
access360/
├── package.json            # Root scripts — `npm run dev` starts BOTH servers (concurrently)
├── server/
│   ├── index.js            # Express API: auth, passes, visitor flow, security verify, admin, analytics
│   ├── db.js               # SQLite setup — auto-creates DB file, tables, roles, campus locations
│   ├── package.json
│   ├── .env                # Auto-generated on first start (JWT secret) — gitignored, never commit
│   ├── access360.db        # SQLite database file — auto-created, gitignored
│   └── .demo-credentials.txt  # Demo logins, generated on first seed — gitignored, local only
└── client/
    ├── package.json
    ├── vite.config.js      # Vite dev server (port 5173) with /api proxy to the backend (port 5000)
    ├── index.html
    └── src/
        ├── api.js          # API client, session handling, SVCE map links
        ├── App.jsx         # Routes + toast provider + protected routes
        ├── components/     # ui.jsx (toasts/cards), common.jsx (map, emergency form, announcements),
        │                   # SecurityPanel.jsx (QR scanner console), AdminPanel.jsx (admin console)
        └── pages/          # Landing.jsx, Login.jsx, Register.jsx, Dashboard.jsx (role-based)
```

## Startup Commands

Requirements: Node.js 20+ (built and tested on Node v24), npm.

```bash
# 1. Install everything (root tool + server + client dependencies)
npm run install:all
#    — or individually:  npm install  &&  npm --prefix server install  &&  npm --prefix client install

# 2. Start BOTH backend and frontend together
npm run dev
```

| Service  | URL |
|----------|-----|
| Frontend | http://localhost:5173 |
| Backend  | http://localhost:5000  (health check: http://localhost:5000/api/health) |

Other commands:

```bash
npm run build     # production build of the frontend (client/dist)
npm start         # backend only (production mode)
```

On first start the backend automatically:

- generates `server/.env` with a random JWT secret (if missing),
- creates `server/access360.db` and all tables (users, roles, access permissions, visitor
  requests, QR passes, entry/exit logs, emergency reports, announcements, notifications,
  campus locations, audit logs),
- seeds the SVCE campus locations,
- (outside production) seeds clearly labelled demo accounts — see below.

Data is stored permanently in the SQLite file and survives restarts.

## Demonstration Instructions

Demo accounts are created automatically when `NODE_ENV` is not `production`
(disable any time with `SEED_DEMO=false` in `server/.env`). They use real
database-backed authentication with generated passwords.

**To retrieve the demo credentials locally** (they are never committed to Git):

1. Look at the server console on first start — credentials are printed once, **or**
2. Open the file **`server/.demo-credentials.txt`** on the machine running the server.

It contains one account each for: Administrator, Security Officer, Student, Employee, Visitor.

### Suggested demo flow

1. Login as the **Student** → see the digital ID card and personal QR pass (copy the token).
2. Login as the **Security Officer** → Security Console → paste the token in *Manual verification*
   (or scan with a camera) → entry is recorded; scan again after a few seconds → exit is recorded.
3. Login as the **Visitor** → apply for a visitor pass.
4. Login as the **Administrator** → Visitor Approvals → Approve → the visitor now has a temporary
   QR pass with an expiry time; security can verify it at the gate.
5. Submit an **Emergency Report** from any account → it appears in the Security and Admin dashboards.
6. Admin → Overview shows live analytics and a **CSV export** of the access report.

## Security Notes

- Passwords are hashed with bcrypt; QR codes contain only an opaque random token (no personal data).
- Every QR verification happens on the backend: account status, access permissions and pass
  expiry are checked, duplicates within 45 seconds are rejected, and every scan is logged.
- Public registration is limited to Student / Employee / Visitor. Security Officer and
  Administrator accounts can only be provisioned by an administrator.
- Login/register endpoints are rate-limited; all SQL uses parameterized queries; security-relevant
  actions are written to the audit log.
- `.env`, `*.db` and `.demo-credentials.txt` are covered by `.gitignore`.

## Deployment Limitations

- **SQLite is local and single-instance**: ideal for a campus/hackathon deployment on one machine.
  For a multi-server production deployment, migrate to a client–server database.
- The Google Maps embed and directions links require an internet connection.
- Camera-based QR scanning requires HTTPS or `localhost` (browser security rule); manual token
  verification is always available as a fallback.
- Demo account seeding must stay disabled in production (`NODE_ENV=production` or `SEED_DEMO=false`).
- Access360 is a campus reporting system and is **not a replacement for emergency services**.

## Roles at a Glance

| Role | Highlights |
|------|------------|
| Student | Digital ID, personal QR pass, entry/exit history, announcements, emergency reporting, campus map, profile |
| Employee | Student features + visitor invitation requests |
| Visitor | Pass application, approval status, temporary QR pass with expiry, visit history, directions |
| Security Officer | Camera QR scanner + manual verification, entry/exit recording, occupancy, emergency alerts, activity search |
| Administrator | User management & provisioning, visitor approvals, pass revocation, permissions, announcements, analytics, CSV reports, audit logs, locations |
