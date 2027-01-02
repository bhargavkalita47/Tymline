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
p.get_by_label('Task name',exact=True).fill('Study')
submit()
click('.task-main')
print('EDIT',read()[-320:])
btn('Close')
tab('Calendar')
add('Payment')
p.get_by_label('Payment name').fill('Rent')
p.get_by_label('Amount (₹)').fill('500')
submit()
btn('Mark paid')
click('.mark-info')
print('BILL',read()[-230:])
p.get_by_label('Amount (₹)').fill('')
submit()
assert '₹500' in read()
assert "₹500" in read();click(".mark-info");click('button:has-text("End after")');submit();assert state()["marks"][0]["until"];click(".mark-info");btn("Resume repeat");submit();assert "until" not in state()["marks"][0]
tab('Journal')
click('.fab')
print('journal',read()[-200:])
p.locator('.note-title').fill('Keep this');btn('Journal');click('.note-card button');p.locator('.note-title').fill('');btn('Journal');p.reload();p.wait_for_timeout(350);print('notes after clear',len(state()['notes']))
assert len(state()["notes"])==1; assert not errors
print(errors)
b.close()
