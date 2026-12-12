# HelpScout

Describe your situation in your own words. Get a sourced, local plan you can start today.

A person types or says what's going on, such as "I lost my job two weeks ago, rent is due on the 1st, and I have two kids", and adds a ZIP code. HelpScout searches the live web for programs near them, checks the official pages, and returns a plan: what to do today, this week and this month, which programs they likely qualify for and why, the documents to gather, what to say when they call, and a short animated run-through of how the call or visit usually goes.

**Who it's for.** People facing a hard moment, such as a lost job, an eviction notice or a power shutoff, who don't know where to turn and are often looking on their phone. It works in English, Spanish and nine other languages, and offers larger text, read-aloud and a Speak button, so anyone can describe their situation and get a plan they can act on.

**Claude** runs as an agent: it works out what the person needs, decides what to search, reads official pages, rates eligibility, and writes the scripts and walkthroughs. **Tavily** gives it the live web: `search` finds local programs, and `extract` reads the official pages so phone numbers, deadlines and rules come from a real source.

## Run it

```bash
npm install
cp .env.example .env      # add ANTHROPIC_API_KEY and TAVILY_API_KEY
npm start                 # http://localhost:3000
npm test                  # server and contract tests (no keys needed)
npm run test:e2e          # browser tests in demo mode, using the installed Chrome
```

Settings beyond the two keys are listed in `.env.example`: thinking effort, rate limits, proxy trust and a switch to force demo mode. Keys that aren't scoped to a workspace also need `ANTHROPIC_WORKSPACE_ID`.

With no keys it runs in **Demo** mode: the same page replays a sample run with example data, in English and Spanish. That's your fallback if the venue wifi dies during judging.

## What's on screen

| What the person sees | Where it comes from |
|---|---|
| Intake box with example situations, a ZIP code, and a **Speak** button that turns speech into text | The browser's speech recognition (Chrome, Edge, Safari). The page says Chrome sends the sound to Google. |
| Loading panel: what Claude is doing now, four stages, and the time so far | Server-Sent Events from every Claude tool call |
| Search log under it, with each search and its sources (government sites marked ✓). It folds to one line when the plan is ready. | Tavily search results |
| **Today** block with numbered steps, call buttons and a tick for each step done, then this week and this month | `plan.timeline` |
| Program cards: what it gives, eligibility and why, deadline, address, sources, a Call or Open website button | `plan.programs` |
| Map of places to go, with green pins (tap one to find its card) | Addresses from Tavily extract, geocoded with OpenStreetMap |
| Document checklist with a progress ring | `plan.documents` (deduplicated by Claude) |
| **See how it goes**: an animated run-through of the call, website or visit. Two figures act out each line, the other side types first, and tips light a bulb. | `program.walkthrough` |
| **What to say**: an editable script, shown under the walkthrough, with copy and call buttons | `program.draft` |
| Print, copy, or text the plan to yourself | Built in the browser; nothing is sent to the server |
| English / Español toggle, and a **More languages** menu: Chinese, Vietnamese, Korean, Tagalog, Russian, Arabic, Haitian Creole, French, Portuguese | The page's words come from `/api/ui`. The plan is written in that language, or translated through `/api/translate`. Arabic switches the page to right to left. |
| **Accessibility** mode: larger text, stronger contrast, no animation, bigger buttons, and read-aloud for the plan and the walkthrough | A header button, remembered on the device. Reading uses the browser's own voice. |
| Crisis banner (988 / 911 / 211) | Claude's `crisis` flag, plus an instant check for crisis phrases in English and Spanish |

## How it works

```
browser ──POST /api/plan──▶ server/
                              │  Claude (tools: web_search, read_pages, submit_plan)
                              │    ├─ web_search  → Tavily search (plus a .gov-only search)
                              │    ├─ read_pages  → Tavily extract
                              │    └─ submit_plan → JSON in a fixed schema
                              │  check phone numbers and addresses against what was read
                              │  geocode addresses (Nominatim)
browser ◀──SSE: step / sources / plan──┘
```

The key design choice: Claude finishes by calling `submit_plan`, whose input schema *is* the plan format. Every part of the page is a straight render of that JSON, so there's no parsing of prose.

## Project layout

The project is split so frontend and backend work can go on separately. The two sides meet only at `contract/`.

