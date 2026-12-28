#!/usr/bin/env python3
"""ENAP Escola Virtual de Governo (EV.G, Brazil's National School of Public Administration): open free courses -> harvested/enap.ndjson.
Official endpoints of api-evg.enap.gov.br (no robots.txt; ENAP publishes its EV.G course data as open data, CC BY, on dados.gov.br):
  /v1/cursos/exportar/csv  catalog export: offer type, target audience, description, certifier, hours
  /v1/cursos               active courses, whether enrolment is open, language, theme
  /v1/busca                the site's own course list; it leaves out the program tracks ("Eixo 1 - ... | Programa ...") that bundle several courses
A course is kept only if it is in all three, active, open for enrolment, offered as "Curso Aberto", and its target audience text says that
citizens, students, other interested people or anyone may join. Courses aimed only at public servants are skipped even when marked open.
Polite: one request at a time, short delay, retries. If any source is unreachable, incomplete or changed, exits 1 and leaves the old file as it was."""
import csv,io,json,os,re,html,time,datetime,sys,unicodedata,collections,urllib.request
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','harvested'); os.makedirs(OUT,exist_ok=True)
today=datetime.date.today().isoformat(); UA='Mozilla/5.0 (OBM-University free-learning catalog; contact via onebrotherhoodmovement)'
API='https://api-evg.enap.gov.br/v1'; MIN=300   # fewer kept courses than this means the source changed: do not trust it
def get(path):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API+path,headers={'User-Agent':UA}),timeout=60) as r: return r.read().decode('utf-8-sig')
        except Exception as e: err=e; time.sleep(3*(i+1))
    sys.exit(f'enap: {path} unreachable ({err}); nothing written')
def pages(path):
    """Every row of a paginated list; exits unless the number of distinct courses equals the total the API reports."""
    rows={}; p=1
    while True:
        d=json.loads(get(f'{path}limit=100&page={p}')); total=d['meta']['total']
        for r in d['data']: rows[int(r.get('id_curso') or r['resource_id'])]=r
        if not d['data'] or p*100>=total: break
        p+=1; time.sleep(0.3)
    if len(rows)!=total: sys.exit(f'enap: {path} returned {len(rows)} of {total} courses; nothing written')
    return rows
def txt(s): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s or '')).replace('\u200b','')).strip()
def plain(s): return unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
OPEN=re.compile(r'qualquer (pessoa|cidada|interessad)|cidadaos|cidadas|publico (em )?geral|sociedade em geral|(?<!a )sociedade civil|estudantes|cursos? (e |esta )?abert|gratuito, abert'
  r'|(demais|outr[oa]s)( \w+){0,6} interess|\b(e|para),? interessad|pessoas interessad|^interessad'
  r'|curso abierto|cualquier|ciudadanos|otras personas interesadas|open to|course is open|anyone|citizens|individuals interested')
def is_open(audience):
    a=plain(audience); return bool(OPEN.search(a)) and not re.search(r'exclusiv[oa]s? (para|a|de|do|da)\b',a)
# ENAP theme -> (English name, OBM school)
THEMES={
 'Transformação e Governo Digital':('digital government','technology'),'Governo e Transformação Digital':('digital government','technology'),
 'Análise e Ciência de Dados':('data analysis and data science','technology'),'Inteligência Artificial':('artificial intelligence','technology'),
 'Logística e Compras Públicas':('public procurement and logistics','business'),'Orçamento e Finanças':('budget and finance','business'),
 'Política Fiscal e Tributária':('tax and fiscal policy','business'),'Estratégia e Planejamento':('strategy and planning','business'),
 'Gestão de Pessoas':('people management','business'),'Gestão da Qualidade de Serviços Públicos':('public service quality','business'),
 'Excelência na Entrega de Serviços':('service delivery','business'),'Inovação':('innovation','business'),
 'Gestão da Informação e do Conhecimento':('information and knowledge management','business'),'Transferências Voluntárias':('federal transfers and grants','business'),
 'Políticas de Sustentabilidade e Clima':('sustainability and climate policy','environment'),'Políticas de Infraestrutura':('infrastructure policy','engineering'),
 'Infraestrutura':('infrastructure','engineering'),'Políticas de Transportes e Mobilidade Urbana':('transport and urban mobility','engineering'),
 'Educação e Docência':('education and teaching','education'),'Políticas de Educação':('education policy','education'),
 'Políticas de Saúde':('health policy','health'),'Desenvolvimento Pessoal':('personal development','leadership'),'Liderança':('leadership','leadership'),
 'Comunicação Institucional':('institutional communication','languages'),'Comunicação':('communication','languages'),
 'Diversidade, Inclusão e Equidade':('diversity, inclusion and equity','humanity'),'Direitos Humanos':('human rights','humanity'),
 'Direitos Humanos e Cidadania':('human rights and citizenship','humanity'),'Ética e Integridade':('ethics and integrity','society'),
 'Políticas de Segurança e Defesa':('public safety and civil defense','society'),'Gestão de Políticas Públicas':('public policy management','society'),
 'Políticas Públicas':('public policy','society'),'Gestão Pública':('public management','society'),'Gestão Federativa':('federal, state and municipal government','society'),
 'Transparência e Controle':('transparency and oversight','society'),'Transparência, Controle e Participação':('transparency and participation','society'),
 'Direito e Legislação':('law and legislation','society'),'Aposentadoria e Previdência':('retirement and social security','society'),
 'Políticas de Regulação':('regulatory policy','society'),'Participação e Cidadania':('participation and citizenship','society'),'Governança':('governance','society'),
 'Políticas de Assistência Social':('social assistance policy','society'),'Políticas Sociais':('social policy','society'),'Políticas de Desenvolvimento':('development policy','society')}
