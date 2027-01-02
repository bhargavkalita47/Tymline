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
p.get_by_label('Task name').fill('Tea break')
assert p.locator('.start-slide').is_visible()
submit()
click('.task-main')
p.locator('.form-footer .primary').wait_for()
assert not p.locator('.start-slide').count()
assert p.locator('.form-footer .primary').inner_text()=='Save'
assert p.get_by_role('button',name='Delete task').is_visible()
submit()
check('Tea break edit without slide')
add('Event')
p.get_by_label('Event name').fill('Lunch with family')
p.wait_for_timeout(600)
s=state()['tasks']
thumb=p.locator('.start-slide [data-glass-slide=thumb]')
movement=thumb.evaluate("""el=>new Promise(resolve=>{
 const x=el.getBoundingClientRect().left, start=performance.now()
 let max=0
 function tick(){
  max=Math.max(max,Math.abs(el.getBoundingClientRect().left-x))
  if(performance.now()-start>9500)resolve(max)
  else requestAnimationFrame(tick)
 }
 tick()
})""")
print('Idle displacement',movement,'task unchanged',state()['tasks']==s,flush=True)
assert movement<0.5 and state()['tasks']==s
track=p.locator('.start-slide').bounding_box()
x,y=track['x']+20,track['y']+20
for portion in [.65,1]:
 p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+portion*(track['width']-40),y,steps=3)
 if portion==1:
  p.wait_for_timeout(500)
  assert state()['tasks']==s
  p.mouse.move(x,y,steps=3)
 p.mouse.up()
 p.wait_for_timeout(650)
 assert state()['tasks']==s and thumb.is_visible()
p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+track['width']-32,y,steps=12);p.mouse.up()
p.locator('.planner-pane').wait_for(state='detached')
assert state()['tasks'][-1]['startedAt']
check('idle, partial, retract and release')
b.close()
