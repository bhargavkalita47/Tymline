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
check('launch')
add('Task')
p.get_by_label('Task name',exact=True).fill('Check Undo')
submit()
click('.task-main');btn('Delete task')
print(read()[-140:])
thumb=p.locator('[data-glass-slide=thumb]').bounding_box()
track=p.locator('[data-glass-slide=track]').bounding_box()
p.mouse.move(thumb['x']+20,thumb['y']+20);p.mouse.down();p.mouse.move(track['x']+track['width']-8,thumb['y']+20,steps=12);p.mouse.up()
p.locator('.toast button').wait_for()
assert not state()['tasks']
btn('Undo')
p.reload()
p.locator('.task-main').wait_for();assert state()['tasks'][0]['title']=='Check Undo'
check('delete undo reload')
b.close()
