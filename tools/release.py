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

def check_gateway(browser,base,width):
    """Verify the deck setup link, customer approval and the exported ledger in a fresh session."""
    import json
    context=browser.new_context(viewport={'width':width,'height':844})
    page=context.new_page()
    page.set_default_timeout(7000)
    page.goto(base+'/deck#2')
    with page.expect_popup() as popup:
        page.locator('a.jump').click()
    home=popup.value
    home.set_default_timeout(7000)
    assert home.url.startswith(base+'/')
    home.locator('[data-go=step-2][aria-current=step]').wait_for()
    if width==390:
        home.locator('[data-go=team]').click()
    with home.expect_popup() as popup:
        home.locator('.setup a.primary').click()
    setup=popup.value
    setup.set_default_timeout(7000)
    setup.wait_for_selector('#authorize')
    assert setup.url.startswith(base+'/workspace?approval=1&view=')
    assert setup.locator('#budget').is_visible()==(width==390)
    assert setup.input_value('select[name=approval]')=='review'
    setup.fill('#create [name=agent]','Library')
    setup.select_option('#create [name=mode]','manual')
    setup.click('#authorize')
    setup.wait_for_selector('#setup')
    setup.click('#test button')
    setup.locator('#requests').filter(has_text='Library').wait_for()
    setup.click('#closeSetup')
    home.click('[data-go=gateway]')
    home.locator('.entry').filter(has_text='Library').click()
    home.click('[data-go=approve]')
    home.locator('dialog .tag.pending').wait_for()
    setup.locator('#orders').filter(has_text='Library').wait_for()
    home.click('[data-go=release]')
    home.click('[data-go=apply]')
    home.locator('dialog .tag.released').wait_for()
    setup.locator('#orders').filter(has_text='未扣费').wait_for()
    home.keyboard.press('Escape')
    reports=[]
    for tab,button in [(home,'[data-go=export]'),(setup,'#export')]:
        with tab.expect_download() as item:
            tab.click(button)
        report=json.loads(item.value.path().read_text())
        assert report['remaining']==report['budget']
        assert report['requests'][0]['status']=='approved'
        assert report['orders'][0]['status']=='released'
        assert report['orders'][0]['charged']==0 and report['orders'][0]['units']==5
        assert all('secret' not in a for a in report['agents'])
        reports.append(report)
    for key in ('agents','orders','events','requests','remaining'):
        assert reports[0][key]==reports[1][key]
    context.close()

