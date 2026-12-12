// API clients. Both are null when keys are missing, and the routes answer
// accordingly; the frontend then runs in demo mode.
import Anthropic from "@anthropic-ai/sdk";
import { tavily } from "@tavily/core";
import { hasKeys } from "./config.js";

// A key that isn't scoped to one workspace must name the workspace on every
// request. Set ANTHROPIC_WORKSPACE_ID (wrkspc_...) in .env for such a key.
const workspace = process.env.ANTHROPIC_WORKSPACE_ID;

export const anthropic = hasKeys
  ? new Anthropic(workspace ? { defaultHeaders: { "anthropic-workspace-id": workspace } } : {})
  : null;
export const tvly = hasKeys ? tavily({ apiKey: process.env.TAVILY_API_KEY }) : null;
