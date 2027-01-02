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
p.clock.install(time="2026-12-31T10:00:00+05:30")
p.reload()
add('Task')
p.get_by_label('Task name',exact=True).fill('Study')
p.wait_for_timeout(400)
thumb=p.locator('.start-slide [data-glass-slide=thumb]').bounding_box()
track=p.locator('.start-slide [data-glass-slide=track]').bounding_box()
p.mouse.move(thumb['x']+20,thumb['y']+20);p.mouse.down();p.mouse.move(track['x']+track['width']-8,thumb['y']+20,steps=12);p.mouse.up()
p.locator('.planner-pane').wait_for(state='detached')
assert state()['tasks'][-1]['openEnd']
p.clock.fast_forward(120000)
p.reload()
btn('Finish Study')
assert state()['tasks'][-1]['len']==2
assert len(state()['activities'])==1
def single():
 arcs=p.locator('.arc[aria-label^="Study at"]')
 assert arcs.count()==1 and arcs.get_attribute('data-plan-ring')=='1'
single()
p.reload()
p.locator('.task-main').wait_for()
single()
click('.filter')
click('.filter-option:has-text("Tasks")')
p.touchscreen.tap(5,20)
p.locator('.filter-menu').wait_for(state='detached')
assert p.locator('.arc[aria-label^="Study at"]').count()==0
assert p.locator('.task-main:has-text("Study")').count()==0
click('.filter')
click('.filter-option:has-text("Tasks")')
p.touchscreen.tap(5,20)
p.locator('.filter-menu').wait_for(state='detached')
single()
assert not p.locator('.toast').count()
for view in ['Planner','Calendar']:
 if view=='Calendar':tab(view)
 assert p.locator('.task-main:has-text("Study")').count()==1
 assert not p.locator('.toast').count()
check('quiet finish and single timeline entry')
add('Event')
click('.plan-tabs :text("Anytime")')
p.get_by_label('Event name').fill('Family visit')
submit()
assert state()['tasks'][-1]['time']==None
check('anytime event')
tab('Planner')
p.wait_for_timeout(500)
assert 'Today'==p.locator('.today-link').inner_text()
p.set_viewport_size(dict(width=320,height=640))
click('.task-main:has-text("Family visit")')
click('.plan-tabs :text("Timed")')
btn('No end time')
submit()
assert state()['tasks'][-1]['openEnd']
check('convert to timed')
b.close()
