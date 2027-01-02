"""Exercise the shipped bundle against an in-memory Android bridge."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from profile_mobile import setup
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox','--disable-webgl'])
    p=b.new_page(viewport={'width':360,'height':740},has_touch=True,is_mobile=True,timezone_id='Asia/Kolkata')
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.add_init_script("""(()=>{
      window.probe={writes:0,ready:0,reads:0,alerts:0}
      window.TymlineFeedback={
        read(){probe.reads++;return localStorage.getItem('tymline.v1')},
        ready(){probe.ready++;probe.hadPlanner=!!document.querySelector('.dial')&&!document.getElementById('launch')},
        store(){probe.writes++},pulse(){},reminders(){probe.alerts++},limitedGraphics(){return true}
      }
    })()""")
    p.goto(Path('dist/index.html').resolve().as_uri())
    p.wait_for_function('probe.ready===1')
    p.evaluate(setup)
    p.reload()
    p.wait_for_function('probe.ready===1')
    assert p.evaluate('probe.hadPlanner && probe.reads===1 && probe.writes===0')
    p.evaluate("""()=>{
      probe.dial=document.querySelector('.dial svg')
      probe.path=probe.dial.querySelector('g.arc path')
      probe.initial=document.querySelectorAll('.date-strip .day')[45]
      probe.row=document.querySelectorAll('.task-row')[1]
      probe.changes=0
      new MutationObserver(batch=>probe.changes+=batch.length).observe(probe.dial,{subtree:true,attributes:true,childList:true})
    }""")
    def tab(name):
        p.get_by_role('tab',name=name,exact=True).tap()
        p.wait_for_function("document.querySelectorAll('main').length===1")
    p.locator('.complete-task [role=checkbox]').first.tap()
    p.wait_for_function('probe.writes===1')
    assert p.evaluate('probe.changes===0 && probe.alerts===1 && probe.row===document.querySelectorAll(".task-row")[1]')
    assert '1 of 24 done' in p.locator('.dial').inner_text()
    for _ in range(3):
        tab('Calendar')
        assert p.locator('.task-row.done').count()==1
        tab('Journal')
        assert 0<p.locator('.note-card').count()<50
        tab('Insights')
        tab('Planner')
        assert p.evaluate("""probe.dial===document.querySelector('.dial svg') &&
          probe.path===probe.dial.querySelector('g.arc path') &&
          probe.initial===document.querySelectorAll('.date-strip .day')[45]""")
    for change in (1,-1,3,-3):
        p.locator('.date-strip .day').nth(45+change).tap()
        p.wait_for_function("""()=>{
          const list=document.querySelector('.date-strip'), cell=list.children[45]
          return cell.classList.contains('in-focus') && cell.getAttribute('aria-pressed')==='true' &&
            Math.abs(cell.getBoundingClientRect().x+cell.offsetWidth/2-innerWidth/2)<3
        }""")
    assert p.evaluate('probe.initial===document.querySelectorAll(".date-strip .day")[45]')
    tab('Calendar')
    p.locator('.complete-task [role=checkbox]').first.tap()
    tab('Planner')
    assert '0 of 24 done' in p.locator('.dial').inner_text()
    assert p.evaluate('probe.ready===1 && probe.reads===1 && probe.writes===2 && probe.alerts===1')
    tab('Journal')
    p.evaluate('document.getElementById("root").scrollTop=999999')
    p.locator('[data-entry=n24]').wait_for(state='attached')
    p.locator('[data-entry=n24]').tap()
    assert p.locator('.note-title').input_value()=='Entry 24'
    p.get_by_role('button',name='Journal',exact=True).tap()
    p.locator('[data-entry=n24]').wait_for()
    assert not errors,errors
    print('Startup, retained DOM, completion, date selection, paging, journal return and bridge writes passed')
    b.close()
