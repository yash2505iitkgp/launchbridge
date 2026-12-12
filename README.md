# LaunchBridge

[Run the live demo](https://yash2505iitkgp.github.io/portfolio-lab/launchbridge.html). This repository contains the editable source, fixtures and tests for this project.

**Preview a customer's order import before anything is written.**

LaunchBridge maps an unfamiliar order CSV to four fields, separates clean and rejected records, and explains what an onboarding engineer needs to fix. It is a browser-only prototype: no server, no upload, no database, and no account required.

## 90-second walkthrough

1. Open `app.html` in a browser. **Northstar** loads with six synthetic orders and its field mapping.
2. Select **Validate import**. Expect **3 ready / 3 rejected**: invalid email, an amount with three decimal places, and an unsupported currency.
3. Run again without editing. The status shows **Reused unchanged result** and the same preview number.
4. Replace `not-an-email` with `fixed@example.test`. Run again: **4 ready / 2 rejected**, preview #2.
5. Switch to **Rivermill**. It maps differently named, reordered columns and has two rows with a duplicate ID. The preview starts at #1 for this tenant.
6. Download the clean and rejects CSV files. For your own non-sensitive inputs, paste the CSV, refresh columns, then select the mapping.

## Handoff runbook

- Verify the target tenant and mapping against a few source rows before trusting the preview. Only one source column may map to each target.
- Review every rejection. Record numbers are one-based data record positions, excluding the header and skipped blank records. Fix the source file rather than editing the clean export.
- Confirm the preview count: ready plus rejected must equal checked. Review IDs and currency policy before handing clean rows to a separate importer. LaunchBridge does not publish or import.
- On a parser error, check quoting, unique non-empty headers, and delimiter. The prototype accepts comma-separated input, up to 5,000 rows and 500,000 characters. Exported values that resemble spreadsheet formulas are prefixed with an apostrophe.
- State remains in app memory until refresh. Same tenant + same exact CSV + same mapping reuses a preview. Tenant keys isolate this demonstrator's previews, **not** authenticated customers. A production implementation would require authorization, durable idempotency records, and a controlled import transaction.

## Reproduce the checks

Open the HTML directly; no build step or runtime dependencies are required. With Node 22+:

```sh
node --test tests/*.test.js
```

The Node suite covers engine behavior and UI event wiring in a lightweight DOM harness. The optional real-browser smoke test needs Python Playwright and Chromium (set `CHROMIUM_PATH` for a system binary):

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
```

Synthetic fixture results: Northstar **3 accepted of 6** and Rivermill **3 accepted of 6**. Correcting Northstar's invalid email changes its result to **4 accepted of 6**. These are test-fixture counts, not production performance or adoption claims.

## Project structure

- `engine.js`: CSV parser, deterministic normalization, validation, per-tenant preview registry and CSV export.
- `app.html`, `ui.js`, `style.css`: local operator interface, using DOM text APIs for source strings.
- `examples/`, `examples.js`: synthetic CSVs and their browser fixtures.
- `tests/`: test cases for correctness, failure paths, deterministic replay, tenant separation and end-to-end interactions.