def run(browser,base,edition):
    full=edition=='server.js'
    errors=[]
    for width in (390,1440):
        context=browser.new_context(viewport={'width':width,'height':844})
        page=context.new_page()
        page.set_default_timeout(7000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        for path in ['/','/audit','/workspace']:
            page.goto(base+path)
            assert page.url.startswith(base+'/'), 'Expected local route'
            page.wait_for_selector('#lang')
            validate(page)
            page.click('#lang')
            assert page.locator('html').get_attribute('lang')=='en-GB'
            validate(page)
            if path=='/':
                page.locator('[data-go="row-0"]').click()
                assert '268 credits' in page.locator('dialog').inner_text()
                # Open the same order from the deck. The first window must follow without a reload.
                slides=page.context.new_page()
                slides.goto(base+'/deck?lang=en#3')
                with slides.expect_popup() as popup:
                    slides.locator('a.jump').click()
                other=popup.value
                other.locator('dialog').filter(has_text='GX-P-103').wait_for(timeout=7000)
                assert other.url.startswith(base+'/')
                other.locator('[data-go="approve"]').click()
                other.locator('[data-go="revoke"]').wait_for()
                other.close()
                slides.close()
                page.locator('[data-go="revoke"]').wait_for()
                page.reload()
                page.locator('[data-go="row-0"]').click()
                page.locator('dialog .tag.pending').filter(has_text='On hold').wait_for()
                assert '256 credits' in page.locator('dialog').inner_text()
                page.locator('[data-go="revoke"]').click()
                page.locator('dialog').filter(has_text='Inactive').wait_for()
                page.locator('[data-go="release"]').click()
                page.locator('[data-go="apply"]').wait_for()
                assert 'On hold' in page.locator('dialog').inner_text()
                page.locator('[data-go="apply"]').click()
                page.locator('dialog .tag.released').filter(has_text='No charge').wait_for()
                assert '268 credits' in page.locator('dialog').inner_text()
                page.keyboard.press('Escape')
                page.locator('header a[href*="handover=1"]').click()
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
                page.locator('#orders').filter(has_text='跟进 工作区所有者').wait_for(timeout=12000)
                page.locator('#orders').filter(has_text='已扣费').wait_for(timeout=12000)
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
                assert export['orders'][0]['handler']=='owner' and export['orders'][0]['status']=='settled'
                assert 'issued' not in export and all('secret' not in a for a in export['agents'])
                page.click('#closeSetup')
                page.click('#agents nav button')
                page.locator('#agents').filter(has_text='team-15').wait_for()
                validate(page)
        articles=[]
        paired=[]
        for i in range(1,7):
            page.goto(base+'/deck#'+str(i))
            page.locator('footer').filter(has_text=f'0{i} / 06').wait_for()
            validate(page)
            for lang in ['zh-CN','en-GB']:
                assert page.locator('article span[lang="'+lang+'"]').count()==5
            paired.append(page.locator('article').text_content())
            articles.append(page.locator('article').evaluate('(a)=>a.outerHTML'))
            if full: page.screenshot(path=str(out/f'deck-{width}-{i}.png'),full_page=True)
        assert page.locator('a.open').get_attribute('href')=='/?step=3&order=GX-P-103'
        with page.expect_popup() as popup:
            page.locator('a.open').click()
        bill=popup.value
        bill.locator('dialog').filter(has_text='GX-P-103').wait_for(timeout=7000)
        assert '未扣费' in bill.locator('dialog').inner_text()
        bill.close()
        if full and width==1440:
            page.evaluate("document.title='Gamma Exit V17.0 · 支出审核与交接 / Spending and handover'")
            page.locator('#root').evaluate('(el,html)=>el.innerHTML=html',''.join(articles))
            page.emulate_media(media='print')
            assert page.evaluate('[...document.querySelectorAll("article")].every(a=>a.scrollHeight<=a.clientHeight+1)')
            pdf=page.pdf(print_background=True,prefer_css_page_size=True)
            assert len(re.findall(rb'/Type /Page\b',pdf))==6
            (out/'Gamma-Exit-Deck.pdf').write_bytes(pdf)
        page.emulate_media(media='screen')
        page.goto(Path('dist/deck.html').resolve().as_uri())
        for i,expected in enumerate(paired,1):
            page.locator('footer').filter(has_text=f'0{i} / 06').wait_for()
            validate(page)
            assert page.locator('article').text_content()==expected
            if i<6: page.click('[data-act=next]')
        for key,tag in [('en','en-GB'),('zh','zh-CN'),('both','zh-CN')]:
            page.locator('header nav a').nth(['both','zh','en'].index(key)).click()
            page.locator('footer').filter(has_text='06 / 06').wait_for()
            assert page.locator('article span[lang="'+tag+'"]').count()==5
            assert page.locator('article span[lang]').count()==(10 if key=='both' else 5)
        assert not errors,errors
        context.close()
        check_gateway(browser,base,width)
        print('PASS / 通过',width,edition,flush=True)

def record_demo(b,base,out):
    import imageio_ffmpeg
    errors=[]
    def click(k):
        p.locator('[data-go="'+k+'"]').first.click()
    for i,lang in enumerate(['zh','en']):
        p=b.new_page(viewport={'width':1440,'height':940})
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(6000)
        def frame(n):
            p.mouse.move(5,5)
            p.evaluate('document.fonts.ready')
            p.wait_for_timeout(220)
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            p.screenshot(path=out/f'frame-{i*8+n:02d}.png')
        p.goto(base+'/?lang='+lang)
        p.wait_for_selector('.entry')
        frame(0)
        click('step-2')
        frame(1)
        click('row-0')
        assert '268' in p.locator('dialog').inner_text()
        frame(2)
        click('approve')
        p.locator('[data-go="revoke"]').wait_for()
        frame(3)
        click('revoke')
        p.locator('dialog').filter(has_text='已停用' if not i else 'Inactive').wait_for()
        assert '256' in p.locator('dialog').inner_text()
        frame(4)
        click('release')
        p.locator('[data-go="apply"]').wait_for()
        frame(5)
        click('apply')
        p.locator('dialog .tag.released').filter(has_text='未扣费' if not i else 'No charge').wait_for()
        assert '268' in p.locator('dialog').inner_text()
        frame(6)
        p.keyboard.press('Escape')
        click('team')
        p.locator('[data-go="team"][aria-pressed="true"]').wait_for()
        frame(7)
        p.close()
    assert not errors,errors
    video=out/'Gamma Exit.mp4'
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-y','-framerate','1/3','-i',str(out/'frame-%02d.png'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','15','-r','10','-frames:v','480','-movflags','+faststart',str(video)],check=True)
    frames=imageio_ffmpeg.count_frames_and_secs(str(video))
    print(frames)
    assert frames[0]==480

out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    for name in ('server.js','dist/standalone.mjs','dist/offline/mvp.mjs'):
        with server(name) as base:
            run(browser,base,name)
    if '--video' in sys.argv:
        with server('server.js') as base:
            record_demo(browser,base,out)
    browser.close()
