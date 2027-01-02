from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--disable-webgl','--no-sandbox'])
 p=b.new_page(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True)
 p.set_default_timeout(3500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""window.JournalLock={authenticate(){setTimeout(()=>journalResult(!window.cancelTest),50)},begin(id,s){return s?atob(s):''},seal(id,s){return btoa(s)},end(){}}""")
 p.goto(Path('dist/index.html').resolve().as_uri())
 def tap(s):p.locator(s).first.tap()
 def lock():
  tap('[aria-label="Lock entry"]')
  tap('.lock-choice .row button:last-child')
 def saved():return p.evaluate("localStorage['tymline.v1']")
 p.get_by_role('tab',name='Journal',exact=True).tap()
 tap('.write-entry')
 p.locator('.note-title').fill('private title')
 p.locator('textarea').first.fill('secret body')
 p.evaluate('window.cancelTest=true')
 lock()
 p.wait_for_timeout(200)
 assert 'secret body' in saved()
 p.evaluate('window.cancelTest=false')
 lock()
 p.get_by_text('Locked entry',exact=True).wait_for()
 assert 'private title' not in saved() and 'secret body' not in saved()
 assert not p.locator('.journal-search').count()
 p.evaluate('window.cancelTest=true')
 tap('[data-entry]')
 p.wait_for_timeout(200)
 assert not p.locator('.editor').count()
 p.evaluate('window.cancelTest=false')
 tap('[data-entry]')
 assert p.locator('.note-title').input_value()=='private title'
 p.locator('textarea').first.fill('edited secret')
 p.wait_for_timeout(100)
 assert 'edited secret' not in saved()
 p.evaluate('hideJournal()')
 tap('[data-entry]')
 assert p.locator('textarea').first.input_value()=='edited secret'
 tap('[aria-label="Remove lock"]')
 tap('.lock-choice .row button:last-child')
 p.get_by_text('private title',exact=True).first.wait_for()
 assert 'edited secret' in saved()
 assert not errors,errors
 print('Journal lock UI passed')
