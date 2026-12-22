// Job normalization, safety screening, cross-provider de-duplication and provider search.
// No network access happens here except through the fetch function passed in by the caller.
import { PROVIDERS, isConfigured } from './registry.mjs';

export const PAGE_SIZE = 25;
const CLOSING_SOON_DAYS = 3;

export const txt = (value, max = 300) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function safeHttpsUrl(value, allowedHosts) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    if (allowedHosts && !allowedHosts.includes(u.hostname)) return null;
    return u.href;
  } catch {
    return null;
  }
}

// Returns the instant a posting stops accepting applications, or null if unknown/invalid.
// A bare date (no time) is treated as open through the end of that day.
// OPM schedule codes (USAJOBS Search API reference). Used only when a listing gives a code without a name.
const SCHEDULE_CODES = { 1: 'Full-time', 2: 'Part-time', 3: 'Shift work', 4: 'Intermittent', 5: 'Job sharing', 6: 'Multiple schedules' };
export function scheduleText(value) {
  const items = (Array.isArray(value) ? value : value ? [value] : []).slice(0, 3);
  const names = [];
  for (const it of items) {
    const name = typeof it === 'string' ? txt(it) : txt(it && it.Name) || SCHEDULE_CODES[Number(it && it.Code)] || '';
    if (name && !names.includes(name)) names.push(name);
  }
  return names.join(', ');
}

export function closingInstant(value) {
  const s = txt(value, 50);
  if (!s) return null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(s);
  const ms = Date.parse(dateOnly ? s + 'T23:59:59.999Z' : s);
  return Number.isFinite(ms) ? ms : null;
}

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

function postedDay(value) {
  const ms = Date.parse(txt(value, 50));
  return Number.isFinite(ms) ? isoDay(ms) : '';
}

// ---- USAJOBS ---------------------------------------------------------------------------
// Contract: https://developer.usajobs.gov/api-reference/get-api-search (reviewed Dec 22, 2026)
export function normalizeUsajobs(items, { now = new Date(), remoteRequested = false } = {}) {
  const provider = PROVIDERS.find((p) => p.id === 'usajobs');
  const jobs = [];
  const seen = new Set();
  let dropped = { expired: 0, unsafe: 0, invalid: 0, duplicate: 0 };
  for (const item of Array.isArray(items) ? items : []) {
    const d = item && item.MatchedObjectDescriptor;
    if (!d) { dropped.invalid++; continue; }
    const rawId = txt(item.MatchedObjectId, 100);
    const title = txt(d.PositionTitle);
    const employer = txt(d.OrganizationName || d.DepartmentName);
    const url = safeHttpsUrl(d.PositionURI, provider.allowedHosts);
    if (!rawId || !title || !employer) { dropped.invalid++; continue; }
    if (!url) { dropped.unsafe++; continue; }
    if (seen.has(rawId)) { dropped.duplicate++; continue; }
    const closeMs = closingInstant(d.ApplicationCloseDate);
    if (closeMs !== null && closeMs <= now.valueOf()) { dropped.expired++; continue; }
    seen.add(rawId);

    const flags = [];
    if (closeMs === null) flags.push('closing-date-unconfirmed');
    else if (closeMs - now.valueOf() <= CLOSING_SOON_DAYS * 86_400_000) flags.push('closing-soon');
    const posted = postedDay(d.PublicationStartDate);
    if (!posted) flags.push('posted-date-missing');

    const pay = Array.isArray(d.PositionRemuneration) ? d.PositionRemuneration[0] : null;
    const apply = Array.isArray(d.ApplyURI) ? safeHttpsUrl(d.ApplyURI[0], provider.allowedHosts) : null;
    jobs.push({
      id: 'usajobs:' + rawId,
      providerId: 'usajobs',
      title,
      employer,
      url,
      applyUrl: apply || '',
      location: txt(d.PositionLocationDisplay) || 'See listing',
      // USAJOBS does not return a remote flag in the result. Only say "remote" when the
      // search itself asked USAJOBS for remote jobs; otherwise it is unknown.
      remote: remoteRequested ? 'remote-filter' : 'unknown',
      schedule: scheduleText(d.PositionSchedule),
      // Pay is passed through exactly as supplied. Nothing is estimated or inferred.
      salaryMin: txt(pay && pay.MinimumRange, 30),
      salaryMax: txt(pay && pay.MaximumRange, 30),
      salaryInterval: txt(pay && pay.Description, 50),
      postedDate: posted,
      closeDate: closeMs === null ? '' : isoDay(closeMs),
      flags,
      verification: 'source-listed',
      source: { id: 'usajobs', name: provider.shortName, url: provider.homepage },
    });
  }
  return { jobs, dropped };
}

