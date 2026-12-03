# How to commit the merged CampusCompass

Each zip uses the repo's own paths (`src/...`). Unzip it at the root of your local clone and the files land in the right place, overwriting the old versions.

| Person | Files | Lines |
|---|---|---|
| Person 1: accounts, directory, details, voting, admin | 19 | ~1,400 |
| Person 2: reports, validation, status algorithm, schema, DB setup | 18 | ~1,300 |
| Person 3: dashboard, recommendations, trends, seed, server wiring | 19 | ~1,750 (half is CSS) |

Commit in the order **Person 2 → Person 1 → Person 3**. Person 2 provides the database layer and shared helpers the others build on, and Person 3's `server.js` wires all the new routes in last. The app keeps starting after every commit.

## 0. Once: create the shared branch (any one person)

```bash
git fetch origin
git checkout -b integration origin/feat-authentication
git merge origin/feat-dashboard-recommendations -m "Merge dashboard prototype into integration"
git push -u origin integration
```

If Git reports a conflict in `README.md`, `Demo.pptx` or `TeamTasks.xlsx`, keep either version (`git checkout --theirs <file>`, then `git add` it) and commit.

## 1. Person 2: reports, validation, status algorithm (18 files)

```bash
git checkout integration && git pull
unzip -o Person2_Reports_Validation_Status.zip

# the committed .env holds the DB password; stop tracking it (.gitignore now excludes it)
git rm --cached src/.env
git rm --quiet src/README.t.md

git add .gitignore src/.env.example src/db.js src/db/schema.sql src/test-db.js src/scripts/reset-db.js \
        src/middleware/validate.js src/services/status.js src/services/reportRules.js src/routes/reports.js \
        src/public/js/common.js src/public/js/status-ui.js src/public/js/report-list.js src/public/js/report-form.js \
        src/public/css/reports.css src/test/helpers.js src/test/status.test.js src/test/reports.test.js
git commit -m "Reports API with validation, 10-min cooldown, 120-min expiry, weighted status estimate, DB setup and report tests"
git push
```

## 2. Person 1: accounts, directory, details, voting, admin (19 files)

```bash
git checkout integration && git pull
unzip -o Person1_Accounts_Resources_Voting.zip
git add src/routes/auth.js src/routes/resources.js src/routes/votes.js src/routes/admin.js src/middleware/auth.js \
        src/public/index.html src/public/resource.html src/public/admin.html src/public/login.html src/public/register.html \
        src/public/js/nav.js src/public/js/auth-page.js src/public/js/directory.js src/public/js/resource.js \
        src/public/js/votes.js src/public/js/admin.js \
        src/public/css/auth.css src/public/css/resources.css src/public/favicon.svg
git commit -m "Resource directory and details, admin panel, Confirm/Dispute voting, safe login redirect"
git push
```

## 3. Person 3: dashboard, recommendations, trends, integration (19 files + cleanup)

```bash
git checkout integration && git pull
unzip -o Person3_Dashboard_Recs_Integration.zip

# the prototype folders from the dashboard branch now live in src/
git rm -r --quiet Backend public

git add README.md src/server.js src/package.json src/package-lock.json src/db/seed.sql \
        src/routes/dashboard.js src/routes/recommendations.js src/services/recommend.js src/test/acceptance.test.js \
        src/public/dashboard.html src/public/recommendations.html src/public/trends.html \
        src/public/js/charts.js src/public/js/dashboard.js src/public/js/recommendations.js src/public/js/trends.js \
        src/public/css/app.css src/public/css/dashboard.css src/public/css/recommendations.css
git commit -m "Live dashboard, recommendation engine, historic trend graphs, seed history, server wiring, acceptance tests"
git push
```

Then open a pull request from `integration` to `main` and merge it.

## Check it runs

```bash
cd src
npm install
cp .env.example .env      # set DB_PASSWORD and SESSION_SECRET
npm run db:reset
npm test                  # should report 28 passing
npm start                 # http://localhost:3000
```
