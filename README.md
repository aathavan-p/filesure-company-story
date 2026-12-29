# FileSure Company Story

A financial history for a fictional Indian packaging company. This milestone includes the data pipeline and a React inspection page for checking the evidence. [Desktop](docs/design/desktop-v2.png) and [mobile](docs/design/mobile-v2.png) show the selected design for the next stage.

## Run locally

Use Node.js 24 and npm. From the project root, run

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Run `npm run check` for ESLint, Vitest, strict TypeScript checking and a production build. Use `npm run preview` to serve that build.

## How a filing becomes part of the story

The app bundles [the original JSON](src/data/filings.json) as text so malformed JSON can be handled explicitly. No network services or credentials are needed. The [audit](docs/data-audit.md) lists expected values and the original filing IDs.

1. [Parse and group](src/domain/processFilings.ts). The entry points accept JSON text or an unknown value. The result distinguishes invalid documents, empty lists, entirely unusable lists and usable data with possible warnings.
2. [Normalize](src/domain/normalize.ts). Validate rows independently with Zod. Compare rows after normalizing dates, keep source positions starting at 1 and withhold conflicting IDs. Convert supported units into whole rupees. Unsafe, fractional-rupee or unavailable amounts yield null. Financial statements and returns use their explicit period. Other events use the April–March year containing the filing date.
3. [Calculate](src/domain/financials.ts). Use a unique latest explicitly revised statement when there are multiple versions. Keep gaps, suppress ratios with nonpositive denominators and provide absolute profit changes across losses. Revenue at least ten times larger or smaller than both positive neighbouring years prompts a unit review. This heuristic can flag genuine swings and miss errors at the ends of the series. It never rewrites amounts. The summary may compare the latest year to two years earlier if the intervening year is flagged.
4. [Inspect](src/domain/types.ts). The fiscal start year identifies the same period across charts, timeline and findings. Years are ascending, with no missing slots. A null financial record means unavailable or unresolved accounts. Each finding explains the handling and references the original rows where available. Possible loan matches use lender and amount only and cannot establish a balance.

[Pipeline tests](tests/pipeline.test.ts) cover the supplied figures, shuffled inputs, invalid and conflicting records, gaps, losses, suspicious units and 10,000 events. The large-input test measures pipeline behavior only.

## Next interface milestone

Use the chart-first design with shared year selection, a filing-quality panel and sticky mobile navigation. The current inspection page is an intermediate view.
