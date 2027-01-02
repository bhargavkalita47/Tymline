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
p.get_by_label('Task name',exact=True).fill('Unfinished draft')
p.touchscreen.tap(4,20)
p.locator('.planner-pane').wait_for(state='detached')
add('Task')
print('Draft after outside tap',repr(p.get_by_label('Task name',exact=True).input_value()),flush=True)
assert p.get_by_label('Task name',exact=True).input_value()=='Unfinished draft'
btn('Discard')
assert not p.get_by_label('Task name',exact=True).input_value()
btn('Close')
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
import math
a=6.5*math.pi/12
x,y=r['x']+r['width']*(.5+125*math.sin(a)/360),r['y']+r['height']*(.5-125*math.cos(a)/360)
cdp=p.context.new_cdp_session(p)
for kind,dy in [('touchStart',0),('touchMove',4),('touchEnd',0)]:
 cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind=='touchEnd' else [dict(x=x,y=y+dy)]));p.wait_for_timeout(120)
print('4px movement from 360 to',state()['tasks'][0]['time'],flush=True)
print('Date button',p.locator('.date-strip .day').first.bounding_box(),'targets',p.locator('.heading .round').last.bounding_box(),flush=True)
assert state()['tasks'][0]['time']==360
check('audit')
p.evaluate('''() => {let s=JSON.parse(localStorage['tymline.v1']); s.prefs.hidden=[0,2];localStorage['tymline.v1']=JSON.stringify(s)}''')
p.reload()
add('Task')
p.get_by_label('Task name',exact=True).fill('Reading')
btn('Presets')
btn('Mon–Sat')
btn('Set end date')
submit()
assert state()['tasks'][-1]['days']==[1,2,3,4,5,6] and state()['tasks'][-1]['until']
assert state()['prefs']['hidden']==[0,2]
p.reload()
assert p.locator('[data-ring]').count()==1
check('repeat presets, end and preserved filters')
p.set_viewport_size(dict(width=320,height=690))
add('Task')
p.wait_for_timeout(500)
if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/form17.png')
btn('Close')
p.wait_for_timeout(400)
if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/day17.png')
check('small screen')
b.close()
