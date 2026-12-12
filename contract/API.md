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
| `step` | `kind`, `text`, optional `query`, optional `urls` | One thing the agent is doing. `kind` is one of `think`, `search`, `read`, `map`, `warn`. `query` comes with `search`; `urls` (hostnames) comes with `read`. The client also adds a `done` step of its own. |
| `sources` | `sources: [{ title, url, host, official }]` | Search results for the `search` step just before it, government sites first. `official` is true for government sites and 211. It is optional: the demo fixtures leave it out. |
| `plan` | `plan` | The finished plan. See below. |
| `done` | | The stream is about to close. |
| `error` | `message` | Something failed. The stream closes after this. |

`fixtures/trace.en.json` is a realistic sequence of `step` and `sources` events.

### The plan

A plan matches `plan.schema.json`, plus fields the server adds after geocoding, which Claude never fills in:

- `center: { lat, lng } | null`, the location of the ZIP code
- `programs[].lat`, `programs[].lng`, set only for programs whose `address` could be geocoded

`fixtures/plan.en.json` is a complete example.

## `POST /api/translate`

Request body: `{ "plan": <plan>, "language": "Spanish" }`

Response: `{ "plan": <plan> }` with every human-readable string translated. Ids, enums, URLs, phone numbers, addresses and coordinates come back unchanged. On failure it returns `{ "error": "..." }` with status 400 (no keys) or 500.
