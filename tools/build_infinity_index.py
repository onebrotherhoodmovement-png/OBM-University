#!/usr/bin/env python3
"""Build the OBM INFINITY V1.2.2 catalog revision and search index.

Writes two files into site/data:
  catalog-revision.json  SHA-256 of the manifest, the templates file and every catalog shard, plus a combined revision hash.
  infinity-index.json    Optional per-shard Bloom filters, bound to that revision AND to a SHA-256 digest stored in catalog-revision.json.

Why content hashes: file names and record counts do not change when a listing is edited in place, so a count-based fingerprint
can leave a stale index in service. The browser recomputes the SHA-256 of every file it reads and compares it with this file.
Anything that does not match is treated as "catalog changed": the index and cached results are discarded and the search uses
the real catalog content.

Usage:
  python tools/build_infinity_index.py            # rebuild both files (atomic; safe to re-run)
  python tools/build_infinity_index.py --check    # exit 1 if either file is missing or out of date (use in CI or after harvest)
  python tools/build_infinity_index.py --data DIR

The Bloom hash functions must stay identical to fnv()/bloomHas() in site/infinity/v1.2/kf-search.js.
"""
import argparse, base64, datetime, hashlib, json, os, re, sys

K = 5
BITS_PER_TOKEN = 12
MIN_BITS = 8192
TOKEN = re.compile(r'[a-z0-9]+')
FORMAT = 3   # 3 = revision file carries the index digest; format 2 (V1.2.1) files are rejected by V1.2.2

def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

def fnv(token, basis):
    h = basis & 0xFFFFFFFF
    for ch in token.encode('ascii'):
        h ^= ch
        h = (h * 16777619) & 0xFFFFFFFF
    return h

def positions(token, m):
    h1 = fnv(token, 0x811C9DC5)
    h2 = fnv(token, 0x9747B28C) | 1
    mask = m - 1
    return [((h1 + i * h2) & 0xFFFFFFFF) & mask for i in range(K)]

def catalog_files(manifest):
    return [s['f'] for s in manifest.get('shards', [])] + [s['f'] for s in manifest.get('lessonShards', [])]

def combined(manifest_sha, templates_name, files):
    """Canonical string; kf-search.js recomputes it the same way."""
    lines = ['manifest.json:' + manifest_sha, templates_name + ':' + files[templates_name]['sha256']]
    for name in files:
        if name != templates_name:
            lines.append(name + ':' + files[name]['sha256'])
    return hashlib.sha256(('\n'.join(lines) + '\n').encode('utf-8')).hexdigest()

def compute_revision(data):
    manifest_path = os.path.join(data, 'manifest.json')
    manifest = json.load(open(manifest_path, encoding='utf-8'))
    tname = manifest['templates']
    names = [tname] + catalog_files(manifest)
    counts = {s['f']: s['n'] for s in manifest.get('shards', []) + manifest.get('lessonShards', [])}
    files = {}
    for n in names:
        p = os.path.join(data, n)
        entry = {'sha256': sha256_file(p), 'bytes': os.path.getsize(p)}
        if n in counts:
            entry['n'] = counts[n]
        files[n] = entry
    msha = sha256_file(manifest_path)
    return manifest, {
        'format': FORMAT, 'algorithm': 'sha256',
        'manifest': {'sha256': msha}, 'templates': tname, 'files': files,
        'revision': combined(msha, tname, files),
    }

def build_index(data, manifest, revision):
    out = {'format': FORMAT, 'revision': revision['revision'], 'k': K, 'shards': {}}
    for s in manifest.get('shards', []) + manifest.get('lessonShards', []):
        rows = json.load(open(os.path.join(data, s['f']), encoding='utf-8'))
        if len(rows) != s['n']:
            sys.exit(f"refusing: {s['f']} has {len(rows)} rows but manifest says {s['n']}")
        toks = set()
        for r in rows:
            toks.update(TOKEN.findall((r.get('title') or '').lower()))
            toks.update(TOKEN.findall((r.get('desc') or '').lower()))
        m = MIN_BITS
        while m < len(toks) * BITS_PER_TOKEN:
            m *= 2
        bits = bytearray(m // 8)
        for t in toks:
            for p in positions(t, m):
                bits[p >> 3] |= 1 << (p & 7)
        out['shards'][s['f']] = {'n': s['n'], 'm': m, 'k': K, 'b': base64.b64encode(bytes(bits)).decode('ascii')}
    return out

def dumps(obj):
    """Deterministic serialization: the exact bytes are hashed, published and compared byte-for-byte by --check."""
    return json.dumps(obj, separators=(',', ':')).encode('utf-8')

def write_atomic(path, data):
    tmp = path + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(data)
    os.replace(tmp, path)

def revision_core(rev):
    return {k: v for k, v in rev.items() if k != 'generated'}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'site', 'data'))
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    data = args.data
    rev_path, idx_path = os.path.join(data, 'catalog-revision.json'), os.path.join(data, 'infinity-index.json')
    manifest, revision = compute_revision(data)
    # The index is derived deterministically from the catalog, so the complete expected bytes can be regenerated and compared.
    idx_bytes = dumps(build_index(data, manifest, revision))
    revision['index'] = {'sha256': hashlib.sha256(idx_bytes).hexdigest(), 'bytes': len(idx_bytes)}
    if args.check:
        problems = []
        try:
            disk_rev = json.load(open(rev_path, encoding='utf-8'))
            disk_idx = open(idx_path, 'rb').read()
        except (OSError, ValueError) as e:
            print('CHECK FAILED: missing or unreadable file:', e); sys.exit(1)
        if revision_core(disk_rev) != revision_core(revision):
            problems.append('catalog-revision.json does not match the current catalog (or its index digest)')
        if disk_idx != idx_bytes:
            problems.append('infinity-index.json differs from the index regenerated from the catalog (content, structure or encoding)')
        if problems:
            print('CHECK FAILED:', '; '.join(problems), revision['revision'][:16]); sys.exit(1)
        print('CHECK OK', revision['revision'][:16], 'index', revision['index']['sha256'][:16]); sys.exit(0)
    # Remove stale outputs first so a failure can never leave an old revision beside new data.
    for p in (rev_path, idx_path):
        if os.path.exists(p):
            os.remove(p)
    revision['generated'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    write_atomic(idx_path, idx_bytes)
    write_atomic(rev_path, dumps(revision))
    print(f"catalog revision {revision['revision'][:16]}...  files hashed: {len(revision['files'])}; index {len(idx_bytes)/1024:.0f} KB sha256 {revision['index']['sha256'][:16]}")

if __name__ == '__main__':
    main()
