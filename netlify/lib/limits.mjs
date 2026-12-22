// Best-effort protections held in memory. IMPORTANT: Netlify may run several function
// instances and recycles them, so these limits are per instance, not global. They stop
// accidental floods and repeat searches; they are not a substitute for a shared store
// (for example Netlify Blobs or a database) if heavy traffic is expected.

export function createRateLimiter({ windowMs = 60_000, max = 20, maxKeys = 5000, now = () => Date.now() } = {}) {
  const hits = new Map();
  return function check(key) {
    const t = now();
    if (hits.size > maxKeys) {
      for (const [k, v] of hits) if (t - v.start >= windowMs) hits.delete(k);
      if (hits.size > maxKeys) hits.clear();
    }
    const entry = hits.get(key);
    if (!entry || t - entry.start >= windowMs) {
      hits.set(key, { start: t, count: 1 });
      return { allowed: true, retryAfterSec: 0 };
    }
    entry.count += 1;
    if (entry.count > max) return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.start + windowMs - t) / 1000)) };
    return { allowed: true, retryAfterSec: 0 };
  };
}

export function createCache({ ttlMs = 180_000, max = 200, now = () => Date.now() } = {}) {
  const store = new Map();
  return {
    get(key) {
      const e = store.get(key);
      if (!e) return undefined;
      if (now() - e.at > ttlMs) { store.delete(key); return undefined; }
      return e.value;
    },
    set(key, value) {
      if (store.size >= max) store.delete(store.keys().next().value);
      store.set(key, { at: now(), value });
    },
    size: () => store.size,
  };
}

// Daily upstream budget per provider (UTC day). Returns false once the budget is used.
export function createBudget({ now = () => new Date() } = {}) {
  let day = '';
  const used = new Map();
  return {
    take(providerId, limit) {
      const today = now().toISOString().slice(0, 10);
      if (today !== day) { day = today; used.clear(); }
      const n = used.get(providerId) || 0;
      if (n >= limit) return { ok: false, left: 0 };
      used.set(providerId, n + 1);
      return { ok: true, left: limit - n - 1 };
    },
  };
}
