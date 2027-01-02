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
p.evaluate("""()=>{
const s=JSON.parse(localStorage['tymline.v1'])
const from=new Date(Date.now()+19800000).toISOString().slice(0,10)
s.tasks=['Bath','Lunch with family'].map((title,i)=>({id:'case'+i,title,from,time:i?null:750,len:30,color:3,days:[],notes:''}))
localStorage['tymline.v1']=JSON.stringify(s)
}""")
p.reload()
p.locator('.complete-task').last.scroll_into_view_if_needed()
p.wait_for_timeout(1000)
if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/glassday29.png')
print(p.locator('.complete-task canvas').evaluate_all('els=>els.map(n=>[n.width,n.height,getComputedStyle(n).visibility])'),flush=True)
assert p.locator('.complete-task canvas:visible').count()==2
click('.complete-task [role=checkbox]')
p.wait_for_timeout(650)
if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/checked29.png')
assert p.locator(".task-card[data-glass-ready]").count()==2
p.evaluate("window.scrollTo(0,0)")
btn("Settings")
p.locator(".planner-pane[data-glass-ready]").wait_for();p.wait_for_timeout(1700)
if os.getenv("SHOTS"):p.screenshot(path=os.getenv("SHOTS")+"/settings29.png")
assert p.locator("[role=switch]:visible").count()>0 and not p.locator("[role=switch] canvas").count()
check('glass checkbox')
b.close()