async function usajobsSearch({ keyword, location, remote, page }, { env, fetch: doFetch, now }) {
  const provider = PROVIDERS.find((p) => p.id === 'usajobs');
  const params = new URLSearchParams({ WhoMayApply: 'Public', ResultsPerPage: String(PAGE_SIZE), Page: String(page) });
  if (keyword) params.set('Keyword', keyword);
  if (location) params.set('LocationName', location);
  if (remote) params.set('RemoteIndicator', remote === 'true' ? 'True' : 'False');
  const response = await doFetch('https://data.usajobs.gov/api/Search?' + params, {
    headers: { 'User-Agent': env.USAJOBS_USER_AGENT, 'Authorization-Key': env.USAJOBS_API_KEY, Accept: 'application/json' },
    signal: AbortSignal.timeout(provider.timeoutMs),
  });
  if (!response.ok) {
    const err = new Error('upstream ' + response.status);
    err.httpStatus = response.status;
    throw err;
  }
  const data = await response.json();
  const result = data && data.SearchResult;
  if (!result || !Array.isArray(result.SearchResultItems)) throw new Error('invalid upstream shape');
  const total = Number(result.SearchResultCountAll);
  const { jobs, dropped } = normalizeUsajobs(result.SearchResultItems, { now, remoteRequested: remote === 'true' });
  return { jobs, total: Number.isFinite(total) && total >= 0 ? total : jobs.length, dropped };
}

export const ADAPTERS = { usajobs: usajobsSearch };

// ---- De-duplication across providers ---------------------------------------------------
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const dupKey = (j) => [norm(j.title), norm(j.employer), norm(j.location)].join('|');

const richness = (j) => (j.salaryMin || j.salaryMax ? 1 : 0) + (j.postedDate ? 1 : 0) + (j.closeDate ? 1 : 0) + (j.applyUrl ? 1 : 0);

export function dedupeJobs(jobs) {
  const byKey = new Map();
  const order = [];
  const credit = (list, source, ownSourceId) => (source.id === ownSourceId || list.some((s) => s.id === source.id) ? list : [...list, source]);
  for (const job of jobs) {
    const key = dupKey(job);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...job, alsoListedBy: [] });
      order.push(key);
    } else if (richness(job) > richness(existing)) {
      // Keep the more complete record, and remember every other source that lists the same job.
      const others = credit(existing.alsoListedBy, existing.source, job.source.id);
      byKey.set(key, { ...job, alsoListedBy: others });
    } else {
      existing.alsoListedBy = credit(existing.alsoListedBy, job.source, existing.source.id);
    }
  }
  return order.map((k) => byKey.get(k));
}

// ---- Search every enabled provider, isolating failures ----------------------------------
export async function searchProviders(query, deps) {
  const { env = process.env, fetch: doFetch = globalThis.fetch, now = new Date(), providers = PROVIDERS, adapters = ADAPTERS, budget, cache, audit = () => {} } = deps;
  const statuses = [];
  const collected = [];
  let total = 0;
  await Promise.all(providers.filter((p) => p.kind === 'api').map(async (p) => {
    const info = { id: p.id, name: p.shortName || p.name, status: 'ok', count: 0, total: 0 };
    statuses.push(info);
    if (!isConfigured(p, env)) { info.status = 'not_configured'; audit('provider', { provider: p.id, status: 'not_configured' }); return; }
    const adapter = adapters[p.id];
    if (!adapter) { info.status = 'error'; return; }
    const cacheKey = p.id + '|' + JSON.stringify(query);
    const hit = cache && cache.get(cacheKey);
    if (hit) { collected.push(...hit.jobs); info.count = hit.jobs.length; info.total = hit.total; info.cached = true; total += hit.total; audit('provider', { provider: p.id, status: 'ok', cache: 'hit', count: hit.jobs.length }); return; }
    if (budget) {
      const b = budget.take(p.id, p.dailyBudget);
      if (!b.ok) { info.status = 'budget_exhausted'; audit('provider', { provider: p.id, status: 'budget_exhausted' }); return; }
    }
    const started = Date.now();
    try {
      const out = await adapter(query, { env, fetch: doFetch, now });
      collected.push(...out.jobs);
      info.count = out.jobs.length;
      info.total = out.total;
      total += out.total;
      if (cache) cache.set(cacheKey, { jobs: out.jobs, total: out.total });
      audit('provider', { provider: p.id, status: 'ok', cache: 'miss', count: out.jobs.length, total: out.total, ms: Date.now() - started });
    } catch (err) {
      info.status = err && err.httpStatus === 429 ? 'rate_limited' : 'error';
      audit('provider', { provider: p.id, status: info.status, httpStatus: (err && err.httpStatus) || 0, ms: Date.now() - started });
    }
  }));
  statuses.sort((a, b) => a.id.localeCompare(b.id));
  const jobs = dedupeJobs(collected);
  return { jobs, total, statuses };
}
