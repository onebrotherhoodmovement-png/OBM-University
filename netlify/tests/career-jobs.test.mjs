import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduleText, normalizeUsajobs, dedupeJobs, searchProviders, closingInstant, safeHttpsUrl, PAGE_SIZE } from '../lib/jobs-core.mjs';
import { createHandler } from '../functions/jobs.mjs';
import { createRateLimiter, createCache, createBudget } from '../lib/limits.mjs';
import { audit } from '../lib/audit.mjs';
import { publicRegistry, PROVIDERS } from '../lib/registry.mjs';

const NOW = new Date('2026-12-22T12:00:00Z');
function item(id = '1', extra = {}) {
  return { MatchedObjectId: id, MatchedObjectDescriptor: { PositionTitle: 'TEST role', OrganizationName: 'TEST agency', PositionURI: 'https://www.usajobs.gov/job/' + id, ApplyURI: ['https://www.usajobs.gov/job/' + id + '/apply'], PublicationStartDate: '2026-12-10', ApplicationCloseDate: '2099-01-01T00:00:00Z', PositionLocationDisplay: 'Test location', PositionRemuneration: [{ MinimumRange: '30000', MaximumRange: '40000', Description: 'Per Year' }], PositionSchedule: [{ Name: 'Full-time' }], ...extra } };
}
const KEYED = { USAJOBS_API_KEY: 'TEST-secret-key', USAJOBS_USER_AGENT: 'test@example.invalid' };
const okFetch = (items, total = 30) => async () => ({ ok: true, json: async () => ({ SearchResult: { SearchResultCountAll: total, SearchResultItems: items } }) });

test('closing instants: date-only is open through that day; bad values are unknown', () => {
  assert.equal(closingInstant('2026-12-22'), Date.parse('2026-12-22T23:59:59.999Z'));
  assert.equal(closingInstant(''), null);
  assert.equal(closingInstant('not a date'), null);
  assert.equal(safeHttpsUrl('https://www.usajobs.gov/x', ['www.usajobs.gov']) !== null, true);
  assert.equal(safeHttpsUrl('https://www.usajobs.gov.evil.example/x', ['www.usajobs.gov']), null);
  assert.equal(safeHttpsUrl('http://www.usajobs.gov/x', ['www.usajobs.gov']), null);
});

test('USAJOBS normalizer: drops expired, duplicate and unsafe; keeps source data as supplied', () => {
  const { jobs, dropped } = normalizeUsajobs([
    item('1'), item('1'), item('2', { ApplicationCloseDate: '2026-12-01' }),
    item('3', { PositionURI: 'https://www.usajobs.gov.evil.example/job' }), item('4', { PositionTitle: '' }), null,
  ], { now: NOW });
  assert.equal(jobs.length, 1);
  assert.deepEqual(dropped, { expired: 1, unsafe: 1, invalid: 2, duplicate: 1 });
  const j = jobs[0];
  assert.equal(j.id, 'usajobs:1');
  assert.equal(j.salaryMin, '30000');
  assert.equal(j.postedDate, '2026-12-10');
  assert.equal(j.closeDate, '2099-01-01');
  assert.equal(j.url, 'https://www.usajobs.gov/job/1');
  assert.equal(j.applyUrl, 'https://www.usajobs.gov/job/1/apply');
  assert.equal(j.source.name, 'USAJOBS');
  assert.equal(j.verification, 'source-listed');
});

test('uncertain listings are flagged, never silently trusted; pay is never invented', () => {
  const { jobs } = normalizeUsajobs([
    item('a', { ApplicationCloseDate: '' }),
    item('b', { ApplicationCloseDate: '2026-12-24' }),
    item('c', { PublicationStartDate: '', PositionRemuneration: [] }),
  ], { now: NOW });
  const by = Object.fromEntries(jobs.map((j) => [j.id, j]));
  assert.ok(by['usajobs:a'].flags.includes('closing-date-unconfirmed'));
  assert.equal(by['usajobs:a'].closeDate, '');
  assert.ok(by['usajobs:b'].flags.includes('closing-soon'));
  assert.ok(by['usajobs:c'].flags.includes('posted-date-missing'));
  assert.equal(by['usajobs:c'].salaryMin, ''); assert.equal(by['usajobs:c'].salaryMax, '');
});

test('remote is only claimed when the search asked the source for remote jobs', () => {
  assert.equal(normalizeUsajobs([item()], { now: NOW }).jobs[0].remote, 'unknown');
  assert.equal(normalizeUsajobs([item()], { now: NOW, remoteRequested: true }).jobs[0].remote, 'remote-filter');
});

