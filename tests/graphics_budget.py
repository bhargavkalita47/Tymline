"""Verify the Android low-memory hint in the shipped WebGL2 bundle."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as api:
    browser=api.chromium.launch(executable_path=os.getenv("CHROME"),args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-sandbox"])
    p=browser.new_page(viewport={"width":360,"height":740},is_mobile=True,device_scale_factor=3,has_touch=True)
    p.set_default_timeout(60000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    p.add_init_script("""(()=>{
      let calls=0;
      window.TymlineFeedback={
        limitedGraphics(){window.hintRead=true;return true},pulse(){},
        ready(){window.finished=++calls;window.wasReady=!!document.querySelector('.dial')&&!document.getElementById('launch')}
      }
    })()""")
    p.goto(Path('dist/index.html').resolve().as_uri())
    p.wait_for_function("window.finished===1 && window.hintRead")
    p.wait_for_function("document.querySelector('.dock [data-glass-ready] > canvas')?.width>0")
    data=p.evaluate("""()=>{
      const c=document.querySelector('.dock [data-glass-ready] > canvas')
      return {dpr:devicePixelRatio,glass:c.width/parseFloat(c.style.width),ready:window.wasReady,
              dial:document.querySelector('.dial svg').getBoundingClientRect().width}
    }""")
    assert data["dpr"]==3 and abs(data["glass"]-1.25)<.01 and data["dial"]>200 and data["ready"],data
    assert not errors,errors
    print("Reduced glass buffer, viewport and ready signal passed",data)
    browser.close()
