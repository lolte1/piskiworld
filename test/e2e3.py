import os, subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['node', 'server.js'], env={**os.environ, 'PORT': '3113', 'MATCH_SECONDS': '45'})
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        def page():
            pg = b.new_context(viewport={'width': 1280, 'height': 800}).new_page()
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: m.type == 'error' and '404' not in m.text and errs.append(m.text))
            pg.goto('http://localhost:3113'); return pg
        a, c = page(), page()
        a.fill('#name', 'Андрей'); a.click('#create'); a.wait_for_selector('#roomcode:visible')
        c.fill('#name', 'Друг'); c.fill('#code', a.inner_text('#roomcode')); c.click('#join'); c.wait_for_selector('#wait:visible')
        a.click('#start'); a.wait_for_selector('#view:visible'); c.wait_for_selector('#view:visible'); time.sleep(1)
        tab = lambda pg, n: pg.locator('#tabs button', has_text=n).click()
        tab(a, 'Оборона'); print('оборона:', a.inner_text('#tools').replace('\n', ' '))
        tab(a, 'Наука'); time.sleep(.4); a.locator('#list button', has_text='Изучать').first.click(); time.sleep(.6)
        print('наука:', a.inner_text('#list').replace('\n', ' | ')[:300])
        a.screenshot(path='/tmp/s3_tech.png')
        tab(a, 'Фракции'); time.sleep(.4); a.locator('#list button', has_text='Союз').first.click()
        tab(c, 'Фракции'); time.sleep(.8); c.locator('#list button', has_text='Принять союз').click(); time.sleep(.6)
        print('фракции:', c.inner_text('#list').replace('\n', ' | ')[:400])
        c.locator('#list button', has_text='Подарок').first.click(); time.sleep(.5)
        c.screenshot(path='/tmp/s3_fac.png')
        a.keyboard.press('Escape'); a.keyboard.press('Enter'); a.keyboard.type('привет союзник'); a.keyboard.press('Enter'); time.sleep(.6)
        print('чат у друга:', c.inner_text('#log').replace('\n', ' | ')[-120:])
        a.wait_for_selector('#results:visible', timeout=60000); time.sleep(.5)
        print('итоги:', a.inner_text('#results').replace('\n', ' | '))
        a.screenshot(path='/tmp/s3_res.png')
        print('ошибки:', errs)
finally: srv.terminate()
