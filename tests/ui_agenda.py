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
p.clock.install(time='2027-01-01T13:24:00+05:30')
p.evaluate("""()=>{
 const s=JSON.parse(localStorage['tymline.v1']),from='2027-01-01'
 s.tasks=['Morning routine','Bath','Lunch with family'].map((title,i)=>({id:'item'+i,title,from,time:[745,802,null][i],openEnd:i===1,startedAt:i===1?Date.now()-120000:undefined,len:[34,0,30][i],color:[0,16,1][i],days:[],notes:''}))
 s.marks=[{id:'bill',title:'Netflix',color:7,kind:'Subscription',payment:true,from:'2027-01-29',step:1,unit:'month',amount:'499',paid:{},alert:null}]
 s.notes=[{id:'note',day:from,created:Date.now(),updated:Date.now(),title:'Journal',blocks:[{id:'b',kind:'text',text:'Hello'}]}]
 localStorage['tymline.v1']=JSON.stringify(s)
}""")
p.reload()
tab('Calendar')
for width in [320,360,390]:
 p.set_viewport_size(dict(width=width,height=740))
 p.locator('.agenda-head').evaluate('el=>el.scrollIntoView()')
 p.wait_for_timeout(350)
 if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/agenda'+str(width)+'.png')
 assert p.locator('.agenda .task-row').count()==3
 assert p.locator('.agenda').evaluate('el=>el.scrollWidth<=el.clientWidth')
 check(str(width))
click('.month-bills summary')
click('.month-bills button')
p.locator('.agenda-mark').wait_for()
btn('Mark paid')
assert not p.locator('.month-bills').count()
btn('View dial')
assert p.locator('.dial').is_visible()
check('payment and dial')
b.close()
