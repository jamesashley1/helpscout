// The only module that talks to the server. Endpoints and event shapes are
// documented in contract/API.md.

export async function getHealth() {
  try {
    const r = await fetch("/api/health", { cache: "no-store" });
    if (r.ok) return await r.json();
  } catch {}
  return { ok: false, live: false };
}

// POST /api/plan and call onEvent(event) for each Server-Sent Event.
// signal (optional) cancels the request; the server then stops the agent.
export async function streamPlan({ situation, zip, language }, onEvent, signal) {
  const res = await fetch("/api/plan", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ situation, zip, language }),
  });
  // A refusal before the stream starts (such as the rate limit) is plain JSON.
  if (!res.ok || !res.headers.get("content-type")?.includes("text/event-stream")) {
    const j = await res.json().catch(() => ({}));
    return onEvent({ type: "error", message: j.error || `The server answered ${res.status}.` });
  }
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const parts = buf.split("\n\n");
    buf = parts.pop();
    for (const part of parts) {
      if (part.startsWith("data: ")) { try { onEvent(JSON.parse(part.slice(6))); } catch {} }
    }
  }
}

export async function translate(plan, language) {
  const r = await fetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plan, language }),
  });
  const j = await r.json().catch(() => ({}));
  return r.ok ? j : { error: j.error || `The server answered ${r.status}.` };
}
