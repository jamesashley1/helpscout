// API clients. Both are null when keys are missing, and the routes answer
// accordingly; the frontend then runs in demo mode.
import Anthropic from "@anthropic-ai/sdk";
import { tavily } from "@tavily/core";
import { hasKeys } from "./config.js";

export const anthropic = hasKeys ? new Anthropic() : null;
export const tvly = hasKeys ? tavily({ apiKey: process.env.TAVILY_API_KEY }) : null;
