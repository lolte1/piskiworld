import os, subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['node', 'server.js'], env={**os.environ, 'PORT': '3112'})
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); errs = []
        def page():
            pg = b.new_context(viewport={'width': 1280, 'height': 800}).new_page()
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
            pg.goto('http://localhost:3112'); return pg
        a, c = page(), page()
        a.fill('#name', 'Андрей'); a.click('#create'); a.wait_for_selector('#roomcode:visible')
        c.fill('#name', 'Друг'); c.fill('#code', a.inner_text('#roomcode')); c.click('#join'); c.wait_for_selector('#wait:visible')
        a.click('#start'); a.wait_for_selector('#view:visible'); time.sleep(1)
        tab = lambda n: a.locator('#tabs button', has_text=n).click()
        a.locator('.who').first.click(); time.sleep(.3)
        for n in ['Персона', 'Нужды', 'Здоровье']:
            a.locator('.cardtabs button', has_text=n).click(); time.sleep(.2)
            print(n, '->', a.inner_text('#card .body')[:80].replace('\n', ' | '))
        a.locator('.cardtabs button', has_text='Персона').click()
        tab('Постройки'); print('постройки:', a.inner_text('#tools').replace('\n', ' ')[:200])
        a.click('#tools button[data-t="workshop"]'); a.mouse.click(640 + 64, 400 + 64); tab('Постройки')
        tab('Оружие'); a.locator('#list button', has_text='Сделать').first.click(); time.sleep(.5); print(a.inner_text('#list').replace('\n', ' | '))
        tab('Фракции'); a.locator('#list button', has_text='Напасть').click(); time.sleep(.5); print(a.inner_text('#list').replace('\n', ' | ')); tab('Фракции')
        tab('Приказы'); a.locator('#tools button', has_text='Все в бой').click(); tab('Приказы'); time.sleep(15)
        a.screenshot(path='/tmp/shot2.png'); a.locator('.who').first.click(); time.sleep(.5); a.locator('.cardtabs button', has_text='Здоровье').click(); time.sleep(.4); a.screenshot(path='/tmp/shot3.png'); a.keyboard.press('Space'); c.keyboard.press('Space'); time.sleep(.6); print('пауза:', a.inner_text('#pause'))
        print('ошибки:', errs)
finally:
    srv.terminate()
