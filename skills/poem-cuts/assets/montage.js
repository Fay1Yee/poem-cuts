// Geometry in print pixels. Each source is a contact proof of four different photographs.
// Subject numbers 0..3 are private photographs, 4..7 are bookbinding and pigment stocks.
const arrangements=[
 [[4,945,187,383,1574,-1],[4,165,575,244,1135,1],[6,379,290,450,1480,2],
 [3,501,365,559,1245,-1,'torn'],[0,90,181,439,712,-2,'tear',0],
 [1,576,236,303,1304,1,'torn',1],[2,910,685,354,684,-2,'tear',2],
 [5,12,1042,535,508,6,'sun']],
 // Wide surf across the fold, envelope below the tide line.
 [[3,330,243,958,1070,-2],[6,92,518,1194,774,2],
 [1,204,945,793,540,4,'tear',0],[0,39,337,1162,747,-1,'tear',1],
 [2,648,1104,653,543,-7,'tear',2],[5,113,1037,611,52,-2]],
 // A tall bridge on the left, an interrupted column on the right.
 [[6,216,171,460,1544,-3],[3,754,508,439,1218,4],
 [0,83,121,600,1292,1,'tear',2],[1,651,741,652,681,-5,'tear',1],
 [4,495,282,89,875,-2],[2,205,1176,585,557,7,'tear',0]],
 // Portrait mounted on an offset mat with a diagonal foot.
 [[3,134,296,1162,1227,5],[6,257,206,878,1205,-6],
 [0,330,96,778,1041,2,'tear',2],[1,72,796,408,812,-6,'tear',0],
 [2,456,1126,854,560,-9,'tear',1],[5,974,970,66,774,10]],
 // Adjacent strips share a cut. Every pixel belongs to at most one material.
 [[0,98,167,323,1120,0,'strip',0],[3,421,263,98,1517,0,'strip'],
 [1,519,371,258,1311,0,'strip',1],[6,777,212,139,1540,0,'strip'],
 [2,916,286,322,1314,0,'strip',2],[4,1238,148,96,1616,0,'strip']]
]
function buildArt(doc,stock,style,focus=-1,direct=false){
 const page=document.createElement('canvas')
 page.width=1440;page.height=1920
 const ctx=page.getContext('2d')
 const salt=(doc.src||'').split('/').pop().split('').reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0)
 ctx.fillStyle='#fffefb';ctx.fillRect(0,0,1440,1920)
 for(let [idx,x,y,w,h,turn,mask,source] of arrangements[style]){
  ctx.save()
  ctx.translate(x+w/2,y+h/2);ctx.rotate(turn*Math.PI/180);ctx.translate(-w/2,-h/2)
  const im=idx<4?doc:stock, a=im.width/2,b=im.height/2
  const u=a*(idx%2)+a*.022,v=b*(idx%4>>1)+b*.022
  const seed=(idx+1)*271+x+y+style*173+salt
  const [edge,print]=mask==='strip'?stripCuts(x,y,w,h,salt):torn(w,h,mask,seed)
  ctx.save()
  ctx.shadowColor=mask==='strip'?'transparent':'#1d160c55';ctx.shadowBlur=6;ctx.shadowOffsetY=4
  ctx.fillStyle='#f4eee1';ctx.fill(edge)
  ctx.restore()
  ctx.clip(edge);ctx.clip(print)
  const cropW=a*.956,cropH=b*.956,zoom=Math.max(w/cropW,h/cropH)
  const sw=w/zoom,sh=h/zoom
  if(mask==='strip'){
   const focusX=[.64,.38,.49,.52][idx]??.5
   ctx.drawImage(im,u+(cropW-sw)*focusX,v+(idx===3?.14*cropH:(cropH-sh)*.5),sw,idx===3?.72*cropH:sh,-16,-16,w+32,h+32)
  }else ctx.drawImage(im,u+(cropW-sw)*.5,v+(cropH-sh)*.5,sw,sh,0,0,w,h)
  ctx.lineJoin='round'
  ctx.strokeStyle='#efdfc666';ctx.lineWidth=1.6;ctx.stroke(print)
  if(direct||style===3||style===4)source=idx
  if(focus>=0&&source!==focus){ctx.fillStyle='#0b0b15a0';ctx.fillRect(0,0,w,h)}
  ctx.restore()
 }
 return page
}

