# CampusCompass

CMPS 278 project (Campus Pulse spec): a crowdsourced campus resource platform. Students report the current condition of study areas, computer labs, printers and cafeterias. Everyone sees an estimated status built from recent reports, weighted by age and by community votes.

**Stack:** HTML5, CSS3, vanilla JavaScript (DOM + Fetch), Node.js + Express 5, MySQL 8. No React, Vue, Angular or Bootstrap.

## Features (spec mapping)

| # | Feature | Where |
|---|---------|-------|
| 1 | Responsive layout, accessible menus, labelled fields, loading and error states | `public/css/app.css`, every page |
| 2 | Register, log in, log out, bcrypt hashes, MySQL-backed sessions, user and admin roles | `routes/auth.js`, `middleware/auth.js` |
| 3 | Directory of 16 seeded resources, search by name, category and building filters | `index.html`, `GET /api/resources` |
| 4 | Resource details: info, estimated status, latest valid reports, report form | `resource.html` |
| 5 | Reports with category-specific conditions, optional comment, 10-minute duplicate block | `POST /api/resources/:id/reports` |
| 6 | Dashboard with counts, favorable/unfavorable split, chart, refreshed with Fetch every 30 s | `dashboard.html`, `GET /api/dashboard` |
| 7 | 120-minute expiry, newer reports weigh more, "Unknown" when there are no active reports | `services/status.js` |
| 8 | Confirm/Dispute votes: one per user per report, can be changed, no self-voting, feeds the estimate | `routes/votes.js` |
| 9 | Recommendations by category, location (or Any), preferred condition and feature, each score explained | `recommendations.html`, `services/recommend.js` |
| 10 | Admin: add, edit and deactivate resources, hide or restore reports, enforced on the server | `admin.html`, `routes/admin.js` |
| 11 | **Creative extension: historic trend graphs** (daily average per category, typical condition by hour) | `trends.html`, `GET /api/dashboard/trends` |
| 12–13 | REST JSON APIs, server-side validation, safe comment rendering (`textContent` only), relational schema with FKs, uniqueness rules and triggers | `db/schema.sql` |
| 14 | Acceptance cases as automated tests | `test/acceptance.test.js` |

## How the status is estimated

Each visible report on an active resource that is at most 120 minutes old gets a weight:

```
weight = (120 − age in minutes) / 120   ×   (1 + confirms) / (1 + disputes)   [vote part clamped to 0.25–3]
```

The displayed status is the condition with the largest total weight. The weighted average of the condition scores (0 = worst, 1 = best) decides favorable (≥ 0.5) or unfavorable. With no active reports the status is **Unknown**, which is never counted as favorable. Example: a 5-minute-old "Quiet" (weight 0.96) outweighs an 80-minute-old "Crowded" (weight 0.33).

## Recommendation score (out of 100)

| Part | Points |
|------|--------|
| Condition match | 45 × (1 − difference between the estimated score and the preferred condition's score) |
| Condition quality | 20 × estimated score |
| Freshness | 20 × (120 − newest report age) / 120 |
| Confidence | 5 × min(1, total report weight / 2) |
| Requested feature | 10 if present, or if no feature was requested |

A place is marked *Recommended* only when its status is favorable, it has at least 60 points, and it has the requested feature. Unknown places get no score.

## Installation

Requirements: Node.js 20+ and MySQL 8.0.16+.

```bash
cd src
npm install
cp .env.example .env          # then edit DB_PASSWORD and SESSION_SECRET
npm run db:reset              # creates the database from db/schema.sql + db/seed.sql
npm start                     # http://localhost:3000
```

`npm run db:reset` doesn't need the mysql command-line client. If you prefer the client:

```bash
mysql -u root -p < db/schema.sql
mysql -u root -p < db/seed.sql
```

Seed report times are relative to `NOW()`. Re-run `npm run db:reset` right before recording the demo so the scenarios are fresh.

### Demo accounts

| Email | Password | Role |
|-------|----------|------|
| admin@campuscompass.test | Admin@278 | admin |
| lina@mail.aub.edu | Student@278 | user |
| karim@mail.aub.edu | Student@278 | user |
| maya@mail.aub.edu | Student@278 | user |
| omar@mail.aub.edu | Student@278 | user |

## Tests

```bash
npm test          # unit tests + acceptance tests (resets the database first!)
npm run test:unit # status algorithm only, no database needed
```

The acceptance tests cover invalid login, unauthorized posting (visitor and non-admin), invalid condition, duplicate reporting, self-vote rejection, vote changes, report expiration and "Unknown", the 121-minute case, recommendations, dashboard updates, admin functions and comment escaping.

## Demo scenarios built into the seed

- **Main Reading Hall:** 5-min "Quiet" vs 80-min "Crowded", plus a 130-min "Full" kept in history only.
- **Jafet Ground Floor Printer:** "Working", 6 minutes ago.
- **West Hall Quiet Room:** only a 125-minute-old report, so the status is Unknown.
- **Nicely Hall Printer:** an older "Out of order" with two disputes and a newer confirmed "Working".
- **Hostler Food Court:** a comment containing `<script>`, which renders as plain text.
- **Report #10:** spam, already hidden by the admin.
- **West Hall Printer:** deactivated.
- 14 days of generated history for the trend graphs.

## API overview

| Method | Path | Who |
|--------|------|-----|
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | anyone |
| GET | `/auth/me` | anyone |
| GET | `/api/categories`, `/api/buildings` | anyone |
| GET | `/api/resources?q=&category=&building=` | anyone |
| GET | `/api/resources/:id` | anyone |
| POST, PUT | `/api/resources`, `/api/resources/:id` | admin |
| PATCH | `/api/resources/:id/active` | admin |
| GET | `/api/resources/:id/conditions`, `/api/resources/:id/reports` | anyone |
| POST | `/api/resources/:id/reports` | signed-in user |
| PUT, DELETE | `/api/reports/:id/vote` | signed-in user (not the report's author) |
| GET | `/api/admin/reports` | admin |
| PATCH | `/api/admin/reports/:id` | admin |
| GET | `/api/dashboard`, `/api/dashboard/trends` | anyone |
| GET | `/api/recommendations?category=&building=&condition=&feature=` | anyone |

## Deployment notes

Any Node host with a MySQL 8 database works (for example Railway, Render plus a hosted MySQL, or Aiven). Set the `.env` variables in the host's dashboard. Behind HTTPS, also set `COOKIE_SECURE=true` and `TRUST_PROXY=1`. Run `npm run db:reset` once against the hosted database.

## Team

| Person | Area |
|--------|------|
| Person 1 | Accounts, roles, resource directory and details, admin panel, voting |
| Person 2 | Reports, server-side validation, cooldown and expiry, status algorithm, schema and triggers, DB setup, report UI, report tests |
| Person 3 | Dashboard, recommendations, trend graphs, seed data, server wiring, design system, acceptance tests |
