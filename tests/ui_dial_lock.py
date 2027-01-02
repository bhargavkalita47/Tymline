import math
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
p.evaluate("""()=>{
 const s=JSON.parse(localStorage['tymline.v1'])
 const from=new Date(Date.now()+19800000).toISOString().slice(0,10)
 s.tasks=[{from,time:360,len:60,color:6,id:'row',title:'Gym',days:[],event:false}]
 localStorage['tymline.v1']=JSON.stringify(s)
}""")
p.reload()
arc=p.locator('g.arc').first
arc.wait_for()
r=p.locator('.dial>svg').first.bounding_box()
def xy(m):
 a=m*math.pi/720
 return (r['x']+r['width']*(.5+125*math.sin(a)/360),r['y']+r['height']*(.5-125*math.cos(a)/360))
cdp=p.context.new_cdp_session(p)
def drag(start,end):
 for kind,m in [('touchStart',start),('touchMove',end),('touchEnd',end)]:
  x,y=xy(m)
  cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind=='touchEnd' else [dict(x=x,y=y)]))
  p.wait_for_timeout(60)
def tap(m):p.touchscreen.tap(*xy(m))
def locked():return not p.locator('[aria-label="Resize end"]').count()
def row():return state()['tasks'][0]
drag(390,480)
assert locked() and row()['time']==360
tap(390)
assert locked() and p.locator('.hub.selected').count()
drag(390,490)
assert locked() and row()['time']==360
check('swipes locked')
tap(390);tap(390)
assert not locked()
drag(390,450)
print('moved',row(),flush=True)
assert locked() and row()['time']==420
drag(450,520)
assert row()['time']==420
tap(450);tap(450)
assert not locked()
handle=p.locator('[aria-label="Resize end"] circle').first
m=math.atan2(float(handle.get_attribute("cx"))-180,180-float(handle.get_attribute("cy")))*720/math.pi
drag(m,m+60)
assert locked() and row()['len']==120,row()
check('double tap move, resize and relock')
tap(480);tap(480)
assert not locked()
p.touchscreen.tap(15,180)
assert locked()
check('outside relock')
b.close()