// Midpoint displacement at several scales. Stable across drag, focus and export.
function torn(w,h,shape,seed,small=false){
 let state=seed|0
 const noise=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/2147483648-1)
 const pts=[],path=new Path2D(),print=new Path2D()
 if(shape==='sun'||shape==='flower'){
  const n=shape==='sun'?15:9
  for(let i=0;i<2*n;i++){
   const t=i*Math.PI/n-.2,r=shape==='sun'?(i%2?.22:.8+.2*Math.sin(i*7.1)):(i%2?.61:.94)
   pts.push([w/2+w*.49*r*Math.cos(t),h/2+h*.49*r*Math.sin(t)])
  }
 }else if(shape==='round'||shape==='crescent'){
  const arc=(cx,r,start,end)=>{for(let i=0;i<=60;i++){let a=start+(end-start)*i/60;pts.push([w*(cx+r*Math.cos(a)),h*(.5+r*Math.sin(a))])}}
  if(shape==='round')arc(.5,.48,0,Math.PI*2)
  else{arc(.5,.48,1.04,2*Math.PI-1.04);arc(.74,.414,-Math.PI/2,-1.5*Math.PI)}
 }else{
  const d=small?2:12
  pts.push([d,d],[w-d,d],[w-d,h-d],[d,h-d])
 }
 const rect=pts.length===4
 const heavy=seed%4,chip=.16+.6*(noise()+1)/2
 const reach=.055+.25*(noise()+1)/2
 const magnitude=(seed%5<2?.018:.105)*Math.min(w,h,560)*(.72+.27*noise())
 let rough,side
 function split(x,y,u,v){
  const dx=u-x,dy=v-y,l=Math.hypot(dx,dy)
  if(l<1.9){
   let a=u,b=v,depth=0
   if(rect&&!small){
    const t=side%2?v/h:u/w
    const z=(t-chip)/reach
    const shelf=Math.max(0,Math.min(1,(z+1)*1.25,(1-z)*7))
    const bite=side===heavy?magnitude*shelf*(.72+.2*Math.sin(t*43)+.06*Math.sin(t*139)+noise()*.045):0
    const dist=side===0?v:side===1?w-u:side===2?h-v:u
    const shift=Math.max(2-dist,bite)
    depth=.4+rough*(1+1.35*noise()+1.7*Math.sin(t*31+seed)+.8*Math.cos(t*119))+bite*.16
    depth=Math.max(.25,depth)
    const nx=[0,-1,0,1][side],ny=[1,0,-1,0][side]
    a+=nx*shift;b+=ny*shift
    path.lineTo(a,b);print.lineTo(a+nx*depth,b+ny*depth)
   }else{
    path.lineTo(a,b);print.lineTo(a+.9,b+1.5)
   }
   return
  }
  const amplitude=small?Math.min(1.9,.37*l**.47):Math.min(7,.54*l**.62)
  const offset=noise()*amplitude*rough/l
  const a=(x+u)*.5+dy*offset,b=(y+v)*.5-dx*offset
  split(x,y,a,b);split(a,b,u,v)
 }
 path.moveTo(...pts[0]);print.moveTo(...pts[0])
 pts.forEach((pt,i)=>{
  side=i
  rough=rect?(small?[.45,1.32,.7,1.05][(seed+i)%4]:[1.95,.18,.77,.32][(i-heavy+4)%4]):.26+.42*(noise()+1)
  split(...pt,...pts[(i+1)%pts.length])
 })
 path.closePath();print.closePath()
 return [path,print]
}
const scraps=new Map()
function strip(ctx,w,h,id){
 const key=[w,h,id].join('/')
 if(!scraps.has(key)){
  if(scraps.size>180)scraps.clear()
  scraps.set(key,torn(w,h,null,119+id*12345,true)[0])
 }
 const edge=scraps.get(key)
 ctx.save();ctx.shadowColor='#241c1544';ctx.shadowBlur=3;ctx.shadowOffsetY=2
 ctx.fill(edge);ctx.shadowColor='transparent';ctx.strokeStyle='#eee6d8bd';ctx.lineWidth=1.25;ctx.stroke(edge);ctx.restore()
}

function stripCuts(x,y,w,h,salt){
 const grain=(a,b)=>{const v=Math.sin(a*12.9898+b*78.233+salt%9781)*43758.5453;return v-Math.floor(v)}
 function seam(a,b){
  const t=b*.009+a
  const jag=.5+.5*Math.sin(t*.79)
  return (a%5===1?1:.38)*(4*Math.sin(t)+jag*(6*Math.sin(t*3)+3*Math.sin(t*14)+7*(grain(a,b)-.5)))
 }
 function contour(inner){
  const p=new Path2D()
  const top=(i,j)=>j+3*Math.sin(i*.028+j)+4*(grain(i,j)-.5)
  for(let i=0;i<=w;i++)p.lineTo(i+seam(x+i,y)*(i===0||i===w),top(i,0)+inner)
  for(let i=0;i<=h;i++)p.lineTo(w+seam(x+w,y+i)-inner*(.7+grain(i,x)),i)
  for(let i=w;i>=0;i--)p.lineTo(i+seam(x+i,y+h)*(i===0||i===w),top(i,h)-inner)
  for(let i=h;i>=0;i--)p.lineTo(seam(x,y+i)+inner*(.6+grain(x,i)+Math.max(0,Math.sin(i*.019+x))*3),i)
  p.closePath();return p
 }
 return [contour(0),contour(1)]
}
