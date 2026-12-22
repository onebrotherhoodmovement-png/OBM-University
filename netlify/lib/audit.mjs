// Structured audit log. One JSON line per event to the function log (Netlify keeps these).
// Only an allow-list of fields is ever written. Search words, locations, IP addresses,
// API keys and user agents are never logged.
const ALLOWED = new Set([
  'provider', 'status', 'httpStatus', 'ms', 'count', 'total', 'page', 'cache', 'reason',
  'limited', 'budgetLeft', 'kind', 'checked', 'ok', 'failed', 'enabled',
]);

export function audit(event, fields = {}, sink = (line) => console.log(line)) {
  const safe = { t: new Date().toISOString(), event: String(event).slice(0, 60) };
  for (const [key, value] of Object.entries(fields)) {
    if (!ALLOWED.has(key)) continue;
    if (typeof value === 'number' || typeof value === 'boolean') safe[key] = value;
    else if (typeof value === 'string') safe[key] = value.slice(0, 80);
  }
  sink(JSON.stringify(safe));
  return safe;
}
