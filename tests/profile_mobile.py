"""Compare built single-file releases. Run with the same Chromium and flags for both."""
import os,sys,json,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
setup="""()=>{
 const from=new Date(Date.now()+19800000).toISOString().slice(0,10)
 const state={version:2,log:{},sleep:{},skip:{},prefs:{full:false},notes:[],tasks:[]}
 for(let i=0;i<24;i++)state.tasks.push({id:'r'+i,title:'Daily item '+i,from,time:i*50,len:35,days:[0,1,2,3,4,5,6],color:i%12,major:i%3===0,notes:''})
 for(let i=1;i<=365;i++){
  const day=new Date(Date.parse(from)-i*86400000).toISOString().slice(0,10)
  state.tasks.push({id:'p'+i,from:day,title:'Previous '+i,time:450,len:30,color:3,days:[]})
  state.log[day] = {['p'+i]:1}
  state.notes.push({id:'n'+i,day,title:'Entry '+i,blocks:[{id:'b'+i,text:'One paragraph. '.repeat(22),kind:'text'}]})
 }
 localStorage.setItem('tymline.v1',JSON.stringify(state))
}"""
init="""(()=>{
 window.TymlineFeedback={pulse(){},read(){return null},store(){},reminders(){},recording(){},requestedDay(){return ''},refreshAlerts(){}}
 window.stats={rects:0,style:0,gl:0,blits:0,adds:0,frames:0,shaders:0}
 for(const [obj,fn,id] of [[Element.prototype,'getBoundingClientRect','rects'],[window,'getComputedStyle','style'],[WebGL2RenderingContext.prototype,'drawArrays','gl'],[WebGL2RenderingContext.prototype,'compileShader','shaders'],[CanvasRenderingContext2D.prototype,'drawImage','blits'],[window,'requestAnimationFrame','frames']]){
  const original=obj[fn]
  obj[fn]=function(...args){stats[id]++;return original.apply(this,args)}
 }
 new MutationObserver(batch=>{for(const m of batch)stats.adds+=m.addedNodes.length}).observe(document,{childList:true,subtree:true})
})()"""
def profile(path,b,rate,webgl):
 p=b.new_page(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True,timezone_id='Asia/Kolkata',device_scale_factor=2)
 p.set_default_timeout(20000)
 c=p.context.new_cdp_session(p)
 c.send('Performance.enable')
 c.send('Emulation.setCPUThrottlingRate',{'rate':rate})
 p.add_init_script(init)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 url=Path(path).resolve().as_uri()
 p.goto(url)
 p.evaluate(setup)
 p.reload()
 p.wait_for_selector('main .day')
 p.wait_for_function("!document.getElementById('launch')")
 p.wait_for_timeout(2500 if webgl else 800)
 def metrics():
  return {v['name']:v['value'] for v in c.send('Performance.getMetrics')['metrics']}
 print(path, 'webgl',webgl,'cpu',rate,'initial',p.evaluate("({...stats,nodes:document.querySelectorAll('*').length, ready:document.querySelectorAll('[data-glass-ready]').length,launch:performance.getEntriesByName('tymline-ready')[0]?.startTime})"),flush=True)
 samples={}
 def measure(name,js,delay=500):
  prev=metrics()
  latency=p.evaluate("""async code=>{
   for(const k of Object.keys(stats))stats[k]=0
   const start=performance.now()
   await eval(code)
   await new Promise(requestAnimationFrame)
   await new Promise(requestAnimationFrame)
   return performance.now()-start
  }""",js)
  p.wait_for_timeout(delay)
  after=metrics()
  result={k:round((after[k]-prev[k])*1000,1) for k in ['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration']}
  result.update(p.evaluate("stats"))
  result['twoRAF']=round(latency,1)
  print(name,result,flush=True)
  samples.setdefault(name,[]).append(result)
 measure('idle','',900)
 if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+'/'+Path(path).resolve().parents[1].name+'.png')
 for i in range(int(os.getenv('ROUNDS',3))):
  for j in (() if os.getenv("SCROLL_ONLY") else (1,2,3,0)):measure('tab'+str(j),f"document.querySelectorAll('[role=tab]')[{j}].click()")
  for j in (() if os.getenv("SCROLL_ONLY") else (46,44)):measure('date',f"document.querySelector('.date-strip').children[{j}].click()")
  if not os.getenv("SCROLL_ONLY"):measure('check',"document.querySelector('main .complete-task [role=checkbox]').click()")
  measure('scroll',"""new Promise(done=>{let i=0;const go=()=>{document.querySelector('#root').scrollTop=48*(i<=12?i:24-i);if(++i<25) requestAnimationFrame(go);else done()};go()})""",1150)
 assert not errors,errors
 print('SUMMARY',path,json.dumps({k:{metric:round(statistics.median(s[metric] for s in batch),1) for metric in batch[0]} for k,batch in samples.items()}),flush=True)
 p.close()
if __name__=='__main__':
 webgl=os.getenv('GL','0')=='1'
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox']+(['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if webgl else ['--disable-webgl']))
  for path in sys.argv[1:] or ['dist/index.html']:profile(path,b,int(os.getenv('CPU',4)),webgl)
  b.close()
