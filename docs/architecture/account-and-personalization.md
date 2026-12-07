# Account and personalization direction

**Status:** Design note based on the product request and current scaffold. The optional connection and local personalization described here are proposals; neither is implemented.

## Current repository behavior

- There is no IntentView account, authentication flow, user database, or user tracking.
- The scheduled Worker uses an API key to search public YouTube content by shared categories and publishes one `recommendations.json` object to R2. The public feed is not personalized.
- Web and mobile read that static feed directly. Category filtering, local preferences, seen-video state, and OAuth are not implemented.
- Both clients currently open video links in YouTube outside the app. Neither gets a reliable playback-completion signal.

Relevant starting points: [README](../../README.md), [recommendation Worker](../../apps/recommendation-worker/src/index.ts), [feed contract](../../packages/core/src/index.ts), [web client](../../apps/web/src/App.tsx), and [mobile client](../../apps/mobile/App.tsx).

## Confirmed product direction

- Browsing must not require a YouTube login or an IntentView account.
- The core experience is the shared IntentView recommendation feed, organized into categories users can filter locally.
- User configuration and any viewed/seen list should remain on the device for now; do not introduce a user database or cross-device sync.
- A YouTube connection is, at most, optional enrichment. People without an account or who decline access must still get the useful anonymous experience.

These are product constraints for future implementation, not features already present in the scaffold.

## Proposed design

### Anonymous baseline

Fetch the current public R2 feed and let each client filter categories locally. Keep a local set of video IDs the user explicitly marks as seen (and optionally a separate set of IDs they opened) and suppress marked items from later lists. If local storage is cleared, that personalization is lost. No per-user preferences or watch state should be sent to the Worker or written to the public feed.

Launching YouTube is not evidence that a video played to completion. With the current external-link behavior, the app can record an **opened** action, not **watched**. A reliable watched state requires an explicit user action such as “mark as seen,” or a future in-app player with an appropriate playback signal; even then, player integration and policy requirements need review.

### Optional YouTube connection

Google OAuth authorization for YouTube API data is possible in an app. It is not the same thing as creating an IntentView account, and it should not be required for browsing. If a concrete feature justifies it, an opt-in connection could retrieve only the data that the authorized API exposes. For example, `subscriptions.list` with `mine=true` requires OAuth and a supported scope such as `youtube.readonly`; subscription data could influence local recommendations without creating a server-side user profile.

Never collect Google passwords. Prefer the platform-supported external browser or system authentication session over an embedded WebView; Google recommends moving native OAuth to browser tabs rather than WebViews. Use the supported browser-based flow for the web app and native authorization for mobile; exact cross-platform behavior remains an open decision. Keep tokens out of the Worker, R2, logs, and the public feed. On mobile, use platform secure storage if tokens must persist. For web, decide whether a connection can be session-only or what browser storage and threat model are acceptable; ordinary web storage is not equivalent to native secure storage.

OAuth must not be presented as a way to import YouTube watch history. The documented `activities.list` resource returns channel activity events, not a watch-history feed; `home=true` is deprecated and returns an empty response. The documented Data API surface cited here does not provide a supported endpoint for importing a user's watched-video history.

## Data flow sketch

```mermaid
flowchart LR
  YT[YouTube public search] -->|shared category results| W[Hourly Worker]
  W -->|one public JSON object| R2[(R2 feed)]
  R2 -->|static feed URL| C[Web or mobile client]
  C -->|local category filter| P[On-device preferences]
  C -->|explicit seen/opened IDs| S[On-device seen state]
  C -. optional user consent .-> O[External browser OAuth]
  O -. token stays client-side .-> YTU[YouTube authorized API]
  YTU -. subscriptions, if authorized .-> C
  C -->|user opens video| YTV[YouTube app or site]
  YTV -. no completion signal today .-> C
```

The optional OAuth path is a proposal only. The public-feed path must remain independent of it. Never send OAuth tokens, subscription data, user filters, or per-device seen IDs to the Worker or R2.

## Gaps and decisions to resolve

1. **Persistence semantics:** Decide whether preferences and seen/opened IDs are memory-only or saved across restarts, how long they persist, and whether OS/browser backup or device migration includes them. Provide a clear local reset/delete action.
2. **OAuth scope and consent:** Decide whether subscription-based enrichment adds enough value to justify consent. Keep it opt-in and request only scopes needed by a shipped feature. Define connect, disconnect, token revocation, and deletion of data obtained under consent. Anonymous browsing remains available after denial or revocation.
3. **Web/mobile parity:** Decide whether OAuth is offered on both clients and whether web tokens are session-only. Native authorization should use a system browser/authentication session, not a WebView.
4. **No sync for now:** Preferences, OAuth tokens, and seen state are per device. Cross-device sync and IntentView identity are excluded unless separately approved.
5. **Feed freshness and fallback:** The feed currently includes `generatedAt` and `schemaVersion`, and R2 retains the last successfully written object if a scheduled refresh fails. Clients currently have no persistent/offline feed cache or stale-feed warning. Decide the freshness threshold, offline fallback, user-facing stale/error state, and compatibility/version strategy as the feed schema and upstream sources evolve.
6. **Recommendation inputs and refresh:** The Worker currently makes one public search request for each of three example categories on an hourly schedule. The current documented default `search.list` allowance is 100 calls/day; three hourly categories use 72 calls/day before retries, pagination, or other callers. Revisit category count and refresh cadence before scaling.
7. **YouTube API policy review:** Before shipping OAuth, on-device history, or public cached API metadata, review the current Developer Policies and required minimum functionality with the actual data lifecycle and UI. The current policy text says an in-app consent revocation must revoke the token and delete authorized data as soon as possible (within 7 calendar days); a revocation through Google account settings requires deletion of related API data as soon as possible (within 30 calendar days). In particular, check scope/consent, privacy-policy and Terms links, user revocation and deletion obligations, retention/refresh limits for API data, required YouTube attribution, and embedded-player requirements if playback is brought in-app. This note flags review areas; it is not a compliance determination.

## Official references

- [YouTube Data API authentication](https://developers.google.com/youtube/data/guides/authentication) — API key for public data; OAuth for private user data and supported flows/scopes.
- [`subscriptions.list`](https://developers.google.com/youtube/data/reference/rest/v3/subscriptions/list) — `mine=true` and required authorization scopes.
- [`activities.list`](https://developers.google.com/youtube/data/reference/rest/v3/activities/list) — channel activities; deprecated `home=true` behavior.
- [YouTube API Services Developer Policies](https://developers.google.com/youtube/terms/developer-policies) — consent, privacy, token revocation, data deletion/retention, and handling of API data.
- [Requirements for Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality) — embedded-player behavior, identity/referrer, player size, and playback requirements.
- [Google OAuth via WebView remediation](https://support.google.com/faqs/answer/12284343) — use browser-based OAuth rather than an embedded WebView for authentication.
- [YouTube Data API quota costs](https://developers.google.com/youtube/data/determine_quota_cost) — current `search.list` allowance and per-call cost.
