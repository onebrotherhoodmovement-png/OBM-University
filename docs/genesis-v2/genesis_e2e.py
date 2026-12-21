import asyncio, os, subprocess, sys, time, json
from playwright.async_api import async_playwright
ROOT='/home/claude/obm-university/site'; PORT=8793; BASE=f'http://localhost:{PORT}'
res=[]
def check(n,ok,d=''):
    res.append(ok); print(('PASS ' if ok else 'FAIL ')+n+(' — '+str(d) if d and not ok else ''),flush=True)
async def main():
    srv=subprocess.Popen([sys.executable,'-I','-m','http.server',str(PORT),'--directory',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
            ctx=await b.new_context(viewport={'width':1280,'height':900}); pg=await ctx.new_page()
            errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'accounts.google' not in m.text else None)
            reqs=[]; pg.on('request',lambda r:reqs.append(r.url if r.method=='GET' else r.method+' '+r.url))
            # 1. standalone GENESIS loads, no plan
            await pg.goto(BASE+'/genesis/'); await pg.wait_for_selector('#researchForm')
            check('GENESIS page loads, title V3.0',('V3.0' in await pg.title()),await pg.title())
            check('standalone shows no-plan message','No learning plan imported' in await pg.inner_text('#planStatus'))
            # 2. KnowledgeFusion plan -> send
            await pg.goto(BASE+'/infinity/v1.2/'); await pg.wait_for_selector('#goal')
            await pg.fill('#goal','Build a solar-powered home'); await pg.click('#go')
            await pg.wait_for_selector('#results:not([hidden])',timeout=240000)
            check('plan generated',len(await pg.inner_text('#result-count'))>5)
            check('Send to GENESIS button visible',await pg.is_visible('#send-genesis'))
            ft=(await pg.inner_text('#future')).lower()
            check('both modules labeled AVAILABLE with honest wording (unverified / optional Extreme)',
                  'unverified' in ft and 'optional' in ft and (await pg.locator('.kf-available').count())==2,ft[:200])
            await pg.click('#send-genesis'); await pg.wait_for_url('**/genesis/**',timeout=15000)
            await pg.wait_for_selector('#researchForm')
            st=await pg.inner_text('#planSummary')
            check('plan arrived: goal, disciplines and references shown','solar' in st.lower() and 'disciplines' in st and 'learning references' in st,st[:160])
            cv=(await pg.input_value('#challenge')).strip()
            check('goal prefilled into challenge, but NOT auto-submitted','solar' in cv.lower() and await pg.is_hidden('#result') and (await pg.inner_text('#archiveCount')).strip()=='0',cv)
            check('transfer key consumed (one-time)',await pg.evaluate("sessionStorage.getItem('obm-kf-genesis-bridge-v1')===null"))
            check('Classic single-pass AI option disabled in combined build; Local and Extreme available',await pg.evaluate("document.querySelector('#provider option[value=ai]').disabled && !document.querySelector('#provider option[value=local]').disabled && !document.querySelector('#provider option[value=extreme]').disabled"))
            check('default engine is Local (free)',await pg.input_value('#provider')=='local')
            posts=[r for r in reqs if r.startswith('POST ')]
            # 3. run research
            await pg.fill('#challenge','Clean drinking water for communities without reliable electricity')
            await pg.click('details.mf-inputs summary'); await pg.fill('#mf-assumption','Pumping needs grid power')
            await pg.click('#initiate'); await pg.wait_for_selector('#result:not([hidden])',timeout=30000)
            txt=(await pg.inner_text('#result')).lower()
            check('result shows speculative status','speculative' in txt)
            check('result mentions assumptions/evidence gaps','assum' in txt and 'evidence' in txt)
            check('new record is stamped "Speculative concept" (not validated)',await pg.evaluate("document.querySelector('#result').textContent.includes('Speculative concept')") )
            check('archive count is 1',(await pg.inner_text('#archiveCount')).strip()=='1')
            # 3b. Extreme safeguards: no paid request without consent and owner code
            n0=len([r for r in reqs if r.startswith('POST ')])
            check('local research sent NO server request',n0==0)
            await pg.select_option('#provider','extreme'); await pg.wait_for_timeout(300)
            check('Extreme options visible; brief-sharing, web search and consent all default OFF',await pg.is_visible('#extremeOptions') and not await pg.is_checked('#extremeShare') and not await pg.is_checked('#extremeWeb') and not await pg.is_checked('#extremeConsent'))
            await pg.click('#initiate'); await pg.wait_for_timeout(700)
            check('Extreme without consent/code: blocked, NO request sent',len([r for r in reqs if r.startswith('POST ')])==0,await pg.inner_text('#runStatus'))
            await pg.check('#extremeConsent'); await pg.click('#initiate'); await pg.wait_for_timeout(700)
            check('Extreme with consent but no owner code: still NO request sent',len([r for r in reqs if r.startswith('POST ')])==0,await pg.inner_text('#runStatus'))
            await pg.select_option('#provider','local')
            # 4. refresh transfer URL -> graceful
            await pg.reload(); await pg.wait_for_selector('#researchForm')
            st=await pg.inner_text('#planStatus')
            check('refreshing transfer URL gives helpful message, no crash','No transferred plan' in st or 'No learning plan' in st,st)
            # 5. archive survives reload
            await pg.goto(BASE+'/genesis/#archive'); await pg.wait_for_selector('#archiveList')
            check('archive persists after reload',(await pg.locator('#archiveList >> text=/water|Water/').count())>0 or (await pg.inner_text('#archiveCount')).strip()=='1')
            # 6. bad imports rejected
            await pg.goto(BASE+'/genesis/'); await pg.wait_for_selector('#importPlan')
            open('/tmp/bad.json','w').write('{"schema":"nope"}')
            await pg.set_input_files('#importPlan','/tmp/bad.json'); await pg.wait_for_timeout(500)
            st=await pg.inner_text('#planStatus')
            check('wrong-schema plan rejected with message','kf-plan-v1' in st or 'Choose' in st,st)
            open('/tmp/big.json','w').write('{"schema":"kf-plan-v1","pad":"'+'x'*600000+'"}')
            await pg.set_input_files('#importPlan','/tmp/big.json'); await pg.wait_for_timeout(500)
            st=await pg.inner_text('#planStatus')
            check('oversize plan rejected (500 KB limit)','500' in st or 'exceeds' in st,st)
            open('/tmp/notjson.json','w').write('hello <script>alert(1)</script>')
            await pg.set_input_files('#importPlan','/tmp/notjson.json'); await pg.wait_for_timeout(500)
            check('non-JSON rejected','Invalid JSON' in await pg.inner_text('#planStatus'))
            # 7. malicious-looking plan: javascript: URL and html in title are neutralized
            plan={"schema":"kf-plan-v1","goal":"Test <img src=x onerror=window.__pwn=1> goal","disciplines":[{"id":"a","name":"Phys <b>x</b>","role":"primary","reason":"r"}],"constraints":[],"roadmap":[{"stage":"s","items":[{"title":"Bad <i>t</i>","url":"javascript:window.__pwn=1"},{"title":"Good","url":"https://example.org/x"},{"title":"Http","url":"http://example.org/y"}]}]}
            open('/tmp/evil.json','w').write(json.dumps(plan))
            await pg.set_input_files('#importPlan','/tmp/evil.json'); await pg.wait_for_timeout(600)
            sm=await pg.inner_html('#planSummary')
            check('no script/HTML injection executed',await pg.evaluate("window.__pwn===undefined") and '<img' not in sm and 'javascript:' not in sm)
            check('only https references kept (1 of 3)','1 learning reference' in await pg.inner_text('#planSummary') or '1 learning references' in await pg.inner_text('#planSummary'),await pg.inner_text('#planSummary'))
            # 8. no unexpected network hosts
            hosts={r.split('/')[2] for r in reqs if r.startswith('http')}|{r.split(' ',1)[1].split('/')[2] for r in reqs if r.startswith('POST ')}
            check('only same-origin requests made',hosts<={f'localhost:{PORT}'},hosts)
            # 9. mobile layout: no horizontal overflow
            m=await b.new_context(viewport={'width':375,'height':740},is_mobile=True,has_touch=True); mp=await m.new_page()
            for path in ['/genesis/','/infinity/v1.2/','/infinity/']:
                await mp.goto(BASE+path); await mp.wait_for_timeout(400)
                check(f'mobile 375px no horizontal scroll {path}',await mp.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"))
            # 10. storage blocked
            sb=await b.new_context(); sp=await sb.new_page()
            await sp.add_init_script("Object.defineProperty(window,'sessionStorage',{get(){throw new Error('blocked')}})")
            await sp.goto(BASE+'/genesis/?from=knowledgefusion#workspace'); await sp.wait_for_selector('#researchForm')
            check('blocked sessionStorage handled with a message',('Could not load' in await sp.inner_text('#planStatus')) or ('No' in await sp.inner_text('#planStatus')))
            check('no page errors across run',not errs,errs[:3])
            await b.close()
    finally: srv.terminate()
    print(f'{sum(res)}/{len(res)} checks passed')
asyncio.run(main())
