import os, subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['node', 'server.js'], env={**os.environ, 'PORT': '3117'})
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); errs = []
        def page():
            pg = b.new_context(viewport={'width': 1366, 'height': 768}).new_page()
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: m.type == 'error' and '404' not in m.text and errs.append(m.text))
            pg.goto('http://localhost:3117'); return pg
        a, c = page(), page()
        a.fill('#name', 'Андрей'); a.click('#create'); a.wait_for_selector('#roomcode:visible')
        c.fill('#name', 'Друг'); c.fill('#code', a.inner_text('#roomcode')); c.click('#join'); c.wait_for_selector('#wait:visible')
        a.click('#start'); a.wait_for_selector('#view:visible'); time.sleep(1.5)
        a.screenshot(path='/tmp/v6_start.png')
        cx, cy = 683, 384
        cell = lambda dx, dy: (cx + dx * 32, cy + dy * 32)
        def tool(catname, kind):
            if not a.locator('#arch').is_visible(): a.locator('#tabs button', has_text='Постройки').click()
            a.locator('#cats button', has_text=catname).click(); a.click(f'#tools .tool[data-t="{kind}"]')
        def drag(x0, y0, x1, y1):
            a.mouse.move(*cell(x0, y0)); a.mouse.down(); a.mouse.move(*cell(x1, y1), steps=4); a.mouse.up()
        tool('Приказы', 'mark'); drag(-9, -7, -4, -2)
        tool('Постройка', 'wall'); drag(-3, -6, 3, -2)
        tool('Постройка', 'door'); drag(0, -2, 0, -2)
        tool('Разное', 'bed'); drag(-1, -4, 1, -4)
        tool('Области', 'farm'); drag(3, 2, 6, 4)
        tool('Области', 'roof'); drag(-3, -6, 3, -2)
        a.screenshot(path='/tmp/v6_arch.png')
        a.keyboard.press('Escape'); a.keyboard.press('Escape')
        time.sleep(30)
        a.screenshot(path='/tmp/v6_work.png')
        a.locator('#tabs button', has_text='Производство').click(); time.sleep(.5); a.screenshot(path='/tmp/v6_prod.png')
        print(a.inner_text('#list')[:300].replace('\n', ' | '))
        a.keyboard.press('Escape')
        a.mouse.wheel(0, -300); time.sleep(1); a.screenshot(path='/tmp/v6_zoom.png')
        print('ресурсы:', a.inner_text('#stock').replace('\n', ' '))
        print('ошибки:', errs[:5])
finally: srv.terminate()
