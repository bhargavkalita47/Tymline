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
def shot(name):
 p.wait_for_timeout(950)
 if os.getenv("SHOTS"):p.screenshot(path=os.getenv("SHOTS")+"/"+name+".png")
print('WebGL2',p.evaluate('!!document.createElement("canvas").getContext("webgl2")'),flush=True)
click('.fab')
p.locator('.add-choices button').first.wait_for()
assert p.locator('.add-choices strong').all_text_contents()==['Time block','Task','Anytime task','Event','Reminder','Payment']
shot('add15')
click('.add-choices button')
p.get_by_label('Time block name').fill('Work')
btn('No end time')
btn('Add end')
p.wait_for_timeout(400)
thumb=p.locator('.start-slide [data-glass-slide=thumb]').bounding_box()
track=p.locator('.start-slide [data-glass-slide=track]').bounding_box()
p.mouse.move(thumb['x']+20,thumb['y']+20);p.mouse.down();p.mouse.move(track['x']+track['width']-8,thumb['y']+20,steps=12);p.mouse.up()
p.locator('.planner-pane').wait_for(state='detached')
assert state()['tasks'][-1]['major'] and state()['tasks'][-1]['openEnd']
check('menu and scheduling')
tab('Journal')
click('.fab')
p.get_by_label('Entry title').fill('Notes')
p.locator('.block textarea').first.fill('Find something good')
btn('Add block')
p.locator('.block textarea').last.fill('Test 1')
click('.block .more')
p.locator('.block-choices').wait_for()
shot('block15')
assert p.locator('.block-choices .choice-card').count()==12
btn('Heading')
p.locator('.block.heading').wait_for()
check('journal cards')
b.close()
