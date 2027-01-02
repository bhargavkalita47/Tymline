from playwright.sync_api import sync_playwright
from pathlib import Path
import os
pw=sync_playwright().start()
b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
p=b.new_page(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True,timezone_id='Asia/Kolkata')
p.set_default_timeout(40000)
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
bar=p.locator('.dock [role=tablist]')
bar.locator('canvas').last.wait_for(state='attached')
p.wait_for_timeout(700)
tabs=bar.get_by_role('tab')
assert tabs.count()==4
boxes=[t.bounding_box() for t in tabs.all()]
def x(i):return boxes[i]['x']+boxes[i]['width']/2
y=boxes[0]['y']+boxes[0]['height']/2
cdp=p.context.new_cdp_session(p)
def touch(kind,pos):
 cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind in ['touchEnd','touchCancel'] else [dict(x=pos,y=y)]))
touch('touchStart',x(0))
for i in [1,2,3,2]:
 touch('touchMove',x(i))
 p.wait_for_timeout(350)
 assert bar.evaluate("""el=>{
 const lens=el.querySelector(':scope > canvas:last-child')
 return [...el.querySelectorAll('[role=tab]')].every(t=>Number(getComputedStyle(t).zIndex)>Number(getComputedStyle(lens).zIndex)&&t.querySelector('svg').getBoundingClientRect().width>0&&t.innerText.trim())
 }""")
bar.locator(':scope > canvas:last-child').wait_for(state='visible')
assert bar.evaluate("n=>Number(n.lastElementChild.style.opacity)>0")
if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/drag31.png')
touch('touchEnd',0)
p.wait_for_function("document.querySelector('[role=tab][aria-selected=true]').textContent.includes('Journal')")
check('drag across tabs and release')
tab('Planner')
check('tap after slide')
b.close()