```
contract/              shared by both sides
  API.md               endpoints, stream events and languages
  plan.schema.json     the plan format (also Claude's submit_plan schema)
  languages.json       the languages the page offers
  ui-strings.json      the page's own words in English and Spanish
  fixtures/            a full sample run, used by demo mode and by the tests
client/                frontend: static files, no build step
  index.html           markup only
  css/styles.css
  img/                 logo and pin
  js/main.js           entry point: intake, run flow, languages, accessibility mode
  js/api.js            calls to /api/plan and /api/translate
  js/demo.js           replays contract/fixtures when the server has no keys
  js/loading.js        loading panel
  js/trace.js          search log
  js/plan.js           steps, program cards, checklist
  js/walkthrough.js    "How it usually goes" player and figures
  js/drawer.js         program drawer: walkthrough and "What to say"
  js/map.js            Leaflet map
  js/voice-input.js    Speak button (speech to text)
  js/speech.js         read aloud (text to speech)
  js/i18n.js           loads the page's words, and /api/ui for other languages
  js/share.js          print, copy and text the plan
  js/crisis.js         instant crisis-line check (English and Spanish)
  js/icons.js, state.js, util.js
server/                backend
  index.js             Express app: serves client/, contract/ and /api
  routes/api.js        /api/health, /api/plan, /api/translate, /api/ui
  agent/run.js         the Claude agent loop, plan translation, page translation
  agent/tools.js       web_search, read_pages, submit_plan
  agent/prompt.js      system prompt and user messages
  agent/sources.js     blocked sites and official-source ranking
  lib/verify.js        checks phone numbers and addresses against sources
  lib/languages.js     the language list, and merging translated page words
  lib/rate-limit.js, lib/sse.js, lib/geocode.js, lib/validate-plan.js
test/                  server and contract tests (npm test)
e2e/                   browser tests in demo mode (npm run test:e2e)
```

**Frontend work** happens in `client/`. Run `npm start` with no keys in `.env` and the page uses demo mode, which replays `contract/fixtures/`. To try a different plan, edit the fixtures. You don't need API keys or any backend code.

**Backend work** happens in `server/`. What the client expects is all in `contract/API.md`. Keep the events and the plan shape as described there and the client keeps working.

**Changing the contract** (a new plan field, a new event type) touches both sides. Change `plan.schema.json` and the fixtures together, update `API.md`, and run `npm test`.

## Trust, privacy and cost

**Trust checks.** The server checks every phone number and address in a plan against the search results and pages Claude read. Claude gets one chance to find a source for anything missing, and whatever is still unsourced is removed. Search results skip aggregator and social sites (`server/agent/sources.js`) and put government sites first. Each plan tells the person to call and confirm before they go.

**Privacy.** Nothing the person types is stored. The server holds the request in memory for the run only. The accessibility setting is kept in the browser. Speech to text happens in the browser; Chrome sends the audio to Google to do it, and the page says so while listening.

**Languages.** The server accepts only languages from `contract/languages.json`. Page words for a new language are translated once from the English strings and kept in memory until the server restarts. Any string that comes back missing or loses a placeholder falls back to English.

**Cost controls.** Each visitor gets 20 plan runs and 60 translations an hour by default. When the page closes or the person starts over, the server stops the run at its next step.

**Running cost (estimates).** A plan costs about $0.35: about $0.20 of Claude (Sonnet 5.5) and about 18 Tavily credits. Translating a finished plan costs about $0.07. Tavily's free tier (1,000 credits a month) covers about 55 plans. Judging with around 50 plans costs about $10. These are estimates from the code's limits; log `usage` on a live run for exact numbers.

## Hosting

The simplest free option is a [Render](https://render.com) free web service: it runs `npm start` as it is, deploys from GitHub, and takes the API keys as environment variables. The free service sleeps after 15 minutes without visitors and takes about a minute to wake, so open the link a few minutes before judging. Before sharing a public link, set spending limits in the Anthropic Console and in Tavily.

## Tuning for the demo

- **Speed:** a live run takes about 30 to 60 seconds. The loading panel keeps it watchable. Lower the search budget in `server/agent/prompt.js` if you need faster.
- **Model:** set `CLAUDE_MODEL=claude-opus-5-5` in `.env` for deeper reasoning.
- **Geocoding:** Nominatim allows 1 request per second, so pins appear a few seconds after the plan. For production, swap in Mapbox or Google.
- **Demo data:** the sample programs marked "(sample)" are placeholders. Everything in live mode comes from real sources.

## 90-second demo script

1. Show the intake. Tap **Speak** and say a situation, or click an example. Enter a ZIP code.
2. While it runs, point at the loading panel and the search log: government sources get a ✓.
3. The plan lands. Read the Today block, then point at a card's "Why" line and its sources.
4. Tap **See how it goes** on a step. The figures act out the call, line by line.
5. Switch to Español, or pick a language from **More languages**.
6. Turn on **Accessibility** and tap **Read my plan aloud**.

## Talking points for judges

- Every program links to the pages it came from, and the server removes any phone number or address it can't find in them.
- The walkthrough shows people what a call or visit usually looks like before they make it, which makes the first step less daunting.
- Eleven languages, speech input, read-aloud and an accessibility mode, built for someone on a phone under stress.
- Nothing is stored. Crisis signals put 988 and 911 above the plan before anything else.
