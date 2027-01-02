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
check('launch')
btn("Next week");click('.jump-back');check('week and today')
click('.filter');click('.filter-option:has-text("Recorded")');p.touchscreen.tap(5,20);p.locator('.filter-menu').wait_for(state='detached');assert 2 in state()['prefs']['hidden']
click('.recorder');btn('Cancel timer');assert not state().get('running')
click('.recorder');btn('Start activity');p.reload();btn('Finish activity')
assert len(state()['activities'])==1 and 2 in state()['prefs']['hidden']
click('.filter');click('.filter-option:has-text("Recorded")');p.touchscreen.tap(5,20);p.locator('.filter-menu').wait_for(state='detached');click('.task-main');p.get_by_label('Activity name').fill('Ride');submit();check('record reload rename')
tab('Insights');btn('Log sleep');submit();assert list(state()['sleep'].values())[0]['diff']==480
for item in ('Day','Month','Year','Week'):click('.trends button:has-text("'+item+'")')
check('sleep and trends')
tab('Calendar');btn('Next month');btn('Previous month')
add('Reminder');print(read()[-260:]);click('.plan-choice [aria-expanded]');p.get_by_role('option',name='Birthday').click()
submit();assert state()['marks'][0]['unit']=='year';check('birthday')
tab('Planner');add('Task');p.get_by_label('Task name',exact=True).fill('Visit');click('.days button:nth-child(1)');submit()
assert state()['tasks'][0]['days']==[1]
check('repeat')
for width in (320,390,1366):
 p.set_viewport_size(dict(width=width,height=780));p.wait_for_timeout(400)
 for name in ['Calendar','Journal','Insights','Planner']:
  tab(name);check(str(width)+name)
b.close()
