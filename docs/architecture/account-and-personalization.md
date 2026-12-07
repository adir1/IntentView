# Account and personalization direction

**Status:** Design note based on the product request and current scaffold. The category feeds, embedded playback, optional connection, and local personalization described below are not yet implemented.

## Current repository behavior

- There is no IntentView account, authentication flow, user database, or user tracking.
- The scheduled Worker uses an API key to search public YouTube content by shared categories and publishes one `recommendations.json` object to R2. The public feed is not personalized.
- Web and mobile read that static feed directly. Category filtering, local preferences, seen-video state, and OAuth are not implemented.
- Both clients currently open video links in YouTube outside the app. Neither gets a reliable playback-completion signal.

Relevant starting points: [README](../../README.md), [recommendation Worker](../../apps/recommendation-worker/src/index.ts), [feed contract](../../packages/core/src/index.ts), [web client](../../apps/web/src/App.tsx), and [mobile client](../../apps/mobile/App.tsx).

## Confirmed product direction

- Browsing must not require a YouTube login or an IntentView account.
- The anonymous experience uses six shared recommendation feeds, one for each internal IntentView category.
- The Worker should publish six separate `recommendations.json` files to R2 on each refresh, one per internal category. It may use a curated list of creators rather than simply mirroring popular videos in standard YouTube categories.
- The Worker will likely focus on a curated list of subscriptions supplied separately in R2 and evolved over time, rather than necessarily performing generic public searches. This shared input is distinct from any individual user's YouTube subscriptions.
- Videos should play in an embedded player on both web and mobile, without sending the user away to YouTube.
- User configuration and any viewed/seen list should remain on the device for now; do not introduce a user database or cross-device sync.
- Offer optional YouTube OAuth on both web and mobile. When subscription data is available, curating the best videos from the user's subscribed channels is a core feature, rather than an emphasis on overall YouTube popularity. People without an account or who decline access must still get a useful anonymous experience.

These are product constraints for future implementation, not features already present in the scaffold.

## Proposed design

### Anonymous baseline

Fetch the public R2 feed for each selected internal category. Each refresh should produce six separate files, for example `<category-id>/recommendations.json`, rather than one combined object; the final category IDs and object paths remain to be defined. The Worker can read a separately maintained curated subscription/creator list from R2 as a shared input, and that list can evolve independently of the published feeds. How it selects and ranks videos from those sources remains to be designed.

Keep a local set of video IDs the user explicitly marks as seen (and optionally a separate set of IDs they opened) and suppress marked items from later lists. If local storage is cleared, that personalization is lost. No per-user preferences or watch state should be sent to the Worker or written to the public feeds.

Both clients should embed the YouTube player so users can watch without leaving IntentView. Opening a video is not evidence that it played to completion. The current external-link behavior can record an **opened** action, not **watched**; a reliable watched state requires an explicit user action such as “mark as seen,” or an appropriate signal from the future embedded player. Player integration and policy requirements need review.

### Optional YouTube connection

Offer Google OAuth on both web and mobile as an opt-in connection, not an IntentView account or a prerequisite for browsing. Retrieve only the data the authorized API exposes and the feature needs. In particular, `subscriptions.list` with `mine=true` requires OAuth and a supported scope such as `youtube.readonly`. When available, the user's subscription list should drive curation of the best videos from those channels, without creating a server-side user profile. This is separate from the shared curated list used by the Worker.

The shared category feeds alone may not contain videos from every subscribed channel. The connected experience therefore needs a way to discover candidates from the user's subscribed channels, not merely filter the shared feeds by channel. The client-side discovery and ranking strategy, API costs, and handling of unavailable or empty subscription data remain to be designed; fall back to the anonymous feeds when subscription data is unavailable.

Never collect Google passwords. Prefer the platform-supported external browser or system authentication session over an embedded WebView; Google recommends moving native OAuth to browser tabs rather than WebViews. Use the supported browser-based flow for the web app and native authorization for mobile. Keep tokens out of the Worker, R2, logs, and public feeds. On mobile, use platform secure storage if tokens must persist. For web, decide whether a connection can be session-only or what browser storage and threat model are acceptable; ordinary web storage is not equivalent to native secure storage.

OAuth must not be presented as a way to import YouTube watch history. The documented `activities.list` resource returns channel activity events, not a watch-history feed; `home=true` is deprecated and returns an empty response. The documented Data API surface cited here does not provide a supported endpoint for importing a user's watched-video history.

