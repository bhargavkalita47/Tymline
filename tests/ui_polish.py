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
p.wait_for_timeout(600)
for w,h in [(360,740),(320,520),(390,844)]:
 p.set_viewport_size(dict(width=w,height=h))
 p.wait_for_timeout(240)
 p.screenshot(path='../tmp/form19-'+str(w)+'.png')
 for el in ['.form-fields','.start-slide','.actions']:
  box=p.locator(el).bounding_box()
  print(el,box,flush=True)
  assert box['y']+box['height']<=h and box['height']>=44
 check('layout')
click('.form-footer .primary')
p.wait_for_timeout(200)
assert p.locator('#name-error').is_visible() and p.evaluate('document.activeElement.ariaInvalid')=='true',errors
p.get_by_label('Task name').fill('Check')
btn('Repeat Mon')
assert not p.locator('.start-slide').count()
btn('Repeat Mon')
submit()
for _ in range(2):
 click('.complete-task [role=checkbox]')
 p.wait_for_timeout(200)
 assert not p.locator('.toast').count()
check('silent toggle')
add('Time block')
p.wait_for_timeout(450)
cdp=p.context.new_cdp_session(p)
def slide(fraction):
 track=p.locator('.start-slide').bounding_box()
 x=track['x']+22
 y=track['y']+track['height']/2
 def send(kind,x):
  cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind=='touchEnd' else [dict(x=x,y=y)]))
 send('touchStart',x)
 for i in range(1,11):send('touchMove',x+(track['width']-44)*fraction*i/10)
 send('touchEnd',x)
 p.wait_for_timeout(500)
slide(1)
assert p.locator('#name-error').is_visible()
p.get_by_label('Time block name').fill('Gym')
slide(.15)
assert len(state()['tasks'])==1
slide(1)
assert len(state()['tasks'])==2 and state()['tasks'][-1]['startedAt'] and state()['tasks'][-1]['major']
check('touch slide blank, cancel and commit')
p.evaluate("""()=>{
 const s=JSON.parse(localStorage['tymline.v1'])
 s.notes=Array.from({length:24},(_,i)=>({id:'entry'+i,title:'Note '+i,day:'2026-12-'+(31-Math.floor(i/2)),blocks:[{id:'x'+i,kind:'text',text:'Line'}],created:Date.now()-i*3600000,updated:Date.now()}))
 localStorage['tymline.v1']=JSON.stringify(s)
}""")
p.reload()
tab('Journal')
row=p.locator('[data-entry=entry12]')
row.evaluate("n=>n.scrollIntoView({block:'center'})")
p.wait_for_timeout(350)
pos=row.bounding_box()['y']
row.tap()
btn('Journal')
p.wait_for_timeout(350)
print(pos,row.bounding_box()['y'])
assert abs(pos-row.bounding_box()['y'])<3 or (p.evaluate('window.scrollY')==0 and 0<row.bounding_box()['y']<pos)
check('journal return')
b.close()
