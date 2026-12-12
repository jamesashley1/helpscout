// A small in-memory rate limiter: at most perHour requests per IP address in
// any 60-minute window. Counts reset when the server restarts, and each server
// process counts on its own. A deployment with several servers needs a shared
// store such as Redis instead.
const HOUR = 60 * 60 * 1000;

export function rateLimit(perHour, now = Date.now) {
  const hits = new Map(); // ip -> request times, oldest first
  return (req, res, next) => {
    if (!perHour) return next();
    const t = now();
    if (hits.size > 10000) for (const [ip, list] of hits) if (t - list.at(-1) >= HOUR) hits.delete(ip);
    const list = (hits.get(req.ip) || []).filter((x) => t - x < HOUR);
    if (list.length >= perHour) {
      const wait = Math.ceil((list[0] + HOUR - t) / 1000);
      res.set("Retry-After", String(wait));
      return res.status(429).json({ error: `You've reached the limit of ${perHour} requests an hour. Try again in ${Math.ceil(wait / 60)} minutes, or call 211.` });
    }
    list.push(t);
    hits.set(req.ip, list);
    next();
  };
}
