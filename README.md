# HelpScout

Describe your situation in your own words. Get a sourced, local plan you can start today.

**Claude** runs as an agent: it works out what the person needs, decides what to search, reads official pages, rates eligibility, and writes scripts. **Tavily** gives it the live web: `search` finds local programs, `extract` reads the official pages so phone numbers, deadlines and rules come from a real source.

## Run it

```bash
npm install
cp .env.example .env      # add ANTHROPIC_API_KEY and TAVILY_API_KEY
npm start                 # http://localhost:3000
npm test                  # checks the sample data against the contract
```

With no keys it runs in **Demo** mode: the same UI replays a sample run with example data. That's your fallback if the venue wifi dies during judging.

## What's on screen

| Visual | Source |
|---|---|
| Live research trace with search, read and source counters | Server-Sent Events from every Claude tool call |
| Source favicons popping in under each search | Tavily search results |
| Today / This week / This month timeline | `plan.timeline` |
| Program cards with eligibility badge and one-line reason | `plan.programs` |
| Map with category pins (hover a card to light its pin) | Addresses from Tavily extract, geocoded with OpenStreetMap |
| Document checklist with progress ring | `plan.documents` (deduplicated by Claude) |
| Script drawer (editable, copy, call) | `program.draft` |
| English / Español toggle | Re-renders the whole plan through `/api/translate` |
| Crisis banner (988 / 911 / 211) | Claude's `crisis` flag plus a client-side keyword check |

## How it works

```
browser ──POST /api/plan──▶ server/
                              │  Claude (tools: web_search, read_pages, submit_plan)
                              │    ├─ web_search  → Tavily search
                              │    ├─ read_pages  → Tavily extract
                              │    └─ submit_plan → JSON in a fixed schema
                              │  geocode addresses (Nominatim)
browser ◀──SSE: step / sources / plan──┘
```

The key design choice: Claude finishes by calling `submit_plan`, whose input schema *is* the plan format. Every visual is a straight render of that JSON, so there's no parsing of prose.

## Project layout

The project is split so frontend and backend work can go on separately. The two sides meet only at `contract/`.

```
contract/            shared: the plan format, API docs and sample data
  API.md             endpoints and stream events
  plan.schema.json   the plan format (also Claude's submit_plan schema)
  fixtures/          a full sample run, used by demo mode and by the tests
client/              frontend: static files, no build step
  index.html         markup only
  css/styles.css
  js/main.js         entry point: intake form, run flow, language toggle
  js/api.js          the only module that calls the server
  js/demo.js         replays contract/fixtures when the server has no keys
  js/plan.js         timeline, program cards, checklist
  js/trace.js        live research panel
  js/map.js          Leaflet map
  js/drawer.js       script drawer
  js/i18n.js         UI strings (English, Spanish)
  js/icons.js, state.js, util.js
server/              backend
  index.js           Express app: serves client/, contract/ and /api
  routes/api.js      /api/health, /api/plan, /api/translate
  agent/run.js       the Claude agent loop and translation
  agent/tools.js     web_search, read_pages, submit_plan
  agent/prompt.js    system prompt and user messages
  lib/sse.js, lib/geocode.js
test/                contract tests (npm test)
```

**Frontend work** happens in `client/`. Run `npm start` with no keys in `.env` and the page uses demo mode, which replays `contract/fixtures/`. To try a different plan, edit the fixtures. You don't need API keys or any backend code.

**Backend work** happens in `server/`. What the client expects is all in `contract/API.md`. Keep the events and the plan shape as described there and the client keeps working.

**Changing the contract** (a new plan field, a new event type) touches both sides. Change `plan.schema.json` and the fixtures together, update `API.md`, and run `npm test`.

## Tuning for the demo

- **Speed:** a live run takes about 30 to 60 seconds. The trace keeps it watchable. Lower the search budget in `server/agent/prompt.js` if you need faster.
- **Model:** set `CLAUDE_MODEL=claude-opus-5-5` in `.env` for deeper reasoning.
- **Geocoding:** Nominatim allows 1 request per second, so pins appear a few seconds after the plan. For production, swap in Mapbox or Google.
- **Demo data:** the sample programs marked "(sample)" are placeholders. Everything in live mode comes from real sources.

## 90-second demo script

1. Show the intake. Click an example, or type a judge's situation and zip.
2. Narrate the trace: "Claude decided to search rent help first because the 1st is closest."
3. Plan lands. Point at a "Why" line and the source favicons.
4. Hover a card to light its map pin. Tick two checklist items.
5. Open a script. Flip to Español.

## Talking points for judges

- Every claim links to the page it came from. Claude is told never to invent numbers, addresses or deadlines.
- Nothing is stored. The server holds the request in memory for the run only.
- Crisis signals put 988 and 911 above the plan before anything else.
