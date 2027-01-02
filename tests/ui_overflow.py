from playwright.sync_api import sync_playwright
from pathlib import Path
import os
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox']+(['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if os.getenv('GLASS_TEST') else ['--disable-webgl']))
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
add('Anytime task')
p.get_by_label('Task name').fill('Lunch with family')
submit()
click('.task-main')
p.wait_for_timeout(500)
def measure():
 print(p.evaluate("""()=>{
 const f=document.querySelector('.form-fields'), edge=f.getBoundingClientRect().right
 return [f.clientWidth,f.scrollWidth,getComputedStyle(f).overflowX,...Array.from(f.querySelectorAll('*')).filter(n=>n.getBoundingClientRect().right>edge+1).map(n=>[n.tagName,n.className?.toString().slice(0,55),Math.round(n.getBoundingClientRect().right-edge)]).slice(0,8)]
 }"""),flush=True)
measure()
def locked(selector):
 el=p.locator(selector).first
 assert el.evaluate("n=>['hidden','clip'].includes(getComputedStyle(n).overflowX)")
 box=el.bounding_box()
 p.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
 p.mouse.wheel(260,0)
 p.wait_for_timeout(180)
 assert el.evaluate('n=>n.scrollLeft===0')
for width,height in [(360,740),(320,530),(390,844),(640,380)]:
 p.set_viewport_size(dict(width=width,height=height))
 p.wait_for_timeout(200)
 locked('.form-fields')
 locked('.planner-pane .sheet')
 assert p.locator('.form-fields').evaluate("""n=>Array.from(n.children).every(c=>c.getBoundingClientRect().right<=n.getBoundingClientRect().right+1)""")
 if height==530:
  click('.palette button[aria-label="Red"]')
  assert p.locator('.form-fields').evaluate('n=>n.scrollTop>0')
 check(str(width))
p.set_viewport_size(dict(width=360,height=740))
btn('Close')
click('.fab')
locked('.planner-pane .sheet')
for option in ['Task','Event','Time block','Payment','Reminder']:
 click('.add-choices button:has-text("'+option+'")')
 locked('.form-fields')
 btn('Close')
 click('.fab')
check('add menu and forms')
b.close()
