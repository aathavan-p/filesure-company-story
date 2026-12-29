# FileSure Company Story

[Open the live company story](https://filesure-company-story-sn56.vercel.app/) · [View the public repository](https://github.com/aathavan-p/filesure-company-story)

## AI conversation

[Read the Codex conversation](ai-chats/codex.md). The [exporter](scripts/export-codex.mjs) reads completed user and assistant messages directly from the original Codex desktop session. It preserves message text, including progress updates, and links to the original generated images. It adds speaker labels and UTC timestamps. Internal application records and raw tool logs are excluded.

On the original machine, run `node scripts/export-codex.mjs` to refresh the snapshot after further work. Run `node scripts/export-codex.mjs --check` to compare it with the session. The exporter never pushes changes.

A financial history for a fictional Indian packaging company. Select a year in either chart, the financial table or the timeline to see the corresponding filings. The data quality drawer explains each decision and links to the original input rows.

See the rendered [desktop page](docs/screenshots/desktop.png), [phone layout](docs/screenshots/mobile.png) and [data quality drawer](docs/screenshots/quality.png). The approved [desktop](docs/design/desktop-v2.png) and [mobile](docs/design/mobile-v2.png) mockups are preserved separately.

## Run locally

Vercel builds the `main` branch using Vite and serves the `dist` directory. Run `npm run test:live` with Playwright installed to check the public page in fresh browser contexts without a Vercel login.

Use Node.js 24 and npm. From the project root, run

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Run `npm run check` for ESLint, Vitest, strict TypeScript checking and a production build. Use `npm run preview` to serve that build.

## How a filing becomes part of the story

Vite emits [the original JSON](src/data/filings.json) as a separate static asset. The page loads it from the same site and parses it as text. A failed request can be retried, and unreadable JSON, missing fields and empty lists get distinct messages. No API credentials are needed. The [audit](docs/data-audit.md) lists expected values and the original filing IDs.

1. [Parse and group](src/domain/processFilings.ts). The entry points accept JSON text or an unknown value. The result distinguishes invalid documents, empty lists, entirely unusable lists and usable data with possible warnings.
2. [Normalize](src/domain/normalize.ts). Validate rows independently with Zod. Compare rows after normalizing dates, keep source positions starting at 1 and withhold conflicting IDs. Convert supported units into whole rupees. Unsafe, fractional-rupee or unavailable amounts yield null. Financial statements and returns use their explicit period. Other events use the April–March year containing the filing date.
3. [Calculate](src/domain/financials.ts). Use a unique latest explicitly revised statement when there are multiple versions. Keep gaps, suppress ratios with nonpositive denominators and provide absolute profit changes across losses. Revenue at least ten times larger or smaller than both positive neighbouring years prompts a unit review. This heuristic can flag genuine swings and miss errors at the ends of the series. It never rewrites amounts. The summary may compare the latest year to two years earlier if the intervening year is flagged.
4. [Inspect](src/domain/types.ts). The fiscal start year identifies the same period across charts, timeline and findings. Years are ascending, with no missing slots. A null financial record means unavailable or unresolved accounts. Each finding explains the handling and references the original rows where available. Possible loan matches use lender and amount only and cannot establish a balance.

[Pipeline tests](tests/pipeline.test.ts) cover the supplied figures, shuffled inputs, invalid and conflicting records, gaps, losses, suspicious units and 10,000 events. The large-input test measures pipeline behavior only.

## Interface and browser checks

React owns one selected financial year. Copy link retains the year as a URL fragment, for example `#fy-2021` for FY 2021–22. The summary always describes the latest period. On narrow screens the sticky navigation jumps to the charts or selected timeline entry and opens the data quality drawer.

The charts use native buttons and CSS with independent zero-based scales, negative bars and hatched gaps. Keyboard users can select a year with Enter or Space. The table offers an alternative view. For longer histories a year selector moves a nine-year chart window. The full table and timeline remain available.

Run `npm run build` followed by `npm run e2e`. Playwright uses installed Edge on Windows. Elsewhere install Chromium with `npx playwright install chromium`. Tests run against the local production preview on port 4173. GitHub Actions runs both suites on pushes and pull requests.

### Testing difficult inputs

[Browser scenarios](e2e/edge-cases.spec.ts) intercept only the local filings response. The original dataset stays unchanged. The tests check that a failed request can recover, inspect unusable rows and compare zero, missing and negative figures. See the [empty state](docs/screenshots/empty.png) and [malformed JSON state](docs/screenshots/invalid.png).

Long names can be expanded. Histories longer than 12 years have a timeline range selector. Large lists of filings, findings and source rows use page selectors so a single year with 10,000 events stays navigable. The application still downloads and processes the full JSON in memory.

The suite checks the main page at 320, 390, 768, 1024 and 1374 pixels and simulates touch and rotation across the layout breakpoint. It exercises 100 years of history, 500 duplicate rows and 10,000 events at both 320 and 1374 pixels. Automated axe checks cover the chart, table and quality drawer using WCAG 2.0 and 2.1 A and AA tags. These checks have limited coverage of real devices and assistive technologies.
