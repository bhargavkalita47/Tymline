from playwright.sync_api import sync_playwright
from pathlib import Path
import os
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--disable-webgl','--no-sandbox'])
p=b.new_page(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True,timezone_id='Asia/Kolkata')
p.set_default_timeout(14000)
errors=[]
p.on("pageerror",lambda e:errors.append(str(e)))
p.goto(Path('dist/'+'index'+'.html').resolve().as_uri())
def click(s):p.locator(s).first.tap()
def tab(s):p.get_by_role("tab",name=s,exact=True).tap()
def btn(s):p.get_by_role("button",name=s,exact=True).first.tap()
def read():return p.locator("body").inner_text()
def state():return p.evaluate("JSON.parse(localStorage['tymline.v1'])")
def add(t):
 click('.fab')
 click('.add-choices button:has-text("'+t+'")')
def submit():
 click('.planner-pane .primary')
 p.locator('.planner-pane').wait_for(state='detached')
p.wait_for_timeout(350)
def check(label):
 assert not errors,errors
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),label
 print(label,'ok',flush=True)
def hold(sel):
 box=p.locator(sel).first.bounding_box()
 x,y=box['x']+box['width']/2,box['y']+box['height']/2
 c=p.context.new_cdp_session(p)
 c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=x,y=y)]))
 p.wait_for_timeout(600)
 c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
 c.detach()
p.clock.install(time='2026-12-31T23:59:01+05:30')
p.reload()
p.wait_for_timeout(480)
hold('.fab')
p.get_by_label('Task name',exact=True).fill('Shop')
assert not p.locator('.sheet .field-row').count()
submit()
p.locator('.task-main').first.evaluate("n=>n.scrollIntoView({block:'center'})")
p.wait_for_timeout(500)
hold('.task-main')
p.wait_for_timeout(450)
btn('Copy to tomorrow')
assert len(state()['tasks'])==2
btn('Undo')
assert len(state()['tasks'])==1
check('quick capture, hold, copy and undo')
click('.jump-back')
add('Task')
p.get_by_label('Task name',exact=True).fill('Walk')
p.wait_for_timeout(400)
thumb=p.locator('.start-slide [data-glass-slide=thumb]').bounding_box()
track=p.locator('.start-slide [data-glass-slide=track]').bounding_box()
p.mouse.move(thumb['x']+20,thumb['y']+20);p.mouse.down();p.mouse.move(track['x']+track['width']-8,thumb['y']+20,steps=12);p.mouse.up()
p.locator('.planner-pane').wait_for(state='detached')
assert state()['tasks'][-1]['startedAt']
p.clock.fast_forward(125000)
p.reload()
click('.ongoing .finish-plan')
assert len(state()['activities'])==1
assert state()['tasks'][-1]['len']==2
check('midnight finish')
click('.earlier summary')
click('.earlier-row button:has-text("Today")')
assert state()['tasks'][-1]['time'] is None
btn('Undo')
assert state()['tasks'][0]['from']=='2026-12-31'
check('unfinished and undo')
btn('Settings')
p.get_by_role('switch',name='Reduce motion').tap()
btn('Close')
p.reload()
p.wait_for_timeout(400)
assert p.locator('html').evaluate('e=>e.classList.contains("quiet")')
check('reduce motion')
b.close()
