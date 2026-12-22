// On-demand job search across the approved providers listed in netlify/lib/registry.mjs.
// Credentials stay in server-side environment variables and are never returned or logged.
import { PAGE_SIZE, searchProviders, txt } from '../lib/jobs-core.mjs';
import { PROVIDERS, isConfigured } from '../lib/registry.mjs';
import { createBudget, createCache, createRateLimiter } from '../lib/limits.mjs';
import { audit } from '../lib/audit.mjs';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const cache = createCache({ ttlMs: 180_000, max: 200 });
const budget = createBudget();

const reply = (statusCode, data, { cache: cacheable = false, retryAfter } = {}) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': cacheable ? 'public, max-age=60, s-maxage=180' : 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...(retryAfter ? { 'Retry-After': String(retryAfter) } : {}),
  },
  body: JSON.stringify(data),
});

const clientKey = (event) => {
  const h = (event && event.headers) || {};
  return txt(h['x-nf-client-connection-ip'] || h['x-forwarded-for'] || 'unknown', 80).split(',')[0].trim() || 'unknown';
};

export function createHandler(deps = {}) {
  return async function handler(event) {
  const env = deps.env || process.env;
  const check = deps.limiter || limiter;
  const doFetch = deps.fetch || globalThis.fetch;
  if (!event || event.httpMethod !== 'GET') return reply(405, { message: 'GET only.' });

  const apiProviders = PROVIDERS.filter((p) => p.kind === 'api');
  if (!apiProviders.some((p) => isConfigured(p, env))) {
    return reply(200, {
      configured: false,
      jobs: [],
      providers: apiProviders.map((p) => ({ id: p.id, name: p.shortName, status: 'not_configured', count: 0, total: 0 })),
      message: 'Live job search is not connected yet. Use the official portals below in the meantime.',
    });
  }

  const q = event.queryStringParameters || {};
  const keyword = txt(q.keyword, 100);
  const location = txt(q.location, 100);
  const remote = txt(q.remote, 5);
  const page = Number(q.page || 1);
  if (!Number.isInteger(page) || page < 1 || page > 100 || !['', 'true', 'false'].includes(remote)) {
    return reply(400, { configured: true, message: 'Invalid search parameters.' });
  }

  const rate = check(clientKey(event));
  if (!rate.allowed) {
    audit('rate_limited', { limited: true });
    return reply(429, { configured: true, message: 'Too many searches. Please wait a minute and try again.' }, { retryAfter: rate.retryAfterSec });
  }

  const result = await searchProviders({ keyword, location, remote, page }, { env, fetch: doFetch, now: deps.now || new Date(), budget: deps.budget || budget, cache: deps.cache || cache, audit });
  const anyOk = result.statuses.some((s) => s.status === 'ok');
  if (!anyOk) {
    const limited = result.statuses.some((s) => s.status === 'rate_limited' || s.status === 'budget_exhausted');
    return reply(limited ? 429 : 502, {
      configured: true,
      jobs: [],
      providers: result.statuses,
      message: limited
        ? 'Live job search is busy right now. Please try again later or use the official portals below.'
        : 'Live job search could not reach its source. Please use the official portals below.',
    }, limited ? { retryAfter: 60 } : {});
  }
  return reply(200, {
    configured: true,
    jobs: result.jobs,
    total: result.total,
    page,
    pageSize: PAGE_SIZE,
    providers: result.statuses,
    fetchedAt: (deps.now || new Date()).toISOString(),
  }, { cache: true });
  };
}

export const handler = createHandler();
