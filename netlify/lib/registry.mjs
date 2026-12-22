// Source registry: every place the Career Center gets job data from, and its status.
// Add a provider only after its terms, authentication, attribution and caching rules
// have been read and approved by the owner (see site/career docs in the Career Center source package).
//
// kind "api"    = the server searches it on demand and shows individual openings.
// kind "portal" = a link to an official website. The Career Center does NOT search it
//                 and does NOT claim any specific opening exists there.

export const PROVIDERS = [
  {
    id: 'usajobs',
    name: 'USAJOBS (U.S. Office of Personnel Management)',
    shortName: 'USAJOBS',
    kind: 'api',
    homepage: 'https://www.usajobs.gov/',
    termsUrl: 'https://developer.usajobs.gov/guides/terms-of-service',
    docsUrl: 'https://developer.usajobs.gov/api-reference/get-api-search',
    requiredEnv: ['USAJOBS_API_KEY', 'USAJOBS_USER_AGENT'],
    // Hosts a listing link is allowed to point to. Anything else is dropped.
    allowedHosts: ['www.usajobs.gov', 'usajobs.gov'],
    // Upstream budget this site allows itself per server instance per day (not an OPM limit).
    dailyBudget: 2000,
    timeoutMs: 9000,
  },
];

export function providerById(id) {
  return PROVIDERS.find((p) => p.id === id) || null;
}

export function isConfigured(provider, env = process.env) {
  return provider.requiredEnv.every((name) => typeof env[name] === 'string' && env[name].trim() !== '');
}

// Public description of the registry, safe to return to browsers (no secrets, no env values).
export function publicRegistry(env = process.env) {
  return PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    kind: p.kind,
    homepage: p.homepage,
    configured: isConfigured(p, env),
  }));
}
