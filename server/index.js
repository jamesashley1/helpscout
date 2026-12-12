// HelpScout server: serves the static client, the shared contract fixtures
// (used by the client's demo mode) and the /api routes.
import express from "express";
import { fileURLToPath } from "node:url";
import { PORT, MODEL, hasKeys, TRUST_PROXY } from "./config.js";
import { api } from "./routes/api.js";

const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const app = express();
// Behind a proxy, trust its X-Forwarded-For so rate limits count real visitors.
if (TRUST_PROXY) app.set("trust proxy", /^\d+$/.test(TRUST_PROXY) ? Number(TRUST_PROXY) : TRUST_PROXY);
app.use(express.json({ limit: "1mb" }));
app.use("/api", api);
app.use("/contract", express.static(root("contract")));
app.use(express.static(root("client")));

app.listen(PORT, () => {
  console.log(`HelpScout on http://localhost:${PORT}  (${hasKeys ? "live mode, " + MODEL : "no keys: demo mode only"})`);
});
