import "dotenv/config";

export const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
// Thinking depth for plan runs: low, medium, high, xhigh or max. Translation always uses low.
export const EFFORT = process.env.CLAUDE_EFFORT || "medium";
export const PORT = Number(process.env.PORT) || 3000;
export const MAX_TURNS = 10;
// FORCE_DEMO=1 keeps the page in demo mode even when keys are set (used by the browser tests).
export const hasKeys = Boolean(process.env.ANTHROPIC_API_KEY && process.env.TAVILY_API_KEY && !process.env.FORCE_DEMO);

// Requests per visitor (IP address) per hour. 0 turns the limit off.
const limit = (v, fallback) => (v === undefined || v === "" ? fallback : Number(v));
export const PLAN_LIMIT_PER_HOUR = limit(process.env.PLAN_LIMIT_PER_HOUR, 20);
export const TRANSLATE_LIMIT_PER_HOUR = limit(process.env.TRANSLATE_LIMIT_PER_HOUR, 60);
// Set when the server runs behind a proxy or load balancer, so req.ip is the visitor's address.
export const TRUST_PROXY = process.env.TRUST_PROXY || "";
