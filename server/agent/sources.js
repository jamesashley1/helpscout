// Source quality for web_search. Each search runs twice in parallel: a full
// search that skips the domains below, and a smaller one limited to .gov
// sites. Results are merged with official sites first and labeled, so Claude
// can prefer them.

// Sites that list other programs, sell leads, or host unverified posts. Their
// phone numbers and rules are often out of date. Add to this list when a live
// run cites one. Tavily matches subdomains too.
export const BLOCKED_DOMAINS = [
  // aggregators and lead-generation sites seen in live runs
  "needhelppayingbills.com",
  "financialsupportresources.com",
  "grantsights.com",
  "resourceassistanceusa.com",
  "nationalreliefprogram.org",
  "rigginsstrategicsolutions.com",
  "benefitsusa.org",
  "medicaideligibilitycalculator.com",
  "stategrantsguide.com",
  "energyassistance.us",
  "factually.co",
  "freefurniturevouchers.com",
  "getgovtgrants.com",
  "churchesthathelpwith.com",
  "voucherready.com",
  // social media and review sites
  "facebook.com",
  "instagram.com",
  "x.com",
  "twitter.com",
  "tiktok.com",
  "youtube.com",
  "reddit.com",
  "linkedin.com",
  "pinterest.com",
  "nextdoor.com",
  "yelp.com",
];

const blocked = (host) => BLOCKED_DOMAINS.some((d) => host === d || host.endsWith("." + d));

// Government sites, and 211, which is run by United Way with local partners.
export const isOfficial = (host) => /\.(gov|mil)$/.test(host) || /\.[a-z]{2}\.us$/.test(host) || /(^|\.)211[a-z]*\.org$/.test(host);

export const SEARCH_OPTIONS = { searchDepth: "advanced", maxResults: 6, country: "united states", excludeDomains: BLOCKED_DOMAINS };
export const OFFICIAL_OPTIONS = { searchDepth: "basic", maxResults: 3, country: "united states", includeDomains: [".gov"] };
export const MAX_RESULTS = 8;

// Merge the two result lists: drop blocked hosts and repeated URLs, put
// official sites first, keep at most MAX_RESULTS.
export function mergeResults(lists, hostname) {
  const seen = new Set();
  const out = [];
  for (const r of lists.flat()) {
    const host = hostname(r.url);
    if (seen.has(r.url) || blocked(host)) continue;
    seen.add(r.url);
    out.push({ ...r, host, official: isOfficial(host) });
  }
  out.sort((a, b) => Number(b.official) - Number(a.official));
  return out.slice(0, MAX_RESULTS);
}

// Marks each program's sources official or not, the same way search results
// are marked, so the page can badge them. Runs after Claude submits the plan.
export function markOfficialSources(plan, hostname) {
  for (const p of plan.programs || []) for (const s of p.sources || []) s.official = isOfficial(hostname(s.url));
  return plan;
}