test('de-duplication across providers keeps the richer record and credits the other source', () => {
  const base = { title: 'IT Specialist', employer: 'Agency', location: 'Raleigh, NC', url: 'https://x.example/1', salaryMin: '', salaryMax: '', postedDate: '', closeDate: '', applyUrl: '', flags: [] };
  const a = { ...base, id: 'p1:1', providerId: 'p1', source: { id: 'p1', name: 'One' } };
  const b = { ...base, id: 'p2:9', providerId: 'p2', source: { id: 'p2', name: 'Two' }, salaryMin: '50000', postedDate: '2026-12-01' };
  const c = { ...base, id: 'p1:2', providerId: 'p1', title: 'Different job', source: { id: 'p1', name: 'One' } };
  const out = dedupeJobs([a, b, c, { ...a }]);
  assert.equal(out.length, 2);
  assert.equal(out[0].providerId, 'p2');
  assert.deepEqual(out[0].alsoListedBy.map((s) => s.name), ['One']);
  assert.equal(dedupeJobs([{ ...a, title: 'IT  specialist!' }, a]).length, 1);
});

test('searchProviders isolates one failing provider and records statuses', async () => {
  const providers = [{ id: 'good', kind: 'api', shortName: 'Good', requiredEnv: [], dailyBudget: 10 }, { id: 'bad', kind: 'api', shortName: 'Bad', requiredEnv: [], dailyBudget: 10 }, { id: 'nokey', kind: 'api', shortName: 'NoKey', requiredEnv: ['NOPE'], dailyBudget: 10 }];
  const adapters = {
    good: async () => ({ jobs: [{ id: 'good:1', providerId: 'good', title: 'A', employer: 'B', location: 'C', source: { id: 'good', name: 'Good' }, flags: [] }], total: 7 }),
    bad: async () => { const e = new Error('boom'); e.httpStatus = 429; throw e; },
    nokey: async () => { throw new Error('should not run'); },
  };
  const lines = [];
  const r = await searchProviders({ keyword: '' }, { env: {}, providers, adapters, audit: (e, f) => lines.push([e, f]) });
  assert.equal(r.jobs.length, 1);
  assert.equal(r.total, 7);
  assert.deepEqual(r.statuses.map((s) => s.id + ':' + s.status), ['bad:rate_limited', 'good:ok', 'nokey:not_configured']);
});

test('handler: not connected is transparent and returns no listings', async () => {
  const h = createHandler({ env: {}, fetch: async () => { throw new Error('must not fetch'); } });
  const r = await h({ httpMethod: 'GET', queryStringParameters: {} });
  const d = JSON.parse(r.body);
  assert.equal(r.statusCode, 200); assert.equal(d.configured, false); assert.deepEqual(d.jobs, []);
});

test('handler: sends the documented request, filters results, never exposes the key', async () => {
  let seen;
  const h = createHandler({ env: KEYED, now: NOW, limiter: createRateLimiter({ max: 100 }), cache: createCache(), budget: createBudget(),
    fetch: async (url, opt) => { seen = { url: new URL(url), opt }; return { ok: true, json: async () => ({ SearchResult: { SearchResultCountAll: 30, SearchResultItems: [item('1'), item('2', { ApplicationCloseDate: '2000-01-01' })] } }) }; } });
  const r = await h({ httpMethod: 'GET', queryStringParameters: { keyword: 'IT support', location: 'Raleigh, NC', remote: 'true', page: '2' } });
  const d = JSON.parse(r.body);
  assert.equal(seen.url.hostname, 'data.usajobs.gov');
  assert.equal(seen.url.pathname, '/api/Search');
  assert.equal(seen.url.searchParams.get('Keyword'), 'IT support');
  assert.equal(seen.url.searchParams.get('LocationName'), 'Raleigh, NC');
  assert.equal(seen.url.searchParams.get('RemoteIndicator'), 'True');
  assert.equal(seen.url.searchParams.get('Page'), '2');
  assert.equal(seen.url.searchParams.get('WhoMayApply'), 'Public');
  assert.equal(seen.url.searchParams.get('ResultsPerPage'), String(PAGE_SIZE));
  assert.equal(seen.opt.headers['Authorization-Key'], 'TEST-secret-key');
  assert.equal(seen.opt.headers['User-Agent'], 'test@example.invalid');
  assert.equal(r.statusCode, 200);
  assert.equal(d.jobs.length, 1); assert.equal(d.page, 2); assert.equal(d.total, 30);
  assert.ok(!r.body.includes('TEST-secret-key') && !r.body.includes('example.invalid'));
});

test('handler: validation, method, rate limit with Retry-After', async () => {
  const h = createHandler({ env: KEYED, now: NOW, fetch: okFetch([item()]), limiter: createRateLimiter({ max: 2, windowMs: 60000 }), cache: createCache(), budget: createBudget() });
  assert.equal((await h({ httpMethod: 'POST' })).statusCode, 405);
  assert.equal((await h({ httpMethod: 'GET', queryStringParameters: { page: '99999' } })).statusCode, 400);
  assert.equal((await h({ httpMethod: 'GET', queryStringParameters: { remote: 'maybe' } })).statusCode, 400);
  assert.equal((await h({ httpMethod: 'GET', queryStringParameters: { page: '1.5' } })).statusCode, 400);
  const ev = { httpMethod: 'GET', queryStringParameters: {}, headers: { 'x-nf-client-connection-ip': '203.0.113.9' } };
  assert.equal((await h(ev)).statusCode, 200);
  assert.equal((await h(ev)).statusCode, 200);
  const limited = await h(ev);
  assert.equal(limited.statusCode, 429);
  assert.ok(Number(limited.headers['Retry-After']) >= 1);
  assert.equal((await h({ ...ev, headers: { 'x-nf-client-connection-ip': '203.0.113.10' } })).statusCode, 200);
});

