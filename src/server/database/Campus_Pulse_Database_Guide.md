# Campus Pulse — database handoff for the 3-person team

These files implement the four core tables from the team's ER diagram: `users`, `resources`, `reports`, `votes`. They add columns needed for the CMPS 278 requirements: resource description/capacity/features, report moderation, timestamps, and uniqueness constraints.

## How to run

Use **MySQL 8.0+**. In a terminal with a configured MySQL client:

```bash
mysql -u YOUR_DB_USER -p < campus_pulse_schema.sql
mysql -u YOUR_DB_USER -p < campus_pulse_seed.sql
```

The first script creates a database named `campus_pulse`; the second inserts 12 illustrative resources. Do not commit credentials or `.env` files. The resources are *demonstration entries*, not independently verified campus listings.

## Ownership and relationships

- **Person 1:** `users`, `resources`, `votes` + secure authentication and admin actions.
- **Person 2:** `reports` + report checks + current-status algorithm. Their status function must incorporate `votes`.
- **Person 3:** dashboard/recommendation/trend queries using the SAME four tables; no new table required just for these views.

Relationships:

- One user submits many reports; each report has exactly one author (`reports.user_id`).
- One resource receives many reports (`reports.resource_id`).
- One user casts many votes; each vote refers to one report (`votes.user_id`, `votes.report_id`).
- The `UNIQUE(user_id, report_id)` constraint means users can change, not duplicate, votes.

## Agreed condition codes (suggestion for all three teammates)

| Resource category | Allowed report `condition` values | Favorable example | Unfavorable example |
|---|---|---|---|
| `study_area` | `quiet`, `moderate`, `crowded` | quiet | crowded |
| `computer_lab` | `available`, `busy`, `full` | available | full |
| `printer` | `working`, `low_supplies`, `out_of_order` | working | out_of_order |
| `cafeteria` | `short_wait`, `moderate_wait`, `long_wait` | short_wait | long_wait |

These are **proposed API values**, not fixed professor-specified words. Everyone must use exactly the same code strings. Use labels like **Short wait** in the UI, not the raw codes. **Do not make a single universal noise preference filter**; printer, cafeteria and lab preferences must be category-relevant.

## Important server-side rules

1. Verify the user is logged in with a server-side session; take `user_id` from the session, not the request body.
2. Validate a report's condition against its resource category. Reject invalid inputs.
3. Enforce **one report by a user for a given resource per 10 minutes**, including concurrent requests; a simple frontend timer is not sufficient. In a transaction, lock the relevant resource row (`SELECT ... FOR UPDATE`), check the user's most recent report for that resource and insert only if at least 10 minutes have elapsed. All report writes must follow the same locking convention.
4. A user **cannot vote on their own report**. Look up the report owner on the server and reject if identical to the logged-in user.
5. Use `INSERT ... ON DUPLICATE KEY UPDATE vote_type = ...` for voting updates, with the unique `(user_id, report_id)` index. Counts should reflect the changed vote.
6. Only an authenticated admin may add/edit/deactivate resources or set `reports.is_hidden = TRUE`; check authorization in Express, not only by hiding UI buttons.
7. A **live report** should have `is_hidden = FALSE`, belong to an active resource, and be no more than **120 minutes old**. Expired reports remain in history. If none are eligible, status is `Unknown`.
8. Use a single backend status calculator for the resource details, dashboard and recommendation engine. It should weight fresher reports more heavily, incorporate confirm/dispute totals, and provide a clear explanation of recommendation scores. **Unknown is never favorable.**
9. Render student comments safely as text (`textContent`), not `innerHTML`; always use prepared SQL parameters.
10. For consistent time comparisons, configure MySQL connections to UTC (for example `SET time_zone = '+00:00'`) and use UTC timestamps throughout.

## Helpful queries for Person 3

Active resources:

```sql
SELECT COUNT(*) AS active_resources
FROM resources
WHERE is_active = TRUE;
```

Active reports (within the past 120 minutes; moderated reports excluded):

```sql
SELECT COUNT(*) AS active_reports
FROM reports rp
JOIN resources rs ON rs.resource_id = rp.resource_id
WHERE rs.is_active = TRUE
  AND rp.is_hidden = FALSE
  AND rp.created_at >= UTC_TIMESTAMP() - INTERVAL 120 MINUTE;
```

Resources with recent observations:

```sql
SELECT COUNT(DISTINCT rp.resource_id) AS recently_reported_resources
FROM reports rp
JOIN resources rs ON rs.resource_id = rp.resource_id
WHERE rs.is_active = TRUE
  AND rp.is_hidden = FALSE
  AND rp.created_at >= UTC_TIMESTAMP() - INTERVAL 120 MINUTE;
```

Report history for a selected resource (not limited to 120 minutes):

```sql
SELECT report_id, resource_id, `condition`, comment, created_at
FROM reports
WHERE resource_id = ? AND is_hidden = FALSE
ORDER BY created_at DESC;
```

Vote totals for a selected report:

```sql
SELECT
    SUM(CASE WHEN vote_type = 'confirm' THEN 1 ELSE 0 END) AS confirmations,
    SUM(CASE WHEN vote_type = 'dispute' THEN 1 ELSE 0 END) AS disputes
FROM votes
WHERE report_id = ?;
```

For dashboard favorable/unfavorable summaries, recommendation ranks, and trends, **do not hardcode a score inside the resource table**. Calculate/retrieve estimates from Person 2's active report algorithm. Historical graphs can query `reports` grouped by date and condition; those records remain after they expire.

## Suggested API contracts (coordinate as a group)

- `GET /api/resources` — active resources with search/category options.
- `GET /api/resources/:id` — resource details including estimated status and report freshness.
- `POST /api/resources/:id/reports` — submit a report (signed-in users only).
- `POST /api/reports/:id/vote` — confirm or dispute; updates existing vote.
- `GET /api/dashboard` — counts and aggregated status summaries.
- `GET /api/recommendations?category=study_area&location=any&preference=quiet` — ranked, explained resources.
- `GET /api/resources/:id/trends` — historical report observations for charting.

These routes are design suggestions, not mandated exact paths. Decide their payload shapes before the team starts implementation.

## Acceptance checks to demonstrate

Invalid login; posting when logged out; invalid condition for a category; second report within 10 minutes; voting on your own report; changing a vote; report older than 120 minutes excluded from live calculation but present in history; Unknown with no active reports; correct recommendation ranking.
