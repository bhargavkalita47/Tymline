// Android WebView updates independently of Android. Install before UI imports.
if(!window.globalThis)window.globalThis=window
function install(target,name,value){
 if(!target[name])Object.defineProperty(target,name,{value,writable:true,configurable:true})
}
install(Array.prototype,'at',function(i){
 i=Math.trunc(Number(i)||0)
 return this[i<0?this.length+i:i]
})
install(Object,'hasOwn',(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key))
install(Object,'fromEntries',entries=>{
 const obj={}
 for(const [key,value] of entries)Object.defineProperty(obj,key,{value,enumerable:true,writable:true,configurable:true})
 return obj
})
install(Array.prototype,'flatMap',function(fn,self){
 const out=[]
 this.forEach((value,i)=>{
  const row=fn.call(self,value,i,this)
  if(Array.isArray(row))row.forEach(x=>out.push(x))
  else out.push(row)
 })
 return out
})
if(!window.ResizeObserver)window.ResizeObserver=class {
 constructor(callback){
  this.nodes=new Set()
  this.update=()=>{if(this.nodes.size)callback(Array.from(this.nodes,target=>({target,contentRect:target.getBoundingClientRect()})),this)}
 }
 observe(node){
  this.nodes.add(node)
  window.addEventListener('resize',this.update)
  requestAnimationFrame(this.update)
 }
 unobserve(node){this.nodes.delete(node);if(!this.nodes.size)this.disconnect()}
 disconnect(){this.nodes.clear();window.removeEventListener('resize',this.update)}
}
for(const type of [window.Path2D,window.CanvasRenderingContext2D]){
 if(type)install(type.prototype,'roundRect',function(x,y,w,h,r=0){
  const radius=Math.max(0,Math.min(w/2,h/2,Number(Array.isArray(r)?r[0]:r)||0))
  if(!radius)return this.rect(x,y,w,h)
  this.moveTo(x+radius,y)
  this.arcTo(x+w,y,x+w,y+h,radius)
  this.arcTo(x+w,y+h,x,y+h,radius)
  this.arcTo(x,y+h,x,y,radius)
  this.arcTo(x,y,x+w,y,radius)
  this.closePath()
 })
}
install(Element.prototype,'getAnimations',()=>[])
install(Element.prototype,'replaceChildren',function(...nodes){
 this.textContent=''
 this.append(...nodes)
})
