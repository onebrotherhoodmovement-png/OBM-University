#!/usr/bin/env python3
"""freeCodeCamp: modules (blocks) and lessons from the official open-source curriculum -> harvested/freecodecamp.ndjson.
Free nonprofit curriculum; content is CC-BY-SA-4.0 (freeCodeCamp.org). Link format /learn/<superblock>/<block>/<dashedName>
comes from freeCodeCamp's own curriculum/src/challenge-auditor. Lessons titled only 'Step N' / 'Task N' are skipped (not meaningful alone)."""
import json,glob,os,re,subprocess,tempfile,datetime
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..','..','harvested'); os.makedirs(OUT,exist_ok=True)
SRC=os.environ.get('FCC_SRC')
if not SRC:
    SRC=os.path.join(tempfile.mkdtemp(),'fcc')
    run=lambda *a,**k: subprocess.run(a,check=True,**k)
    run('git','clone','--depth','1','--filter=blob:none','--sparse','https://github.com/freeCodeCamp/freeCodeCamp.git',SRC)
    run('git','-C',SRC,'sparse-checkout','set','curriculum/structure','curriculum/challenges/english','client/i18n/locales/english')
S=f'{SRC}/curriculum/structure/'; today=datetime.date.today().isoformat()
cur=json.load(open(S+'curriculum.json')); intro=json.load(open(f'{SRC}/client/i18n/locales/english/intro.json'))
b2s={}
for sid in cur['superblocks']:
    p=f'{S}superblocks/{sid}.json'
    if not os.path.exists(p): continue
    j=json.load(open(p)); bl=[]
    for ch in j.get('chapters',[]):
        for m in ch.get('modules',[]): bl+=m.get('blocks',[])
    bl+=j.get('blocks',[])
    for b in bl: b2s.setdefault(b,sid)
def school(sid):
    if re.search(r'spanish|chinese|english',sid): return 'languages'
    if re.search(r'algebra|euler|math',sid): return 'science'
    return 'technology'
def fm(path):
    t=open(path,encoding='utf-8').read().split('---')[1]
    return dict(re.findall(r'^(\w+):\s*(.*)$',t,re.M))
common=dict(provider='freeCodeCamp',learningCost='free',credentialCost='none',verification='policy-reviewed',reviewedOn=today,sourceType='official-repo',
  requirements='Free in the browser with no account required to study. Curriculum is open source (CC BY-SA 4.0, freeCodeCamp.org).',
  reviewNote='freeCodeCamp is a nonprofit with a free curriculum. Listed from the official freeCodeCamp GitHub curriculum structure; links follow its own /learn/<superblock>/<block>/<lesson> format.',
  credential='Free learning')
mods=lessons=0
with open(f'{OUT}/freecodecamp.ndjson','w',encoding='utf-8') as out:
    for f in sorted(glob.glob(S+'blocks/*.json')):
        b=os.path.basename(f)[:-5]; j=json.load(open(f)); sid=b2s.get(b)
        if not sid or j.get('isUpcomingChange') or not j.get('challengeOrder'): continue
        info=intro.get(sid,{}).get('blocks',{}).get(b)
        if not info: continue
        btitle=info['title']; sbtitle=intro[sid]['title']
        entries=[]
        for c in j['challengeOrder']:
            p=f'{SRC}/curriculum/challenges/english/blocks/{b}/{c["id"]}.md'
            if os.path.exists(p): entries.append((c,fm(p).get('dashedName')))
        entries=[(c,d) for c,d in entries if d]
        if not entries: continue
        base=f'https://www.freecodecamp.org/learn/{sid}/{b}/'
        out.write(json.dumps({**common,'id':'fcc-'+b,'title':btitle,'school':school(sid),'url':base+entries[0][1],'catalogCode':b,
          'desc':' '.join(info.get('intro',[]))[:300] or f'{btitle}, part of {sbtitle}.','time':f'{len(entries)} steps',
          'resourceType':'module'},ensure_ascii=False)+'\n'); mods+=1
        for c,d in entries:
            if re.match(r'^(Step|Task)\s*\d+$',c['title'].strip()): continue
            out.write(json.dumps({**common,'id':'fcc-'+c['id'],'title':f'{c["title"]} ({btitle})','school':school(sid),'url':base+d,'catalogCode':c['id'],
              'desc':f'Free lesson in {btitle}, part of the freeCodeCamp {sbtitle}.','time':'Self-paced','resourceType':'lesson'},ensure_ascii=False)+'\n'); lessons+=1
print('freecodecamp modules',mods,'lessons',lessons)
