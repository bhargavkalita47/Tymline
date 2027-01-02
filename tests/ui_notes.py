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
click('.fab')
p.wait_for_timeout(600)
p.screenshot(path='../tmp/menu22.png')
click('.add-choices button:has-text("Anytime task")')
assert not p.locator('.sheet .time-tools button').count()
p.get_by_label('Task name').fill('Lunch with family')
p.get_by_label('Notes',exact=True).fill('Book a table\nAsk for a window seat')
submit()
assert state()['tasks'][0]['time']==None and 'Add anytime task' not in read()
p.reload()
click('.task-main')
note=p.get_by_label('Notes',exact=True)
assert note.is_visible() and note.input_value()=='Book a table\nAsk for a window seat'
note.fill('Meet at the entrance')
submit()
assert state()['tasks'][0]['notes']=='Meet at the entrance'
check('anytime notes')
add('Payment')
p.get_by_label('Payment name').fill('Netflix')
note.fill('Family plan')
btn('Red')
assert p.locator('.palette button').count()==14
p.wait_for_timeout(300)
p.screenshot(path='../tmp/red22.png')
submit()
p.reload()
p.wait_for_timeout(600)
assert state()['marks'][0]['color']==7
assert state()['marks'][0]['notes']=='Family plan'
check('payment notes')
click('.fab')
p.wait_for_timeout(450)
track=p.locator('.quick-slide')
track.scroll_into_view_if_needed()
r=track.bounding_box()
x,y=r['x']+21,r['y']+22
p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+r['width']-35,y,steps=12);p.mouse.up()
p.locator('.planner-pane').wait_for(state='detached')
assert state()['running']['title']=='Quick task'
click('.fab')
assert not p.locator('.quick-slide').count()
btn('Close')
btn('Finish activity')
assert len(state()['activities'])==1 and len(state()['tasks'])==1
assert state()['activities'][0]['title']=='Quick task'
check('recorded only')
click('.task-main:has-text("Quick task")')
note.fill('Recorded note')
submit()
p.reload()
click('.task-main:has-text("Quick task")')
assert note.input_value()=='Recorded note'
note.fill('')
submit()
assert state()['activities'][0]['notes']==''
check('recorded notes edit and clear')
b.close()
