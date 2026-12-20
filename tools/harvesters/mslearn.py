#!/usr/bin/env python3
"""Microsoft Learn learning paths + courses from the public catalog API -> harvested/mslearn.ndjson.
Microsoft states Learn training is free. Records are only added if new (build_catalog.py de-dupes)."""
import json,os,urllib.request,datetime
OUT=os.path.join(os.path.dirname(__file__),'..','..','harvested'); os.makedirs(OUT,exist_ok=True)
today=datetime.date.today().isoformat()
def get(t):
    with urllib.request.urlopen(urllib.request.Request(f'https://learn.microsoft.com/api/catalog/?type={t}&locale=en-us',headers={'User-Agent':'OBM-University-harvester'}),timeout=120) as r: return json.load(r)
n=0
with open(f'{OUT}/mslearn.ndjson','w',encoding='utf-8') as f:
    for t,key,rt in (('learningPaths','learningPaths','path'),('courses','courses','course'),('modules','modules','module')):
        for e in get(t).get(key,[]):
            url=e['url'].split('?')[0]
            mins=e.get('duration_in_minutes') or 0
            f.write(json.dumps({'id':'msl-'+e['uid'].lower().replace('.','-'),'title':e['title'],'school':'technology','provider':'Microsoft Learn',
              'credential':'Free achievement badge' if rt in ('path','module') else 'Free learning','time':f'{max(1,round(mins/60,1))} hours' if mins>=60 else f'{mins} minutes',
              'desc':(e.get('summary') or e['title'])[:300],'url':url,'catalogCode':e['uid'],'learningCost':'free','credentialCost':'none',
              'verification':'policy-reviewed','resourceType':rt,'reviewedOn':today,
              'reviewNote':'Microsoft states Learn training is free. Listed from the official Microsoft Learn catalog API.','sourceType':'official-api',
              'requirements':'Free to study with a Microsoft account; certification exams are separate and paid.'},ensure_ascii=False)+'\n'); n+=1
print('mslearn',n)
