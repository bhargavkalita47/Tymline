"""Keep the real startup gate pending only in this test, then release it."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME'), args=['--disable-webgl','--no-sandbox'])
    for mode in ('motion', 'reduce', 'android'):
        p = b.new_page(viewport={'width':360,'height':740}, device_scale_factor=2,
                       is_mobile=True, reduced_motion='reduce' if mode=='reduce' else 'no-preference')
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.set_default_timeout(5000)
        p.add_init_script("""(()=>{
          const loading=new Promise(resolve=>window.releaseSplash=resolve)
          document.fonts.load=()=>{window.waiting=true;return loading}
        })()""")
        if mode=='android':
            p.add_init_script('window.TymlineFeedback={ready(){window.calls=(window.calls||0)+1},read(){return null},limitedGraphics(){return true}}')
        p.goto(Path('dist/index.html').resolve().as_uri())
        p.wait_for_function('window.waiting && document.querySelector(".dial")')
        logo=p.locator('#launch')
        assert logo.is_visible() == (mode!='android')
        assert logo.locator('path').count()==3
        if mode=='motion':
            p.wait_for_function('document.querySelector("#launch").getAnimations({subtree:true}).every(a=>a.currentTime>0)')
            assert logo.evaluate("""el=>{
              const animations=el.getAnimations({subtree:true})
              if(animations.length!==3)return false
              for(const a of animations){a.pause();a.currentTime=100}
              const m=[...el.querySelectorAll('path')].map(e=>new DOMMatrix(getComputedStyle(e).transform).b)
              return m[0]>0 && m[1]<0 && m[2]>m[0]
            }""")
            if os.getenv('SPLASH_CHECK'):
                p.screenshot(path=os.environ['SPLASH_CHECK'],clip=dict(x=90,y=280,width=180,height=180))
        else:
            assert logo.evaluate('el=>el.getAnimations({subtree:true}).length===0')
        p.evaluate('releaseSplash()')
        p.wait_for_selector('#launch',state='detached')
        assert p.locator('.dial').first.is_visible()
        assert p.evaluate("""performance.getEntriesByName('tymline-ready').length===1 &&
          !document.getAnimations().some(a=>a.animationName==='tymline-spin')""")
        if mode=='android':
            assert p.evaluate('window.calls===1')
        assert not errors,errors
        print(mode, 'passed')
        p.close()
    b.close()
