#!/usr/bin/env python3
"""Browser checks for V1.2 (Playwright + Chrome). Run:  python3 -I site/infinity/v1.2/tests/ui_check.py
Serves ./site on a local port, exercises desktop and mobile flows against the real catalog, prints PASS/FAIL lines, writes screenshots to /tmp/kf-shots."""
import asyncio, os, subprocess, sys, time, json
from playwright.async_api import async_playwright
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..')
PORT=8791; BASE=f'http://localhost:{PORT}'
os.makedirs('/tmp/kf-shots',exist_ok=True)
results=[]
def check(name,ok,detail=''):
    results.append(ok); print(('PASS ' if ok else 'FAIL ')+name+(' — '+str(detail) if detail and not ok else ''))
async def run_flow(b,label,vp,mobile=False):
    ctx=await b.new_context(viewport=vp,is_mobile=mobile,has_touch=mobile,device_scale_factor=2 if mobile else 1,accept_downloads=True)
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'accounts.google' not in m.text else None)
    await pg.goto(BASE+'/infinity/v1.2/index.html')
    check(f'{label}: page is noindex',await pg.eval_on_selector('meta[name=robots]','e=>e.content.includes("noindex")'))
    check(f'{label}: planned modules marked planned',await pg.eval_on_selector_all('.kf-planned','e=>e.length===2 && e.every(x=>/PLANNED/.test(x.textContent))'))
    await pg.click('[data-example^="How can we create clean"]')
    check(f'{label}: example selects Explore mode',await pg.is_checked('input[value=discover]'))
    await pg.click('#go'); await pg.wait_for_selector('#results:not([hidden])',timeout=120000)
    check(f'{label}: search completes',(await pg.inner_text('#status')).startswith('Done'),await pg.inner_text('#status'))
    check(f'{label}: whole catalog counted','188,631' in await pg.inner_text('#result-count'))
    check(f'{label}: Discovery tab opens first for Explore mode',await pg.get_attribute('#t-discover','aria-selected')=='true')
    txt=await pg.inner_text('#p-discover')
    for w in ['No idea on this page has been independently validated','Educational suggestion','Speculative hypothesis','Established reference','Safety','Evidence still needed','Practical experiments']:
        check(f'{label}: discovery shows "{w}"',w in txt)
    await pg.screenshot(path=f'/tmp/kf-shots/{label}-discovery.png')
    await pg.click('#t-roadmap'); n=await pg.eval_on_selector_all('#p-roadmap .kf-item','e=>e.length')
    check(f'{label}: roadmap has items',n>=6,n)
    check(f'{label}: items have source, prerequisite, reason',await pg.eval_on_selector_all('#p-roadmap .kf-item','e=>e.every(x=>/Prerequisite:/.test(x.textContent)&&/Recommended because/.test(x.textContent)&&/Source:/.test(x.textContent))'))
    check(f'{label}: external links are safe',await pg.eval_on_selector_all('#p-roadmap .kf-item h4 a','e=>e.every(a=>a.href.startsWith("https://")&&a.rel.includes("noopener"))'))
    await pg.screenshot(path=f'/tmp/kf-shots/{label}-roadmap.png')
    await pg.click('#t-map'); before=await pg.eval_on_selector_all('#kf-svg .kfm-concept','e=>e.length')
    node=pg.locator('#kf-svg [data-id=hydrology]'); await node.focus(); await pg.keyboard.press('Enter')
    after=await pg.eval_on_selector_all('#kf-svg .kfm-concept','e=>e.length')
    check(f'{label}: map branch expands from keyboard',after>before,(before,after))
    check(f'{label}: focus stays on the node after expanding',await pg.evaluate('document.activeElement && document.activeElement.dataset && document.activeElement.dataset.id==="hydrology"'))
    await pg.screenshot(path=f'/tmp/kf-shots/{label}-map.png')
    await pg.click('#t-audio')
    await pg.fill('#kf-tx',('Slow sand filtration removes particles from water. Chlorine disinfection kills germs in water. Sand filtration and chlorine disinfection work together. ')*4)
    await pg.click('#kf-analyze'); await pg.wait_for_selector('#kf-tx-out .kf-chip',timeout=5000)
    check(f'{label}: transcript concepts found locally',await pg.eval_on_selector_all('#kf-tx-out .kf-chip','e=>e.length')>0)
    await pg.screenshot(path=f'/tmp/kf-shots/{label}-audio.png')
    await pg.keyboard.press('Escape')
    # tabs by keyboard
    await pg.focus('#t-audio'); await pg.keyboard.press('ArrowRight')
    check(f'{label}: tab arrow-key wraps to Roadmap',await pg.get_attribute('#t-roadmap','aria-selected')=='true')
    # save / reload / open
    await pg.click('#save'); check(f'{label}: save reports success','Saved' in await pg.inner_text('#status'))
    async with pg.expect_download() as d: await pg.click('#export')
    dl=await d.value; data=json.load(open(await dl.path()))
    check(f'{label}: export is kf-plan-v1 with notice',data.get('schema')=='kf-plan-v1' and 'Not validated' in data.get('notice',''))
    await pg.reload(); check(f'{label}: saved plan persists after reload',await pg.eval_on_selector_all('#saved .kf-saved','e=>e.length')==1)
    check(f'{label}: V1.1 storage key untouched',await pg.evaluate('localStorage.getItem("obmu-infinity-roadmaps")===null'))
    # second run uses the cache
    await pg.click('[data-example^="How can we create clean"]'); await pg.click('#go'); await pg.wait_for_selector('#results:not([hidden])',timeout=120000)
    await pg.wait_for_function('document.getElementById("status").textContent.length>0')
    check(f'{label}: repeat search served from on-device cache','cache' in (await pg.inner_text('#status')).lower(),await pg.inner_text('#status'))
    ov=await pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth')
    check(f'{label}: no horizontal overflow',ov<=1,ov)
    check(f'{label}: no console or page errors',not errs,errs[:3])
    await ctx.close()
async def main():
    srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT),'--directory',ROOT],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
            await run_flow(b,'desktop',{'width':1280,'height':900})
            await run_flow(b,'mobile',{'width':390,'height':844},mobile=True)
            # V1.1 page still works and is not noindex
            pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto(BASE+'/infinity/index.html'); await pg.fill('#goal','Build a solar-powered home'); await pg.click('#generate')
            await pg.wait_for_selector('#results:not([hidden])',timeout=120000)
            check('V1.1 page still generates a roadmap',await pg.eval_on_selector_all('#matches > *','e=>e.length')>0 and not errs,errs)
            check('V1.1 page remains indexable',await pg.eval_on_selector('meta[name=robots]','e=>e.content.startsWith("index")'))
            await b.close()
    finally: srv.terminate()
    print(f'\n{sum(results)}/{len(results)} browser checks passed'); sys.exit(0 if all(results) else 1)
asyncio.run(main())
