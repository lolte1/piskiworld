import os, subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['node', 'server.js'], env={**os.environ, 'PORT': '3111'})
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        errs = []
        def page():
            pg = b.new_context(viewport={'width': 1280, 'height': 800}).new_page()
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
            pg.goto('http://localhost:3111')
            return pg
        a, c = page(), page()
        a.fill('#name', 'Андрей'); a.click('#create'); a.wait_for_selector('#roomcode:visible')
        c.fill('#name', 'Друг'); c.fill('#code', a.inner_text('#roomcode')); c.click('#join'); c.wait_for_selector('#wait:visible')
        a.click('#start'); a.wait_for_selector('#view:visible'); time.sleep(1)
        def cell(dx, dy): return (640 + dx * 32, 400 + dy * 32)
        def tab(name):
            if 'on' not in (a.locator('#tabs button', has_text=name).get_attribute('class') or ''): a.locator('#tabs button', has_text=name).click()
        def drag(tool, x0, y0, x1, y1):
            tab({'mark':'Приказы','wall':'Постройки','bed':'Мебель','table':'Мебель','farm':'Еда'}[tool]); a.click(f'#tools button[data-t="{tool}"]'); a.mouse.move(*cell(x0, y0)); a.mouse.down(); a.mouse.move(*cell(x1, y1), steps=4); a.mouse.up()
        drag('mark', -8, -6, -5, -3); drag('wall', -3, -4, 3, -4); drag('bed', -2, -3, 0, -3); drag('farm', -3, 3, 2, 5); drag('table', 2, -1, 2, -1)
        tab('Приказы'); a.locator('#tabs button', has_text='Приказы').click(); a.locator('.who').first.click()
        time.sleep(25)
        a.screenshot(path='/tmp/shot.png')
        tab('Работа'); a.locator('#work button').first.click(); time.sleep(.5); a.screenshot(path='/tmp/work.png'); a.locator('#tabs button', has_text='Работа').click()
        a.click('#pause'); c.click('#pause'); time.sleep(1)
        print('пауза:', a.inner_text('#pause'), '| часы:', a.inner_text('#clock'))
        a.reload(); a.wait_for_selector('#view:visible'); print('переподключение прошло')
        print('ошибки:', errs)
finally:
    srv.terminate()