def school(title,theme):
    t=plain(title)   # clear title words win over the theme, because ENAP files many subjects under broad policy themes
    if re.search(r'\blibras\b|lingua portuguesa|gramatica|redacao|\bingles\b|\bespanhol\b',t): return 'languages'
    if re.search(r'\bpython\b|power bi|\bexcel\b|inteligencia artificial|\bia\b|ciberseguranca|seguranca da informacao|programacao|machine learning|computacao|banco de dados|ciencia de dados|artificial intelligence|\bcloud\b',t): return 'technology'
    if re.search(r'primeiros socorros|\bsaude\b|\bsus\b|manipulacao em servicos de alimentacao|nutricao|vacina',t): return 'health'
    if re.search(r'mudancas? (do|de) clima|mudancas? climatica|sustentabilidade|meio ambiente|biodiversidade|residuos solidos|recursos hidricos|unidades? de conservacao|meliponicultura|agroecologia',t): return 'environment'
    if re.search(r'\bmuseu|museolog|museal|patrimonio cultural|fotografia',t): return 'arts'
    if re.search(r'\betica\b|assedio|violencia|\bethics\b',t): return 'humanity'
    if theme=='Desenvolvimento Pessoal' and re.search(r'financeira|financas|investi',t): return 'business'
    return THEMES.get(theme,('public administration','society'))[1]
LANG={'Português':'Portuguese','Inglês':'English','Espanhol':'Spanish'}
def describe(lang,theme,text,title):
    lead=f"Free online course in {lang} from Brazil's Escola Virtual de Governo (theme: {THEMES.get(theme,('public administration',))[0]})."
    s=[x for x in re.split(r'(?<=[.!?])\s+',text) if x]
    if len(s)>1 and s[0].endswith('!'): s=s[1:]   # drop the marketing opener, keep the factual sentences
    body=' '.join(s)
    if plain(body)==plain(title): return lead
    if len(body)>260: body=body[:260].rsplit(' ',1)[0].rstrip(' ,;:.')+'...'
    return f'{lead} {body}'.strip()
common=dict(provider='ENAP Escola Virtual de Governo (Brazil)',learningCost='free',credentialCost='free',verification='policy-reviewed',reviewedOn=today,sourceType='official-api',resourceType='course',
  reviewNote="Listed automatically from the official EV.G catalog export of ENAP, Brazil's National School of Public Administration. EV.G states that all its online courses and certificates are free. "
             'A sample of course pages was checked by hand; this page was not checked individually.')
def main():
    rows=list(csv.DictReader(io.StringIO(get('/cursos/exportar/csv')),delimiter='|'))
    need={'ID do Curso','Nome do Curso','Certificador','Carga Horária (h)','Tipo de Oferta','Apresentação','Público-Alvo'}
    if not rows or not need<=set(rows[0]): sys.exit('enap: catalog export has changed or is empty; nothing written')
    api=pages('/cursos?'); listed=pages('/busca?resource_type=curso&'); print('courses in export',len(rows),'| active in API',len(api),'| in site course list',len(listed))
    skip=collections.Counter(); out=[]; unknown=set()
    for x in rows:
        cid=int(x['ID do Curso']); a=api.get(cid); title=txt(x['Nome do Curso'])
        if not a or a.get('tp_situacao_curso')!='A' or a.get('inscricoes_abertas') is not True: skip['not active or enrolment closed']+=1; continue
        if cid not in listed: skip['program track bundling several courses, not in the site course list']+=1; continue
        if x['Tipo de Oferta']!='Curso Aberto': skip['restricted offer (Curso Exclusivo)']+=1; continue
        if not is_open(txt(x['Público-Alvo'])): skip['target audience does not say the general public may join']+=1; continue
        lang=LANG.get(a.get('tx_idioma'))
        if not lang:   # language missing at the source: accept only when title and text are plainly Portuguese
            if not re.search(r'ção|ções|ão\b',title+x['Apresentação']): skip['language unknown']+=1; continue
            lang='Portuguese'
        theme=a.get('tx_nome_tematica_curso') or ''
        if theme not in THEMES: unknown.add(theme)
        cert=txt(x['Certificador']).split(' - ')[0]; h=x['Carga Horária (h)'].strip()
        out.append({**common,'id':f'enap-{cid}','title':title,'school':school(title,theme),'url':f'https://www.escolavirtual.gov.br/curso/{cid}','catalogCode':str(cid),
          'desc':describe(lang,theme,txt(x['Apresentação']),title),'time':f'{h} hour'+('' if h=='1' else 's') if h.isdigit() and h!='0' else 'Self-paced','language':lang,
          'credential':f'Free digital certificate ({cert.upper() if cert=="Enap" else cert}) after passing the course assessment',
          'requirements':f'Course is in {lang}. Needs a free EV.G account. People in Brazil register with a CPF (Brazilian tax ID); EV.G says foreigners can register without a CPF by choosing a nationality other than Brazil. Some courses may set their own conditions, so check the course page.'})
    if len(out)<MIN: sys.exit(f'enap: only {len(out)} courses passed the filters (expected at least {MIN}); nothing written')
    tmp=f'{OUT}/enap.ndjson.tmp'
    with open(tmp,'w',encoding='utf-8') as f:
        for r in out: f.write(json.dumps(r,ensure_ascii=False)+'\n')
    os.replace(tmp,f'{OUT}/enap.ndjson')
    print('enap courses',len(out),'skipped',sum(skip.values()),dict(skip))
    if unknown: print('themes without a mapping (filed under society):',sorted(unknown))
if __name__=='__main__': main()
