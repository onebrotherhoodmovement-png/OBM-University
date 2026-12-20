#!/usr/bin/env python3
"""NPTEL (IITs & IISc): courses and every lesson/lecture -> harvested/nptel.ndjson.
Course list is embedded in https://nptel.ac.in/courses; each course page lists its lessons (robots.txt allows crawling;
only /courses? filter URLs are disallowed). Learning is free; the proctored certificate exam is optional and paid.
Polite: 3 workers, short delay, retries. Env NPTEL_LOCAL=dir parses saved pages for testing."""
import json,os,re,html,time,datetime,sys,urllib.request,concurrent.futures as cf
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','harvested'); os.makedirs(OUT,exist_ok=True)
today=datetime.date.today().isoformat(); UA='Mozilla/5.0 (OBM-University free-learning catalog; contact via onebrotherhoodmovement)'
LOCAL=os.environ.get('NPTEL_LOCAL')
def get(path):
    if LOCAL: return open(os.path.join(LOCAL,path),encoding='utf-8',errors='ignore').read()
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request('https://nptel.ac.in'+path,headers={'User-Agent':UA}),timeout=60) as r: return r.read().decode('utf-8','ignore')
        except urllib.error.HTTPError as e:
            if e.code==404: return None
            time.sleep(3*(i+1))
        except Exception: time.sleep(3*(i+1))
    return None
def course_list(page):
    s=max(re.findall(r'<script[^>]*>(.*?)</script>',page,flags=re.S),key=len)
    return [(a,html.unescape(b),html.unescape(c)) for a,b,c in re.findall(r'\["([^"]+)","((?:[^"\\]|\\.)*)","((?:[^"\\]|\\.)*)"',s)]
def txt(s): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s))).strip()
def parse(page,cid):
    h1=re.search(r'<h1[^>]*>(.*?)</h1>',page,re.S); d=re.search(r'<meta name="description" content="([^"]*)"',page)
    lessons=[(l,txt(t)) for l,t in re.findall(r'<a class="lec" href="/courses/'+re.escape(cid)+r'/lesson/(\d+)">.*?<span>(.*?)</span><span class="d">',page,re.S)]
    wk=re.search(r'<b>(\d+)</b> weeks',page)
    return (txt(h1.group(1)) if h1 else None, html.unescape(d.group(1)) if d else '', lessons, wk.group(1) if wk else None)
def school(t):
    t=t.lower()
    if re.search(r'comput|python|java|data|machine learning|artificial|program|algorithm|software|network|cyber|internet|database|cloud|robot',t): return 'technology'
    if re.search(r'physics|chemi|mathemat|calculus|algebra|statist|biolog|astro|geolog|earth|quantum',t): return 'science'
    if re.search(r'manage|econom|market|financ|accounting|entrepreneur|business|operations',t): return 'business'
    if re.search(r'english|language|linguist|sanskrit|hindi',t): return 'languages'
    if re.search(r'literature|philosoph|histor|sociolog|psycholog|ethic|humanit|religion|politic',t): return 'humanity'
    if re.search(r'educat|teaching|pedagog',t): return 'education'
    return 'engineering'
common=dict(provider='NPTEL',learningCost='free',credentialCost='free-plus-paid',verification='policy-reviewed',reviewedOn=today,sourceType='official-site',
  credential='Free learning; optional paid proctored exam for a certificate',
  requirements='Free to watch and study at nptel.ac.in. The optional proctored certification exam is paid.',
  reviewNote='NPTEL is run by the IITs and IISc with government support; its lectures are free. Listed from the public course pages at nptel.ac.in.')
def one(row):
    cid,title,inst=row; time.sleep(0.3)
    page=get(f'/courses/{cid}')
    if not page: return None
    t,desc,lessons,wk=parse(page,cid)
    return cid,(t or title),inst,desc,lessons,wk
if __name__=='__main__':
    if LOCAL: rows=[(sys.argv[1],'x','Prof. Test')] if len(sys.argv)>1 else []
    else:
        rows=list({r[0]:r for r in course_list(get('/courses'))}.values()); print('courses listed',len(rows)); sys.stdout.flush()
    nc=nl=skipped=0
    with open(f'{OUT}/nptel.ndjson','w',encoding='utf-8') as out, cf.ThreadPoolExecutor(3) as ex:
        for res in ex.map(one,rows):
            if not res or not res[4]: skipped+=1; continue
            cid,title,inst,desc,lessons,wk=res; sc=school(title); url=f'https://nptel.ac.in/courses/{cid}'
            out.write(json.dumps({**common,'id':'nptel-'+cid.lower(),'title':title,'school':sc,'url':url,'catalogCode':cid,
              'desc':((desc or title)[:240]+' Taught by '+inst+'.') if inst else (desc or title)[:300],'time':(f'{wk} weeks, ' if wk else '')+f'{len(lessons)} lessons','resourceType':'course'},ensure_ascii=False)+'\n'); nc+=1
            for lid,lt in lessons:
                out.write(json.dumps({**common,'id':f'nptel-{cid.lower()}-{lid}','title':f'{lt} ({title})','school':sc,'url':f'{url}/lesson/{lid}','catalogCode':f'{cid}/{lid}',
                  'desc':f'Free video lesson in the NPTEL course {title}, taught by {inst}.','time':'Self-paced','resourceType':'lesson'},ensure_ascii=False)+'\n'); nl+=1
    print('nptel courses',nc,'lessons',nl,'skipped (no page or no lessons)',skipped)
