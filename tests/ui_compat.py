import os
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-webgl','--no-sandbox'])
 for missing in ['delete Array.prototype.at; delete Object.fromEntries; delete Object.hasOwn; delete Array.prototype.flatMap; delete Element.prototype.getAnimations; delete Element.prototype.replaceChildren; delete window.globalThis; delete CanvasRenderingContext2D.prototype.roundRect; delete Path2D.prototype.roundRect','delete window.ResizeObserver','delete CanvasRenderingContext2D.prototype.roundRect;delete Object.hasOwn;delete window.structuredClone']:
  p=b.new_page(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.add_init_script(missing)
  p.goto(Path('dist/index.html').resolve().as_uri())
  p.wait_for_timeout(500)
  print(missing,errors[:3],p.locator('body').inner_text()[:40])
  assert not errors,errors
  for tab in ['Calendar','Journal','Insights','Planner']:
   p.get_by_role('tab',name=tab,exact=True).tap(timeout=3000)
   p.wait_for_timeout(180)
  assert not errors,errors
  p.close()
