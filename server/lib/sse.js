// Server-Sent Events over a normal response. Returns a send(event) function.
// Event shapes are documented in contract/API.md.
export function sse(res) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });
  return (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);
}

export const hostname = (u) => {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; }
};
