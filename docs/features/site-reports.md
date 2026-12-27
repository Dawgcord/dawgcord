# Report form and legal pages

## Legal pages

Each legal document has its own page on the main domain: `/terms`, `/privacy`, `/guidelines` and `/third-parties`. The text lives in `assets/public/legal/<page>.md`, and `assets/public/legal/index.json` holds each page's title, description and dates. `legalPageRouter` in `src/api/util/utility/legalPages.ts` embeds the markdown in `assets/public/legal-page.html` and `assets/public/legal-page.js` renders it in the browser. If a page has no markdown file the router falls back to the operator's external URL or to the HTML fragment in `assets/public/legal/<page>.html`.

`docs.dawgcord.lol/legal` and `docs.dawgcord.lol/legal/<page>` redirect to the new pages with a 301. The docs site no longer lists a legal section.

To change a document, edit its markdown file and bump the dates in `index.json`.

## Report form

`/report` is a public form for reporting a user. It sends `POST /api/v9/site-reports` with the username or profile link, a reason, an optional message link, optional details and an optional contact. Signing in is not needed. When the browser holds a login token the report records the reporter, and the form also works without one.

Each submission becomes a row in `reports` with type `site`, so it shows up on the admin Reports page next to the in-app reports and counts toward the open reports on the overview. When the username matches an account, `reported_user_id` is set and staff can issue a violation straight from the report. When it doesn't match, the typed name is kept in the report's details.

The endpoint takes 5 submissions per hour from one IP, and the server stops accepting site reports after 200 in one hour. A hidden field catches simple bots.
