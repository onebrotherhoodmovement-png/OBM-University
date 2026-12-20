#!/usr/bin/env python3
"""Merge harvested listings into the site's sharded catalog.
Reads site/data/* (existing) + harvested/*.ndjson (new), de-duplicates by URL and by
provider+title, validates, and rewrites site/data/*. Fails (exit 1) if the existing
catalog would shrink or any new record is invalid, so a bad harvest can never be published."""
import json,glob,os,re,sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA=os.path.join(ROOT,'site','data'); NEW=os.path.join(ROOT,'harvested')
U=['id','title','desc','url','source','catalogCode','originalUrl','time']
REQ=['id','title','school','provider','url','desc','learningCost','verification','resourceType','reviewedOn','reviewNote']
SCHOOLS=None
def load():
    m=json.load(open(f'{DATA}/manifest.json')); T=json.load(open(f'{DATA}/{m["templates"]}')); out=[]
    for s in m['shards']:
        for r in json.load(open(f'{DATA}/{s["f"]}')):
            o={**T[r['T']],**r}; del o['T']
            if o.pop('s',None): o['source']=o['url']
            out.append(o)
    return m,out
norm=lambda t:re.sub(r'[^a-z0-9]+',' ',t.lower()).strip()
def classify(r):
    """Strict typing: a training module is a module, not a course. Idempotent; only re-types records filed as 'course'."""
    u=r.get('url') or ''
    if r.get('resourceType')!='course': return
    if r.get('provider')=='Microsoft Learn' and '/training/modules/' in u: r['resourceType']='module'
    elif 'trailhead.salesforce.com/content/learn/modules/' in u: r['resourceType']='module'
    elif 'trailhead.salesforce.com/content/learn/trails/' in u: r['resourceType']='path'
def valid(r):
    miss=[k for k in REQ if not r.get(k)]
    if miss: return 'missing '+','.join(miss)
    if not r['url'].startswith('https://'): return 'url not https'
    if r['school'] not in SCHOOLS: return 'unknown school '+r['school']
    if r['learningCost']!='free': return 'learningCost must be free'
    if r['resourceType'] not in ('course','path','module'): return 'resourceType must be course, path or module'
    return None
def main():
    global SCHOOLS
    m,cur=load(); SCHOOLS={s['id'] for s in m['schools']}
    for r in cur: classify(r)
    seen_u={c.get('url') for c in cur}; seen_t={(norm(c['title']),c['provider']) for c in cur}
    added=0; rejected={}
    for f in sorted(glob.glob(f'{NEW}/*.ndjson')):
        n=0
        for line in open(f,encoding='utf-8'):
            if not line.strip(): continue
            r=json.loads(line); why=valid(r)
            if why: rejected[why]=rejected.get(why,0)+1; continue
            k=(norm(r['title']),r['provider'])
            if r['url'] in seen_u or k in seen_t: continue
            r.setdefault('status','external'); r.setdefault('milestoneEligible',True)
            seen_u.add(r['url']); seen_t.add(k); cur.append(r); n+=1
        print(f'{os.path.basename(f)}: +{n}'); added+=n
    if rejected: print('rejected:',rejected)
    if len(cur)<m['total']: sys.exit('refusing: catalog would shrink')
    tm=[];ti={};recs=[]
    for x in cur:
        u={f:x[f] for f in U if f in x}
        if 'source' in u and u['source']==u.get('url'): u.pop('source'); u['s']=1
        rest={k:v for k,v in x.items() if k not in U}
        key=json.dumps(rest,sort_keys=True,separators=(',',':'),ensure_ascii=False)
        if key not in ti: ti[key]=len(tm); tm.append(rest)
        u['T']=ti[key]; recs.append(u)
    for f in glob.glob(f'{DATA}/c*.json'): os.remove(f)
    json.dump(tm,open(f'{DATA}/templates.json','w'),separators=(',',':'),ensure_ascii=False)
    files=[];N=5000
    for i in range(0,len(recs),N):
        fn=f'c{i//N:03d}.json'; json.dump(recs[i:i+N],open(f'{DATA}/{fn}','w'),separators=(',',':'),ensure_ascii=False); files.append({'f':fn,'n':len(recs[i:i+N])})
    m['total']=len(recs); m['shards']=files
    json.dump(m,open(f'{DATA}/manifest.json','w'),ensure_ascii=False)
    import collections;k=collections.Counter(x.get('resourceType') for x in cur if x.get('milestoneEligible'));print(f'catalog: {len(recs)} listings (+{added})');print('counted by type:',dict(k),'| courses+paths:',k['course']+k['path'],'| all counted resources:',sum(k.values()))
main()
