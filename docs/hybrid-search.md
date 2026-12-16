# Hybrid product search

Apply after GoRevive-gaming-search.patch. The offline path is enabled immediately.
No runtime Python, new npm packages, database migration or model server is needed.

## Behaviour

The parser extracts explicit specifications, quantities, prices and grades first.
It then compares remaining words with 14 workload profiles using distinctive
words, phrase pairs and cosine similarity in a reduced TF-IDF space. Unrecognised
words stay in product matching. This is a small curated vocabulary. It can miss
new phrasing and confuse terms shared across workloads. The scores are ranking
preferences, not software compatibility guarantees. Test with actual inventory.

Try these searches with the relevance sort.

- Laptop for AutoCAD under 40k
- Dell laptop 16gb for trading
- Laptop for running virtual machines
- Laptop for Photoshop
- Laptop for machine learning
- Trading ke liye laptop

Check that suggestions and results agree, that changing grade can change price
and that a missing model number or over-budget configuration stays excluded.

## Optional local suggestions

Leave both flags unset for the offline version. To test additional wording, run
Ollama on the same host and in the same network namespace as the Next.js server.
Keep port 11434 private. A separate laptop running Ollama will not work for a
hosted server. Download the model once with this command.

    ollama pull embeddinggemma

With Ollama running, use the following smoke test to inspect matches and abstentions
before enabling the UI. A cold model can exceed the 3.5 second request timeout.

    node scripts/check-workload.mjs

Enable both flags in .env.local and restart development or rebuild and redeploy.

    SEARCH_LOCAL_EMBEDDINGS=true
    NEXT_PUBLIC_WORKLOAD_HINTS=true

If NEXT_PUBLIC_SITE_URL is defined in production, it must match the storefront
origin. Only an unrecognised trailing activity in a zero-result computer query
such as "laptop for composing symphonies" can trigger a request. The browser
sends the activity to /api/search-workload without cookies, the full search
URL or inventory. Free text may contain names. Avoid logging request bodies.
The server embeds example descriptions and the phrase using the loopback API.
It returns a profile key or null. The client checks current inventory and facets
and shows an alternative only if it has results. The shopper must select it.
Network errors or insufficient confidence leave the existing empty state intact.
No search analytics consent changes are included.

Disable SEARCH_LOCAL_EMBEDDINGS and restart to stop model calls. Remove the public
flag and rebuild to stop browser requests as well.

## Maintenance

Edit src/lib/semantic/workloads.json to improve coverage. Regenerate the checked-in
index using Python with NumPy installed. Keep profile keys in sync with the
replacement phrases in src/lib/semantic/phrase.js. Run the regression suite.

    python scripts/train-search-index.py
    node --test tests/inventory.test.mjs tests/productSearch.test.mjs tests/searchMetrics.test.mjs tests/gaming.test.mjs tests/semantic.test.mjs

The automated tests use simulated embedding responses. Validate live suggestions
on a representative set of queries before enabling them for shoppers.
