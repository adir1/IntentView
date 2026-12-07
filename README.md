# IntentView

Intentional YouTube curation, published as a static feed for web and mobile.

The repository is a pnpm monorepo. The current screens are intentionally minimal scaffolding: the Google Stitch prototype has not been shared yet, so its design system and UI should be integrated when those files are available.

## Workspace

| Path | Purpose |
| --- | --- |
| `apps/mobile` | React Native app managed by Expo |
| `apps/web` | Separate React + Vite site for Cloudflare Pages |
| `apps/recommendation-worker` | Hourly Cloudflare Worker that queries YouTube and publishes JSON to R2 |
| `packages/core` | Shared recommendation categories, feed contract, and static-feed loader |

The website and mobile app fetch the published `recommendations.json` directly from the public R2 URL. Neither client calls a Worker API.

## Styling

Both apps use Tailwind CSS 3.4 utilities. The Vite website compiles them with PostCSS; the Expo app uses NativeWind 4.2, the stable NativeWind release compatible with the Tailwind 3 configuration. This keeps the styling approach and utility names consistent across web and native without introducing a web view into the mobile app. The current utility styles are only scaffolding; integrate the Google Stitch design tokens and screens when those files are available.

## Local development

Requirements: Node.js 20.19+ and pnpm 9+.

```sh
corepack enable
pnpm install
pnpm dev:web
```

In another terminal, `pnpm dev:mobile` starts Expo. Both clients need their own `.env.local` file; copy the adjacent `.env.example` files and set `VITE_RECOMMENDATIONS_URL` or `EXPO_PUBLIC_RECOMMENDATIONS_URL` to a public JSON feed URL. Until a feed is configured, each app shows a setup message rather than example recommendations.

For local Worker development, create `apps/recommendation-worker/.dev.vars` with `YOUTUBE_API_KEY=<your key>`, then run `pnpm dev:worker`. Wrangler uses its local R2 emulator for the `RECOMMENDATIONS_BUCKET` binding. With `--test-scheduled`, request `http://localhost:8787/__scheduled` to invoke the cron handler; this does not add an API for either client.

## Checks

```sh
pnpm test
pnpm typecheck
pnpm build
```

`pnpm build` type-checks shared/mobile code, builds the Pages site, exports the mobile iOS bundle, and runs Wrangler's Worker dry-run bundle check.

## Cloudflare setup

1. Enable YouTube Data API v3 in a Google Cloud project and create an API key restricted to that API. The example configuration uses three editable search categories. Current YouTube Data API quota docs give `search.list` its own default allowance of 100 calls per day, with one quota unit per call; three categories refreshed hourly use 72 of those 100 daily calls (assuming one request per category per run, with no retries or extra pages). Actual quota configuration and other callers can change the available headroom, so consider the quota before increasing categories or refresh frequency.
2. Create an R2 bucket (the Wrangler config's default name is `intentview-recommendations`) and enable public access through an R2 custom domain or the R2-managed public development URL. Do not put account IDs, keys, or a production domain in this repository.
3. From `apps/recommendation-worker`, set the secret and deploy:

   ```sh
   pnpm exec wrangler secret put YOUTUBE_API_KEY
   pnpm exec wrangler deploy
   ```

   The Worker has an hourly Cron Trigger (`0 * * * *`) and writes a single `recommendations.json` object to the `RECOMMENDATIONS_BUCKET` binding. Create the bucket before deployment. The first object appears after the first scheduled run (or a local scheduled test).
4. Configure R2 CORS for `GET` from the Pages origin. Copy `apps/recommendation-worker/r2-cors.example.json`, replace `https://YOUR_SITE_DOMAIN` with the actual site origin, and apply it with `pnpm exec wrangler r2 bucket cors set intentview-recommendations --file r2-cors.json` from the Worker directory. Include `http://localhost:5173` only if you need local web development against that bucket. Native mobile requests do not rely on browser CORS.
5. Create a Cloudflare Pages project, use the repository root as the build root, set its build command to `pnpm --filter @intentview/web build` and output directory to `apps/web/dist`, and set `VITE_RECOMMENDATIONS_URL` to the public R2 URL ending in `/recommendations.json`. The same URL can be set as `EXPO_PUBLIC_RECOMMENDATIONS_URL` when building the Expo app. A custom R2 domain is recommended for stable production URLs.

The publisher has no HTTP handler, database, authentication layer, or recommendation-ranking model. It makes one YouTube search request per configured category and returns those results in YouTube's view-count order. Category definitions, quota usage, and ranking are initial placeholders to tune as the prototype and product requirements are integrated.
