// Keep vertical scrolling native. Only take over a drag that starts horizontally.
function bindHorizonTouch(view){
 if(!view||view.dataset.bound)return;
 view.dataset.bound='1';
 let drag=null,frame=0,ignoreUntil=0,finishSlide=null;
 // Some browsers stop combining touch-action at the inner scroll container.
 for(const trio of view.querySelectorAll('.horizon-trio'))trio.style.touchAction='pan-y pinch-zoom';
 const width=()=>view.clientWidth;
 const clamp=x=>Math.min(view.scrollWidth-width(),Math.max(0,x));
 function settle(index){
  cancelAnimationFrame(frame);
  const start=view.scrollLeft,end=clamp(index*width()),delta=end-start;
  const time=performance.now(),duration=Math.min(300,165+Math.abs(delta)*.43);
  function finish(){
    cancelAnimationFrame(frame);
    view.scrollLeft=clamp(index*width());
    view.classList.remove('paging');
    frame=0;
    finishSlide=null;
  }
  if(Math.abs(delta)<1||matchMedia('(prefers-reduced-motion:reduce)').matches){finish();return}
  finishSlide=finish;
  function step(now){
   if(!view.isConnected)return;
   const p=Math.max(0,(now-time)/duration);
   if(p>=1){finish();return}
   view.scrollLeft=start+delta*(1-(1-p)**3);
   frame=requestAnimationFrame(step);
  }
  frame=requestAnimationFrame(step);
 }
 function release(cancel=false){
  const g=drag;drag=null;
  if(!g||g.axis!=='x')return;
  const dx=g.x-g.last;
  const flick=Math.abs(g.speed)>.38&&performance.now()-g.time<110&&Math.abs(dx)>14;
  const turn=!cancel&&(Math.abs(dx)>width()*.22||flick);
  ignoreUntil=performance.now()+380;
  settle(g.index+(turn?Math.sign(dx):0));
 }
 view.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){release(true);return}
  const t=e.touches[0];
  // A second flick starts from the last committed trio even if its animation
  // is still running. A vertical drag must not keep that animation moving.
  if(finishSlide){
   finishSlide();
   ignoreUntil=performance.now()+380;
  }else ignoreUntil=0;
  drag={x:t.clientX,y:t.clientY,last:t.clientX,time:performance.now(),speed:0,
        index:Math.round(view.scrollLeft/width()),axis:null};
 },{passive:true});
 view.addEventListener('touchmove',e=>{
  if(!drag||e.touches.length!==1)return;
  const t=e.touches[0],dx=drag.x-t.clientX,dy=drag.y-t.clientY;
  if(!drag.axis){
   if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
   if(Math.abs(dy)>=Math.abs(dx)){drag=null;return}
   if(!e.cancelable){drag=null;return}
   drag.axis='x';
   cancelAnimationFrame(frame);
   view.classList.add('paging');
   drag.start=view.scrollLeft;
  }
  if(e.cancelable)e.preventDefault();
  const now=performance.now();
  drag.speed=(drag.last-t.clientX)/Math.max(1,now-drag.time);
  drag.last=t.clientX;
  drag.time=now;
  const w=width(),base=drag.index*w;
  view.scrollLeft=clamp(Math.max(base-w,Math.min(base+w,drag.start+dx)));
 },{passive:false});
 view.addEventListener('touchend',()=>release(),{passive:true});
 view.addEventListener('touchcancel',()=>release(true),{passive:true});
 view.addEventListener('click',e=>{
  if(e.detail&&performance.now()<ignoreUntil){e.preventDefault();e.stopPropagation()}
 },true);
}
