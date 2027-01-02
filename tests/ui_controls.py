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
add('Task')
p.get_by_label('Task name').fill('Bath')
assert p.get_by_label('Notes').is_visible()
p.wait_for_timeout(350)
p.screenshot(path='../tmp/form26.png')
def visible(s):
 el=p.locator(s+' [role=checkbox]').first
 assert el.is_visible() and el.locator('canvas').count()==1
 assert el.evaluate("n=>parseFloat(getComputedStyle(n,'::before').borderTopWidth)>0")
visible('.notify')
row=p.locator('.palette')
row.evaluate('n=>n.scrollLeft=0')
assert row.evaluate("n=>n.scrollWidth>n.clientWidth && new Set([...n.children].map(c=>c.offsetTop)).size===1")
btn('Purple')
cdp=p.context.new_cdp_session(p)
row.evaluate('n=>n.scrollLeft=0')
r=row.bounding_box()
def swipe(kind,x):
 cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind=='touchEnd' else [dict(x=r['x']+x,y=r['y']+24)]))
swipe('touchStart',250)
for x in range(235,20,-15):swipe('touchMove',x)
swipe('touchEnd',0)
p.wait_for_timeout(450)
assert row.evaluate('n=>n.scrollLeft>0') and p.locator('.form-fields').evaluate('n=>!n.scrollLeft')
p.screenshot(path='../tmp/palette26.png')
submit()
add('Anytime task')
p.get_by_label('Task name').fill('Lunch with family')
submit()
p.locator('.complete-task').last.scroll_into_view_if_needed()
p.wait_for_timeout(600)
visible('.complete-task')
p.screenshot(path='../tmp/day26.png')
for i in range(2):
 button=p.locator('.complete-task [role=checkbox]').nth(i)
 button.tap()
 assert button.get_attribute('aria-checked')=='true' and button.locator('canvas,svg').first.count()==1
 button.tap()
 assert button.get_attribute('aria-checked')=='false'
check('checkboxes and colours')
b.close()