## Data flow sketch

```mermaid
flowchart LR
  L[(Shared curated subscription list in R2)] -->|evolving creator input| W[Scheduled Worker]
  YT[YouTube public data] -->|shared video candidates| W
  W -->|six category JSON objects| R2[(R2 feeds)]
  R2 -->|selected category feeds| C[Web or mobile client]
  C -->|category choices| P[On-device preferences]
  C -->|explicit seen/opened IDs| S[On-device seen state]
  C -. optional user consent on both platforms .-> O[Browser or system OAuth]
  O -. token stays client-side .-> YTU[YouTube authorized API]
  YTU -. subscriptions, if authorized .-> C
  YT -. subscribed-channel video candidates .-> C
  C -->|play in app or site| YTV[Embedded YouTube player]
  YTV -. playback signals, subject to integration .-> C
```

All proposed paths above are future work. The public-feed path must remain independent of OAuth. Never send OAuth tokens, individual subscription data, user filters, or per-device seen IDs to the Worker or R2. The curated R2 list is a separately supplied shared input, not a collection of users' subscription lists.

## Gaps and decisions to resolve

1. **Persistence semantics:** Decide whether preferences and seen/opened IDs are memory-only or saved across restarts, how long they persist, and whether OS/browser backup or device migration includes them. Provide a clear local reset/delete action.
2. **OAuth scope and consent:** Keep subscription access opt-in and request only scopes needed by a shipped feature. Define connect, disconnect, token revocation, and deletion of data obtained under consent. Anonymous browsing remains available after denial or revocation.
3. **Web/mobile parity:** Provide OAuth and embedded playback on both clients. Decide whether web tokens are session-only and how each player integration supplies usable playback signals. Native authorization should use a system browser/authentication session, not a WebView.
4. **No sync for now:** Preferences, OAuth tokens, and seen state are per device. Cross-device sync and IntentView identity are excluded unless separately approved.
5. **Feed freshness and fallback:** The current single feed includes `generatedAt` and `schemaVersion`, and R2 retains the last successfully written object if a scheduled refresh fails. Clients currently have no persistent/offline feed cache or stale-feed warning. Define the six-feed contract and paths, handling of partial publication failures, freshness threshold, offline fallback, user-facing stale/error state, and compatibility/version strategy.
6. **Recommendation inputs and refresh:** Define how the separately supplied R2 curated list is maintained, read, and mapped to the six internal categories, and how the Worker selects and ranks videos. Also design client-side discovery and ranking for individual subscribed channels, including pagination, quota, and fallback. The Worker currently makes one public search request for each of three example categories hourly; the current documented default `search.list` allowance is 100 calls/day, and three hourly categories use 72 calls/day before retries, pagination, or other callers. Recalculate quota and refresh cadence for the chosen approach rather than assuming generic searches will remain the input.
7. **YouTube API policy review:** Before shipping OAuth, on-device history, public cached API metadata, or embedded playback, review the current Developer Policies and required minimum functionality with the actual data lifecycle and UI. The current policy text says an in-app consent revocation must revoke the token and delete authorized data as soon as possible (within 7 calendar days); a revocation through Google account settings requires deletion of related API data as soon as possible (within 30 calendar days). In particular, check scope/consent, privacy-policy and Terms links, user revocation and deletion obligations, retention/refresh limits for API data, required YouTube attribution, and embedded-player requirements. This note flags review areas; it is not a compliance determination.

## Official references

- [YouTube Data API authentication](https://developers.google.com/youtube/data/guides/authentication) — API key for public data; OAuth for private user data and supported flows/scopes.
- [`subscriptions.list`](https://developers.google.com/youtube/data/reference/rest/v3/subscriptions/list) — `mine=true` and required authorization scopes.
- [`activities.list`](https://developers.google.com/youtube/data/reference/rest/v3/activities/list) — channel activities; deprecated `home=true` behavior.
- [YouTube API Services Developer Policies](https://developers.google.com/youtube/terms/developer-policies) — consent, privacy, token revocation, data deletion/retention, and handling of API data.
- [Requirements for Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality) — embedded-player behavior, identity/referrer, player size, and playback requirements.
- [Google OAuth via WebView remediation](https://support.google.com/faqs/answer/12284343) — use browser-based OAuth rather than an embedded WebView for authentication.
- [YouTube Data API quota costs](https://developers.google.com/youtube/data/determine_quota_cost) — current `search.list` allowance and per-call cost.