test('handler: repeat searches use the cache (protects the provider quota)', async () => {
  let calls = 0;
  const h = createHandler({ env: KEYED, now: NOW, fetch: async () => { calls++; return { ok: true, json: async () => ({ SearchResult: { SearchResultCountAll: 1, SearchResultItems: [item()] } }) }; }, limiter: createRateLimiter({ max: 100 }), cache: createCache(), budget: createBudget() });
  const ev = { httpMethod: 'GET', queryStringParameters: { keyword: 'x' } };
  await h(ev); await h(ev); await h({ ...ev, queryStringParameters: { keyword: 'y' } });
  assert.equal(calls, 2);
});

test('handler: provider errors and budget exhaustion give honest messages without leaking details', async () => {
  const mk = (fetchFn, budget) => createHandler({ env: KEYED, now: NOW, fetch: fetchFn, limiter: createRateLimiter({ max: 100 }), cache: createCache(), budget });
  let r = await mk(async () => ({ ok: false, status: 500 }), createBudget())({ httpMethod: 'GET', queryStringParameters: {} });
  assert.equal(r.statusCode, 502); assert.match(JSON.parse(r.body).message, /official portals/);
  r = await mk(async () => ({ ok: false, status: 429 }), createBudget())({ httpMethod: 'GET', queryStringParameters: {} });
  assert.equal(r.statusCode, 429);
  r = await mk(async () => { throw new Error('socket hang up TEST-secret-key'); }, createBudget())({ httpMethod: 'GET', queryStringParameters: {} });
  assert.equal(r.statusCode, 502); assert.ok(!r.body.includes('TEST-secret-key'));
  const spent = { take: () => ({ ok: false, left: 0 }) };
  r = await mk(okFetch([item()]), spent)({ httpMethod: 'GET', queryStringParameters: {} });
  assert.equal(r.statusCode, 429);
  r = await mk(async () => ({ ok: true, json: async () => ({ unexpected: true }) }), createBudget())({ httpMethod: 'GET', queryStringParameters: {} });
  assert.equal(r.statusCode, 502);
});

test('rate limiter, cache and daily budget behave', () => {
  let t = 0;
  const lim = createRateLimiter({ windowMs: 1000, max: 2, now: () => t });
  assert.ok(lim('a').allowed && lim('a').allowed); assert.equal(lim('a').allowed, false);
  t = 1500; assert.ok(lim('a').allowed);
  const cache = createCache({ ttlMs: 100, max: 2, now: () => t });
  cache.set('x', 1); cache.set('y', 2); cache.set('z', 3);
  assert.equal(cache.get('x'), undefined); assert.equal(cache.get('z'), 3);
  t += 200; assert.equal(cache.get('z'), undefined);
  let day = new Date('2026-12-22T10:00:00Z');
  const b = createBudget({ now: () => day });
  assert.ok(b.take('p', 2).ok && b.take('p', 2).ok); assert.equal(b.take('p', 2).ok, false);
  day = new Date('2026-12-23T00:00:01Z'); assert.ok(b.take('p', 2).ok);
});

test('audit log writes only allow-listed fields and never searches, keys or addresses', () => {
  const lines = [];
  audit('provider', { provider: 'usajobs', status: 'ok', keyword: 'secret search', location: 'My Street', ip: '203.0.113.9', apiKey: 'TEST-secret-key', 'user-agent': 'me@example.invalid', count: 3 }, (l) => lines.push(l));
  const out = lines.join('');
  assert.ok(!/secret search|My Street|203\.0|TEST-secret-key|example\.invalid/.test(out));
  assert.deepEqual(Object.keys(JSON.parse(out)).sort(), ['count', 'event', 'provider', 'status', 't']);
});

test('public registry exposes no secrets and states which providers are configured', () => {
  const none = publicRegistry({});
  assert.equal(none[0].configured, false);
  assert.equal(publicRegistry(KEYED)[0].configured, true);
  assert.ok(!JSON.stringify(publicRegistry(KEYED)).includes('TEST-secret-key'));
  for (const p of PROVIDERS) { assert.match(p.termsUrl, /^https:\/\//); assert.ok(p.allowedHosts.length); }
});

test('schedule text: name, code fallback, string, and nothing invented', () => {
  assert.equal(scheduleText([{ Name: 'Full Time', Code: '1' }]), 'Full Time');
  assert.equal(scheduleText([{ Code: '2' }]), 'Part-time');
  assert.equal(scheduleText([{ Name: 'Full-time' }, { Name: 'Full-time' }]), 'Full-time');
  assert.equal(scheduleText('Part-time'), 'Part-time');
  assert.equal(scheduleText([{ Code: '99' }]), '');
  assert.equal(scheduleText(undefined), '');
  assert.equal(scheduleText([]), '');
});
