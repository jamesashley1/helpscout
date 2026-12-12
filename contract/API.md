# HelpScout API contract

This folder is the only thing the client and server share. If you change anything here, tell the other side, update the fixtures, and run `npm test`.

- `plan.schema.json` is the plan format. The server hands it to Claude as the `submit_plan` tool's input schema, so Claude's output already has this shape. The client renders straight from it.
- `fixtures/` holds a full sample run in English and Spanish. The client's demo mode replays it, and `npm test` checks it against the schema.

## `GET /api/health`

```json
{ "ok": true, "live": false, "model": "claude-sonnet-5-5" }
```

`live` is false when the server has no API keys. The client then runs in demo mode and never calls the other endpoints.

## `POST /api/plan`

Request body:

```json
{ "situation": "I got laid off two weeks ago...", "zip": "30030", "language": "English" }
```

`language` is a language name ("English", "Spanish"), which goes into Claude's prompt as written.

The response is a Server-Sent Events stream. Each message is a line `data: <json>` followed by a blank line. Events arrive in this order: any number of `step` and `sources` events, then either `plan` and `done`, or `error`.

| `type` | Fields | Meaning |
|---|---|---|
| `step` | `kind`, `text`, optional `id`, optional `query`, optional `urls` | One thing the agent is doing. `kind` is one of `think`, `search`, `read`, `map`, `warn`. `query` comes with `search`; `urls` (hostnames) comes with `read`. `search` and `read` steps carry an `id`. The client also adds a `done` step of its own. |
| `sources` | `step`, `sources: [{ title, url, host, official }]` | Results for the `search` step whose `id` is `step`, government sites first. Several searches can run at once, so these may not follow their step directly. `official` is true for government sites and 211. If `step` is missing, attach the results to the latest step. |
| `plan` | `plan` | The finished plan. See below. |
| `done` | | The stream is about to close. |
| `error` | `message` | Something failed. The stream closes after this. |

`fixtures/trace.en.json` is a realistic sequence of `step` and `sources` events.

### The plan

A plan matches `plan.schema.json`, plus fields the server adds after geocoding, which Claude never fills in:

- `center: { lat, lng } | null`, the location of the ZIP code
- `programs[].lat`, `programs[].lng`, set only for programs whose `address` could be geocoded
- `programs[].sources[].official`, true for government sites and 211

The server also checks every `phone` and `address` against the search results and pages Claude read. Any it can't find there are set to null before the plan is sent, and a `warn` step says how many were removed.

`fixtures/plan.en.json` is a complete example.

### Rate limit and cancelling

Each visitor (IP address) gets `PLAN_LIMIT_PER_HOUR` plan runs (default 20) and `TRANSLATE_LIMIT_PER_HOUR` translations (default 60) an hour. Past the limit, either endpoint answers `429` with `{ "error": "..." }` and a `Retry-After` header, before any stream starts.

If the client closes the request (the page is closed, or the person starts over), the server stops the agent at its next step.

## Languages

`contract/languages.json` lists the languages the page offers. Each entry has a `code` (used by the page and by `/api/ui`), a `name` (the English name, sent as `language` to `/api/plan` and `/api/translate`) and a `label` written in the language itself. Entries with `short` (English and Spanish) are on the header toggle; the rest are in the "More languages" menu. `dir: "rtl"` marks right-to-left languages.

The server accepts only names and codes from this list. `/api/plan` falls back to English for any other `language`; `/api/translate` and `/api/ui` answer 400.

`contract/ui-strings.json` holds the page's own words in English and Spanish. Both sides read it.

## `POST /api/ui`

Request body: `{ "language": "vi" }`

Response: `{ "strings": { ... } }`: the page's own words in that language, with the same keys as the English strings in `contract/ui-strings.json`. English and Spanish come straight from that file. Other languages are translated from the English strings by Claude the first time anyone asks, then kept in memory until the server restarts. A translated string that is missing or has lost a placeholder such as `{zip}` is replaced by the English one. Shares the translation rate limit. Without API keys only `en` and `es` work.

## `POST /api/translate`

Request body: `{ "plan": <plan>, "language": "Spanish" }` (`language` is a `name` from `contract/languages.json`)

Response: `{ "plan": <plan> }` with every human-readable string translated. Ids, enums, URLs, phone numbers, addresses and coordinates come back unchanged. On failure it returns `{ "error": "..." }` with status 400 (no keys) or 500.
