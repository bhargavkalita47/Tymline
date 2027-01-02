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
for hidden in [[],[2],[0,2]]:
 p.evaluate("""hidden=>{
 let s=JSON.parse(localStorage['tymline.v1'])
 s.prefs.hidden=hidden
 s.tasks=[[1,120,180],[1,510,60],[1,850,110],[1,1060,60],[0,540,450]].map(([ring,time,len],i)=>({from:new Date(Date.now()+19800000).toISOString().slice(0,10),time,len,color:i,id:'test'+i,title:'Test',days:[],major:!ring,event:!ring}))
 localStorage['tymline.v1']=JSON.stringify(s)
 }""",hidden)
 p.reload()
 p.wait_for_timeout(550)
 assert p.locator('[data-ring]').count()==3-len(hidden)
 if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/ring'+str(3-len(hidden))+'.png')
 check(str(3-len(hidden))+' rings')
b.close()
