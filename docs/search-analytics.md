# GoRevive search analytics

This patch observes the existing ranking. It does not adjust results. No new package or public reporting route is required. Use Node 24 for the test runner.

## Enable in staging

1. Keep the existing MongoDB settings in the server environment. Use a staging database. The application needs read, write and createIndex privileges on search_events_v1. The report can use a read-only connection.
2. Generate a dedicated random value locally with the command below. Keep it server-side. Do not reuse JWT or payment keys.

    node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

3. Set these values in the untracked .env.local file. Replace the placeholder with the output from step 2.

    NEXT_PUBLIC_SEARCH_ANALYTICS=true
    SEARCH_ANALYTICS_ENABLED=true
    SEARCH_ANALYTICS_SECRET=replace-with-generated-value

4. Restart the development server. Rebuild after changing the public flag in production. Use the exact public origin in NEXT_PUBLIC_SITE_URL in production. Preserve the Origin and Content-Length request headers through the proxy. Set TRUSTED_IP_HEADER to a header overwritten by your trusted proxy if available.
5. Choose Accept all on the site-wide banner or in Cookie settings in the footer. Visit /products. Tracking requires both application flags, MongoDB configuration, a secret of at least 32 characters and opt-in. A browser privacy signal or blocked cookies can keep analytics off. Choose Essential only in the footer settings to opt out. Switch SEARCH_ANALYTICS_ENABLED off and restart to stop ingestion everywhere.

## Verify

    node --test tests/inventory.test.mjs tests/productSearch.test.mjs tests/searchMetrics.test.mjs
    npm run lint
    npm run build

The offline database test intentionally emits a conversion-unavailable warning. It verifies commerce can continue. The tests use isolated services. Run the following checks with the actual staging app.

- Before opt-in, try searching. No request to /api/search-events should be sent. After opting in, search for best laptop for coding. Confirm a results event followed by a click on a pick. A successful request returns 204. Confirm that the payload contains tags and no raw search phrase.
- Search for a deliberately impossible budget such as dell laptop under 100. Use an alternative if available. Check the zero-result count and accepted change.
- Click an autocomplete product. Confirm it is counted separately. Switch the sort order. A sort alone must not add a results view.
- In a test account, add a clicked model to the cart. Use only an existing staging wallet or gateway sandbox for confirmation. Verify a successful invoice credits the clicked model once. Cancellations and missing invoice status must not generate purchase credit.
- Turn tracking off and repeat. Check that the browser stops posting and that cart and checkout continue independently.

## Generate the local report

Run from the repo root. This example loads MongoDB settings from .env and optionally overrides them from .env.local. Shell environment variables have priority.

    node --env-file-if-exists=.env --env-file-if-exists=.env.local scripts/search-report.mjs 7

Use 1 to 30 rolling days. The command prints the summary and writes a timestamped HTML file to the current user's home folder. It contains aggregate business data. Keep reports private and delete old exports manually. They have no connection to the database after generation.

## Interpretation and limits

- A view is a non-empty search displayed on the results page. Filter changes and remounts can create new views. These are not unique shoppers. Only a bounded vocabulary of topics is collected. Unknown terms collapse into other. Budget tags are rounded up into buckets. The product page still uses its existing URL search parameter, which may be recorded in browser history and infrastructure logs independently.
- Clicks are deduplicated by model slug per view. Source is pick, grid or suggestion. Positions are one-based, picks first. Suggestion selections have no results-page impression and are excluded from results-page rates. Browser events can be lost or fabricated. Do not use them for accounting or automatic ranking.
- Cart credit goes to the last matching model click in the same opted-in browser within 30 minutes. Purchase credit requires the same account and model with a credited cart addition in the prior 30 minutes. Attribution is at model level, not serial level. Multiple units count once. A missing or changed model code, cookie expiry, rejected requests, out-of-order writes or a cross-device checkout can cause undercounting. Picks have more visibility than lower-ranked results. Click counts alone cannot prove ranking quality.
- The site remembers acceptance or refusal for 180 days. The separate analytics ID expires after 24 hours. Both cookies must be present with an affirmative choice. Old IDs alone do not enable tracking. MongoDB receives pseudonymous keyed digests, catalogue slugs, topics, counts, positions and event times. It receives no raw customer IDs, serials, account names, prices or order IDs in this collection. MongoDB TTL cleanup is asynchronous after 30 days. Opting out stops future collection and does not immediately delete earlier events. The report uses view time for the reporting window. Recent views may gain credit later.
- The API uses the existing per-instance limiter. Returned 403 indicates an origin mismatch, 413 a missing or oversized request length, 429 a limit, and 503 a service problem. A 204 can also indicate disabled collection. Confirm with the report. The first write sets up the collection indexes.
