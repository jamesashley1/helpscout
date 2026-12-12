import "dotenv/config";

export const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
export const PORT = Number(process.env.PORT) || 3000;
export const MAX_TURNS = 10;
export const hasKeys = Boolean(process.env.ANTHROPIC_API_KEY && process.env.TAVILY_API_KEY);
