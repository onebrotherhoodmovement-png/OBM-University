#!/usr/bin/env python3
"""Build site/data/infinity-index.json for OBM INFINITY V1.2.

A small Bloom filter per catalog file records which lowercase ASCII words appear in the titles and descriptions of that
file's listings. The INFINITY search worker uses it to skip files that cannot contain any search term.

Safety properties:
  * Bloom filters have no false negatives, so a skipped file never holds a match.
  * The index stores the catalog fingerprint (file names + record counts + templates file name). The worker ignores the
    index whenever it does not equal the live manifest's fingerprint and scans every file instead.
  * The hash functions here must stay identical to fnv()/bloomHas() in site/infinity/v1.2/kf-search.js.

Run after tools/build_catalog.py:   python tools/build_infinity_index.py
Optional arguments: --data DIR (default site/data)
"""
import argparse, base64, datetime, json, math, os, re, sys

K = 5          # hash functions
BITS_PER_TOKEN = 12
MIN_BITS = 8192
TOKEN = re.compile(r'[a-z0-9]+')

def fnv(token: str, basis: int) -> int:
    h = basis & 0xFFFFFFFF
    for ch in token.encode('ascii'):
        h ^= ch
        h = (h * 16777619) & 0xFFFFFFFF
    return h

def positions(token: str, m: int):
    h1 = fnv(token, 0x811C9DC5)
    h2 = fnv(token, 0x9747B28C) | 1
    mask = m - 1
    return [((h1 + i * h2) & 0xFFFFFFFF) & mask for i in range(K)]

def fingerprint(manifest: dict) -> str:
    files = list(manifest.get('shards', [])) + list(manifest.get('lessonShards', []))
    return '|'.join(f"{s['f']}:{s['n']}" for s in files) + '#' + manifest.get('templates', '')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'site', 'data'))
    args = ap.parse_args()
    data = args.data
    manifest = json.load(open(os.path.join(data, 'manifest.json'), encoding='utf-8'))
    out = {'format': 1, 'fingerprint': fingerprint(manifest), 'k': K,
           'generated': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'shards': {}}
    total = 0
    for s in list(manifest.get('shards', [])) + list(manifest.get('lessonShards', [])):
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
        total += len(bits)
    path = os.path.join(data, 'infinity-index.json')
    json.dump(out, open(path, 'w', encoding='utf-8'), separators=(',', ':'))
    print(f"infinity-index.json: {len(out['shards'])} files, {total/1024:.0f} KB of filters, {os.path.getsize(path)/1024:.0f} KB on disk")

if __name__ == '__main__':
    main()
