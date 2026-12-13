"""浏览器与 PDF 验收 / Browser checks and PDF generation. Requires Playwright and Chrome."""
import os, sys, re, subprocess, tempfile, socket
from contextlib import contextmanager
from pathlib import Path
from playwright.sync_api import sync_playwright

@contextmanager
def server(name):
    with tempfile.TemporaryDirectory() as tmp:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        env=dict(os.environ,PORT=str(port),GE_DB=str(Path(tmp)/'test.sqlite'))
        proc=subprocess.Popen(['node',name],stdout=subprocess.PIPE,env=env)
        try:
            assert str(port) in proc.stdout.readline().decode()
            yield 'http://127.0.0.1:'+str(port)
        finally:
            if proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=10)

def validate(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),page.url
    assert page.evaluate("getComputedStyle(document.documentElement).backgroundColor")== 'rgb(255, 255, 255)'
    assert page.evaluate("getComputedStyle(document.querySelector('h1')).color") in ('rgb(10, 10, 10)','rgb(17, 17, 17)','rgb(0, 0, 0)')

def run(browser,base,full):
    errors=[]
    for width in (390,1440):
        page=browser.new_page(viewport={'width':width,'height':844})
        page.set_default_timeout(7000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        for path in (['/','/audit','/workspace'] if full else ['/']):
            page.goto(base+path)
            page.wait_for_selector('#lang')
            validate(page)
            page.click('#lang')
            assert page.locator('html').get_attribute('lang')=='en-GB'
            validate(page)
            if path=='/':
                for action in ['auto','buy','grant','buy','conflict','buy','zero','buy']:
                    old=page.locator('output').element_handle()
                    page.locator('[data-act="'+action+'"]').click()
                    old.wait_for_element_state('hidden')
                assert page.locator('.stats h2').all_text_contents()==['1,400','0','998,600','300']
                page.click('[data-act=cluster]')
                page.locator('#result').filter(has_text='DENY_SCOPE').wait_for()
                validate(page)
                page.click('[data-act=scale-1000]')
                page.locator('#scaleResult').filter(has_text='99,300').wait_for(timeout=30000)
                assert 'Failed checks · 0' in page.locator('#scaleResult').inner_text()
                validate(page)
                with page.expect_download() as item:
                    page.click('[data-act=export]')
                subprocess.run(['node','tests/verify-export.mjs',item.value.path()],check=True)
                page.click('#lang')
                assert page.locator('main > .stats h2').last.text_content()=='300'
                page.screenshot(path=str(out/('desk-'+str(width)+'.png')),full_page=True)
                if full:
                    page.click('#lang')
                    link=page.locator('.sample-link a')
                    assert 'example=1' in link.get_attribute('href') and 'lang=en' in link.get_attribute('href')
                    calls=[]
                    def record_api(request):
                        if '/api/' in request.url: calls.append(request.url)
                    page.on('request',record_api)
                    link.click()
                    page.locator('#inspection').filter(has_text='Ask the handler').wait_for()
                    validate(page)
                    with page.expect_download() as first:
                        page.get_by_text('Export sample snapshot',exact=True).click()
                    with page.expect_download() as second:
                        page.get_by_text('Export bilingual report',exact=True).click()
                    page.click('#lang')
                    page.locator('#inspection').filter(has_text='请指定人确认接手').wait_for()
                    validate(page)
                    with page.expect_download() as third:
                        page.get_by_text('导出双语报告',exact=True).click()
                    assert third.value.path().read_bytes()==second.value.path().read_bytes()
                    import json
                    report=json.loads(second.value.path().read_text())
                    assert report['items'][0]['acceptance']=='unknown'
                    replay=subprocess.run(['node','tools/inspect-handover.mjs','--file',str(first.value.path()),
                        '--at',report['at'],'--source','workspace-v16'],capture_output=True,check=True)
                    assert json.loads(replay.stdout)==report
                    assert not calls,calls
                    page.remove_listener('request',record_api)
                    page.screenshot(path=str(out/f'sample-{width}.png'),full_page=True)
            if path=='/audit':
                for action in ['revoke','accept','case:normal']:
                    page.locator('[data-act="'+action+'"]').click()
                page.locator('#audit').filter(has_text='Original bill confirmed').wait_for()
                page.click('#lang')
                page.locator('#audit').filter(has_text='旧单已核清').wait_for()
                validate(page)
            if path=='/workspace':
                page.fill('#create [name=agent]','demo')
                page.click('#lang')
                assert page.input_value('#create [name=agent]')=='demo'
                page.click('#authorize')
                page.wait_for_selector('#setup')
                page.click('#test button')
                page.locator('#orders').filter(has_text='SN34').wait_for(timeout=12000)
                page.locator('#agents button').last.click()
                page.locator('#orders').filter(has_text='企业').wait_for(timeout=12000)
                page.locator('#orders').filter(has_text='已结算').wait_for(timeout=12000)
                page.click('#closeSetup')
                page.fill('#create [name=agent]','team')
                page.fill('#create [name=count]','15')
                page.click('#authorize')
                page.wait_for_selector('#batchKeys')
                assert len(page.locator('#batchKeys').inner_text().splitlines())==15
                page.click('#lang')
                assert len(page.locator('#batchKeys').inner_text().splitlines())==15
                with page.expect_download() as item:
                    page.click('#export')
                import json
                export=json.loads(item.value.path().read_text())
                assert len(export['agents'])==16
                assert 'issued' not in export and all('secret' not in a for a in export['agents'])
                page.click('#closeSetup')
                page.click('#agents nav button')
                page.locator('#agents').filter(has_text='team-15').wait_for()
                validate(page)
        articles=[]
        for i in range(1,7):
            page.goto(base+'/deck#'+str(i))
            page.locator('footer').filter(has_text=f'0{i} / 06').wait_for()
            validate(page)
            for lang in ['zh-CN','en-GB']:
                assert page.locator('article span[lang="'+lang+'"]').count()==5
            articles.append(page.locator('article').evaluate('(a)=>a.outerHTML'))
            if full: page.screenshot(path=str(out/f'deck-{width}-{i}.png'),full_page=True)
        if full and width==1440:
            page.evaluate("document.title='Gamma Exit V17.0 · 交接检查 / Handover inspection'")
            page.locator('#root').evaluate('(el,html)=>el.innerHTML=html',''.join(articles))
            page.emulate_media(media='print')
            assert page.evaluate('[...document.querySelectorAll("article")].every(a=>a.scrollHeight<=a.clientHeight+1)')
            pdf=page.pdf(print_background=True,prefer_css_page_size=True)
            assert len(re.findall(rb'/Type /Page\b',pdf))==6
            (out/'Gamma-Exit-Deck.pdf').write_bytes(pdf)
        assert not errors,errors
        page.close()
        print('PASS / 通过',width, 'full / 完整版' if full else 'offline / 免安装',flush=True)

out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    for name in ('server.js','mvp.mjs'):
        with server(name) as base:
            run(browser,base,name=='server.js')
    browser.close()
