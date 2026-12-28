const $=id=>document.getElementById(id),el=(tag,t)=>{let x=document.createElement(tag);x.textContent=t;return x}
const c=document.querySelector('canvas'),g=c.getContext('2d'),fan=[...$('fan').children],box=$('box'),inside=$('inside')
const wait=n=>new Promise(r=>setTimeout(r,n)),get=async path=>(await fetch(path)).json()
let year=+new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}).slice(0,4),maxYear=year,list=[],card,im,variant=0,seen=[],synced=false,shifts=[],boxes=[],held,selected=-1,working=false
const label=()=>year==='paste'?'手贴':String(year)
const subtitle=()=>year==='paste'?'手贴诗集  /  粘贴划线':'微信读书  /  年度划线'
const url=file=>year+'-'+file,title=a=>a.rows[0].map(w=>w[0]).join('')
function screen(id){for(const x of ['home','view','pending'])$(x).hidden=x!==id;window.scrollTo(0,0)}
function modal(t){inside.replaceChildren(el('h2',t));if(!box.open){box.showModal();play(motion(box,fadeIn,245))}}
$('close').onclick=()=>box.close()
function button(t,fn){let b=el('button',t);b.onclick=fn;inside.append(b);return b}
async function refresh(){
 cache.clear();rawAssets.clear();composite.clear();
 const data=await get('year-'+year);list=data.cards;maxYear=data.now;synced=data.synced
 $('yr').textContent=label()+' '
 $('start').classList.toggle('connect',!list.length&&!synced);$('start').textContent=list.length?'抽一首':synced?'拼一首':'粘贴划线'
 $('intro').textContent=subtitle()
 await deal()
}
let deck=[]
async function deal(){
 $('fan').classList.toggle('empty',!list.length)
 deck=list.slice()
 for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 await Promise.all(fan.map(async(b,i)=>{
  b.style.removeProperty('--art')
  if(list.length)b.style.setProperty('--art','url("'+await thumb(deck[i%deck.length])+'")')
 }))
}
async function openBook(id){
 if(working||tracking)return
 year=id;seen=[];box.close();await refresh();screen('home')
}
function paste(value=''){
 modal('粘贴划线')
 const hint=el('p','一条一行，建议十来条。可在每组前写《书名》，也可以直接贴微信读书带 ◆ 的摘录。')
 const input=el('textarea','')
 input.placeholder='《第一本书》\n风吹进了空空的车站。\n一只鸟在候车。\n《第二本书》\n海水刚刚漫过鞋尖。'
 input.setAttribute('aria-label','粘贴划线')
 input.spellcheck=false;input.autocomplete='off';input.value=value
 const msg=el('small','核对时仅在本机处理，无需微信读书授权。')
 msg.setAttribute('role','status')
 inside.append(hint,input,msg)
 const check=button('核对划线',async()=>{
  const text=input.value
  check.disabled=true
  try{
   const res=await fetch('preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})})
   if(!res.ok)throw Error(res.status===413?'一次最多粘贴 30000 个字。':'无法核对，请重新打开应用。')
   const {notes,error}=await res.json()
   if(!box.open||!inside.contains(input)||text!==input.value)return
   if(error){msg.textContent=error;msg.className='warning';return}
   modal('核对划线 · '+notes.length+' 条')
   const list=el('div','');list.className='extracts'
   let previous
   for(const n of notes){
    if(previous!==n.title)list.append(el('strong',n.title?'《'+n.title+'》':'未标书名'))
    previous=n.title;list.append(el('p',n.markText))
   }
   inside.append(list)
   if(text.split(/\r?\n/).some(x=>x.trim().startsWith('◆')))inside.append(el('small','检测到 ◆，仅采用带 ◆ 的摘录。请检查有无遗漏。'))
   inside.append(el('p','生成会将候选短句和近期诗题交给 Codex，消耗个人 AI 额度。原文保存在本机。新划线会替换上次手贴的划线和未完成的草稿，已完成的卡片和年度诗集会保留。'))
   button('剪一首诗',()=>{year='paste';seen=[];run('paste','',undefined,text)}).className='dark'
   button('返回修改',()=>paste(text)).className='alternate'
  }catch(e){msg.textContent=e.message;msg.className='warning'}
  finally{check.disabled=false}
 })
 check.className='dark'
 button('同步微信读书',wechat).className='alternate'
 button('打开已有诗集',settings).className='entry'
}
function settings(){
 modal('划线与诗集')
 button('粘贴新的划线',()=>paste()).className='dark'
 button('打开手贴诗集',()=>openBook('paste')).className='entry'
 button('年度诗集与微信读书同步',wechat).className='entry'
}
function wechat(){
 modal('我的微信读书')
 const s=el('select','')
 for(let i=maxYear;i>=2010;i--)s.add(new Option(i+' 年',i,false,i===(year==='paste'?maxYear:year)))
 inside.append(s)
 button('打开这一年的诗集',()=>openBook(+s.value))
 inside.append(el('p','同步将通过微信读书 Skill 读取所选年份的划线。划线保存在本机，候选短句和近期诗题交给 Codex，绘图只使用提炼的意象。'))
 const a=el('a','获取微信读书授权 ↗');a.href='https://weread.qq.com/r/weread-skills';a.target='_blank';a.rel='noreferrer';inside.append(a)
 const key=el('input','');key.type='password';key.autocomplete='off';key.placeholder='个人授权密钥（已配置可留空）';inside.append(key)
 button('同步并开始',()=>{year=+s.value;seen=[];let k=key.value;key.value='';run('sync',k)}).className='dark'
 inside.append(el('small','新作品需要已登录的 Codex 和生图能力。密钥仅用于本次连接。'))
}
$('settings').onclick=()=>tracking?run():settings()
let tracking=false,folded=false
$('fold').onclick=()=>{folded=true;screen('home');$('intro').textContent='制作中 · 点这里查看'}
$('intro').onclick=()=>{if(tracking)run();else settings()}
async function run(action,key='',repaint,text){
 if(working)return
 folded=false;box.close();screen('pending')
 if(tracking)return
 tracking=true
 const draft=$('draft')
 draft.hidden=true;$('stage').textContent='正在准备纸片'
 try{
 if(action){
  const res=await fetch('job',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({year,action,key,repaint,text})})
  if(!res.ok&&res.status!==409)throw Error('未能启动，请重新打开应用。')
 }
 let s
 do{
  s=await get('status')
  if(s.activeYear)year=s.activeYear
  $('stage').textContent=s.stage||'正在收好纸片'
  if(s.preview?.length&&draft.hidden){
   draft.replaceChildren(...s.preview.map((t,i)=>el(i?'div':'strong',t)))
   draft.hidden=false
  }
  if(s.busy)await wait(draft.hidden?180:1000)
 }while(s.busy)
 while(working)await wait(100)
 await refresh();if(s.error)throw Error(s.error)
 if(folded){$('intro').textContent=s.new?'诗卡已完成 · 在诗集里查看':subtitle();return}
 screen('home');if(s.new){let n=list.find(a=>a.id===s.new);working=true;try{await reveal(n,n.arts.length-1)}finally{working=false}}
 }catch(e){
 screen('home');modal(draft.hidden?'暂时没能完成':'诗稿已保留，配图未完成')
 if(!draft.hidden)inside.append(el('p',draft.innerText||[...draft.children].map(x=>x.textContent).join(' / ')))
 inside.append(el('p',e.message))
 if(year==='paste'){
  if(synced)button('再试一次',()=>run('draw')).className='dark'
  button('修改划线',()=>paste(text)).className='alternate'
 }else button('检查连接',wechat)
 }finally{tracking=false}
}
function render(){

 const flat=card.rows.flat()
 let active=card.ids.findIndex(id=>flat[id][0]===flat[selected]?.[0])
 const file=card.arts[variant]
 if(active>=0&&card.proofs?.[file]!=null){
  const key='focus'+file+active+variant
  if(!composite.has(key))composite.set(key,buildArt(rawAssets.get(file),rawAssets.get('ink.jpg'),layout(card,variant),active,card.layouts?.[file]!=null))
  g.drawImage(composite.get(key),0,0)
 }else g.drawImage(im,0,0,1440,1920)
 if(active>=0&&card.proofs?.[file]==null){
 const stops=card.stops||[0,.333,.667,1];g.fillStyle='rgba(16,22,25,.51)';g.fillRect(0,0,stops[active]*1440,1920);g.fillRect(stops[active+1]*1440,0,1440,1920)
 }
 boxes=[]
 card.rows.forEach((row,i)=>{
 const n=card.rows.length-1,style=layout(card,variant)||0
 const beats=[[],[0],[0,1],[0,.24,1],[0,.16,.72,1],[0,.14,.49,.79,1],[0,.13,.42,.56,.86,1]]
 const k=beats[n]?.[i-1]??(i-1)/Math.max(1,n-1)
 const offsets=[[140,155,566,586,768,879],[760,652,478,272,140,176],[593,604,689,635,648,862],[138,118,205,260,386,436],[142,124,422,552,792,874]][style]
 g.font=(style===4?(i?52:63):(i?60:72))+'px "Songti SC",STSong,serif'
 // Print a whole line on one scrap. Word boundaries are only for source lookup.
 const text=row.map(w=>w[0]).join('')
 const natural=g.measureText(text).width||1
 const pad=17,scale=Math.min(1,1186/natural),width=natural*scale+pad*2
 const height=style===4?(i?73:95):(i?84:106)
 const start=offsets[Math.round(k*5)]+(i%2?0:34)
 const top=[485,458,405,477,516][style],base=[1595,1420,1570,1520,1440][style]
 const [left,y]=shifts[i]||[Math.min(1320-width,i?start:[125,895,612,136,150][style]),
                            i?top+(base-top)*k:[222,183,167,290,247][style]]
 const line={index:i,left,y,width,height}
 g.save()
 g.translate(left,y)
 g.fillStyle=i?'#fffef8':'#181922'
 strip(g,width,height,i)
 g.scale(scale,1)
 g.translate(pad/scale,0)
 let prefix='',cursor=0
 row.forEach((w,j)=>{
  prefix+=w[0]
  const end=j===row.length-1?natural:g.measureText(prefix).width
  const x0=j?pad+cursor*scale:0
  const x1=j===row.length-1?width:pad+end*scale
  if(boxes.length===selected){
   g.fillStyle=i?'#ffe5a3':'#685331'
   g.fillRect(cursor,8,end-cursor,height-16)
  }
  boxes.push({X:left+x0,Y:y,W:x1-x0,H:height,w,line})
  cursor=end
 })
 g.fillStyle=i?'#151513':'#fff8ea'
 g.textAlign='left';g.textBaseline='middle'
 g.fillText(text,0,height/2+3)
 g.restore()
 })
}
function info(i=-1){
 selected=i;render()
 let s=$('source');s.replaceChildren()
 if(i<0){s.textContent='点短句看出处，拖动整行';return}
 let [word,book,date,text]=boxes[i].w,index=card.ids.findIndex(k=>boxes[k].w[0]===word)
 let b=el('b','「'+word+'」  '+(index<0?'':'  '+card.scenes[index]))
 const source=book?'《'+book+'》':'未标书名'
 let a=el('button',source+'  ↗');a.onclick=()=>{modal(source);inside.append(el('small',date||'手动粘贴'),el('p',text))}
 s.append(b,a);play(motion(s,[{opacity:.3,transform:"translateY(4px)"},{opacity:1,transform:"none"}],200))
}
const paper=c.parentElement
const ease='cubic-bezier(.22,.7,.18,1)'
function motion(node,frames,duration,delay=0){
 const effect=node.animate(frames,{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:duration,delay,easing:ease,fill:'both'})
 return effect
}
const fadeIn = [{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0px)'}]
async function play(...effects){
 try{await Promise.all(effects.map(e=>e.finished))}finally{effects.forEach(e=>e.cancel())}
}
const cache=new Map(),rawAssets=new Map(),composite=new Map()
function layout(item,v){
 const style=item.proofs?.[item.arts[v]]
 if(v&&item.arts[0]===item.arts[v])return 3
 if(item.layouts?.[item.arts[v]]!=null)return item.layouts[item.arts[v]]
 if(style===0&&item.rows.length<=5)return 4
 return style===1&&item.rows.length>6?3:style
}
async function art(item,v=0){
 const file=item.arts[v]
 if(item.proofs?.[file]==null)return imageOf(file)
 const key=file+'-'+layout(item,v)
 if(!composite.has(key)){
  const [doc,stock]=await Promise.all([imageOf(file),imageOf('ink.jpg')])
  if(!composite.has(key))composite.set(key,buildArt(doc,stock,layout(item,v)))
 }
 return composite.get(key)
}
async function thumb(item){
 const preview=document.createElement('canvas');preview.width=540;preview.height=720
 preview.getContext('2d').drawImage(await art(item),0,0,540,720)
 return preview.toDataURL('image/jpeg',.95)
}
async function imageOf(file){

 if(!cache.has(file)){
  const img=new Image();img.src=file==='ink.jpg'?file:url(file)
  cache.set(file,img.decode().then(()=>{rawAssets.set(file,img);return img}))
 }
 return cache.get(file)
}
async function reveal(item,v=0,origin=null){
 let image=composite.get(item.arts[v]+'-'+layout(item,v))||await art(item,v)
 const inView=!$('view').hidden
 const same=inView&&card?.id===item.id
 const ghost=inView?document.createElement('canvas'):null
 if(ghost){
  ghost.width=c.width;ghost.height=c.height
  ghost.getContext('2d').drawImage(c,0,0)
  ghost.style.cssText='position:absolute;inset:0;z-index:3;pointer-events:none'
  paper.append(ghost)
 }
 if(card?.id!==item.id)shifts=[]
 card=item;variant=v;im=image;if(!seen.includes(item.id))seen.push(item.id)
 $('mark').textContent=label()+'　/　拾得诗'
 info();screen('view')
 const anim=[]
 if(origin){
  $('home').hidden=false
  $('home').classList.add('leaving')
  const r=origin.getBoundingClientRect(),dest=paper.getBoundingClientRect()
  const dx=r.left+r.width/2-dest.left-dest.width/2,dy=r.top+r.height/2-dest.top-dest.height/2
  const from='translate('+dx+'px,'+dy+'px) rotate('+getComputedStyle(origin).getPropertyValue('--a')+') scale('+origin.offsetWidth/dest.width+')'
  const top=document.createElement('canvas');top.width=1440;top.height=1920;top.getContext('2d').drawImage(im,0,0,1440,1920)
  top.style.cssText='position:absolute;inset:0;pointer-events:none'
  paper.append(top)
  origin.style.visibility='hidden'
  const group=[$('start'),...fan.filter(x=>x!==origin),document.querySelector('.lining'),document.querySelector('.jacket')]
  anim.push(motion(paper,[{transform:from},{transform:'translateY(-7%) rotate(-3deg) scale(.83)',offset:.53},{transform:'translateY(0) rotate(0) scale(1)'}],940),motion(top,[{opacity:1},{opacity:0}],380,490))
  for(const part of group){
   const tab=part.id==='start'
   anim.push(motion(part,[{translate:'0 0',opacity:1},{translate:tab?'0 -50px':'0 32vh',opacity:0}],tab?260:660))
  }
  for(const k of ['header','#source','nav'])anim.push(motion(document.querySelector('#view '+k),fadeIn,340,560))
  try{await play(...anim)}finally{origin.style.visibility='';$('home').hidden=true;$('home').classList.remove('leaving');top.remove()}
  return
 }else if(!inView){
  anim.push(motion(paper,[{opacity:.25,transform:'perspective(1250px) translateY(6%) rotateY(-68deg) rotateZ(-3deg) scale(.74)'},{opacity:1,offset:.52,transform:'perspective(1250px) translateY(0) rotateY(-7deg) rotateZ(1deg) scale(.98)'},{opacity:1,transform:'perspective(1250px) translateY(0) rotateY(0) rotateZ(0) scale(1)'}],640))
  for(let selector of ['header','#source','nav'])anim.push(motion(document.querySelector('#view '+selector),fadeIn,390,160))
 }else if(same){
  anim.push(motion(ghost,[{opacity:1},{opacity:0}],560))
 }else{
  anim.push(motion(ghost,[{transform:'translate(0) rotate(0)',opacity:1},{transform:'translate(-106%,6%) rotate(-13deg)',opacity:0}],560),
  motion(c,[{transform:'translate(22%,3%) rotate(5deg) scale(.92)',opacity:.36},{transform:'translate(0) rotate(0) scale(1)',opacity:1}],630),
  motion($('mark'),fadeIn,380,80))
 }
 try{await play(...anim)}finally{ghost?.remove()}
}
async function draw(b){
 if(working)return
 if(!list.length)return synced?run('draw'):paste()
 if(!b&&list.length===1&&seen.length)return run('draw')
 let pool=list.filter(a=>!seen.includes(a.id))
 if(!pool.length){seen=card?[card.id]:[];pool=list.filter(a=>!seen.includes(a.id))}
 let pick=b?deck[fan.indexOf(b)%deck.length]:pool[Math.floor(Math.random()*pool.length)]
 working=true
 try{
  await art(pick)
  await reveal(pick,0,b)
 }catch(e){modal('图片暂时未能打开');inside.append(el('p','请重新打开诗集再试。'))}
 finally{working=false}
}
fan.forEach(b=>b.onclick=()=>draw(b));$('start').onclick=()=>draw(fan[1]);$('next').onclick=()=>draw()
$('homeBtn').onclick=async()=>{if(working)return;seen=[];await deal();screen('home');play(motion($('home'),fadeIn,420))}
for(const item of [...fan,$('start')]){
 let y0=null
 item.onpointerdown=e=>{if(working)return;y0=e.clientY;item.setPointerCapture(e.pointerId)}
 item.onpointermove=e=>{if(y0==null)return;let dy=Math.min(0,Math.max(-85,e.clientY-y0));(item===$('start')?fan[1]:item).style.translate='0 '+dy+'px';if(item===$('start'))item.style.translate='0 '+dy+'px'}
 item.onpointerup=item.onpointercancel=e=>{item.style.translate='';fan[1].style.translate='';y0=null}
}
$('options').onclick=()=>{
 if(working)return
 modal('编辑与创作')
 const option=(label,fn)=>button(label,()=>{box.close();fn()}).className='entry'
 if(card.arts.length>1)option('切换拼贴',()=>reveal(card,(variant+1)%card.arts.length))
 option('按原句重新配图',()=>run('paint','',card.id))
 option('AI 写一首新诗',()=>run('draw'))
 if(shifts.length)option('还原诗行位置',()=>{shifts=[];info()})
}
$('shelf').onclick=()=>{
 modal(label()+' · 我的诗集')
 if(!list.length)inside.append(el('p','这本诗集还是空的。'))
 list.forEach(a=>{let b=button(title(a),()=>{box.close();reveal(a)});b.className='entry';let img=new Image();thumb(a).then(src=>img.src=src);b.prepend(img)})
 if(synced)button('＋ 写一首新诗',()=>run('draw')).className='entry'
 button('粘贴新的划线',()=>paste()).className='entry'
 button(year==='paste'?'打开年度诗集':'打开手贴诗集',year==='paste'?wechat:()=>openBook('paste')).className='entry'
}
const pos=e=>{let r=c.getBoundingClientRect();return [(e.clientX-r.left)*1440/r.width,(e.clientY-r.top)*1920/r.height]}
c.onpointerdown=e=>{
 if(held)return
 const [x,y]=pos(e)
 for(let i=boxes.length-1;i>=0;i--){
  const {X,Y,W,H,line}=boxes[i]
  if(x<X||x>=X+W||y<Y-10||y>=Y+H+10)continue
  held={line,x,y,i,pointer:e.pointerId}
  c.setPointerCapture(e.pointerId)
  return
 }
 info()
}
c.onpointermove=e=>{
 if(!held||held.pointer!==e.pointerId)return
 const [x,y]=pos(e),{line}=held
 const dx=x-held.x,dy=y-held.y
 if(!held.drag&&Math.hypot(dx,dy)<13)return
 held.drag=true
 shifts[line.index]=[Math.max(20,Math.min(1420-line.width,line.left+dx)),
                     Math.max(20,Math.min(1900-line.height,line.y+dy))]
 if(selected!==-1)info();else render()
}
c.onpointerup=e=>{
 if(held?.pointer!==e.pointerId)return
 const {i,drag}=held
 held=null
 if(!drag)info(selected===i?-1:i)
}
c.onpointercancel=c.onlostpointercapture=e=>{if(held?.pointer===e.pointerId)held=null}

$('save').onclick=()=>{
 info();let a=el('a','下载 PNG　↓');a.download=title(card)+'.png';a.href=c.toDataURL()
 modal('保存诗卡');let img=new Image();img.src=a.href;inside.append(img,a)
}
async function init(){
 const status=await get('status')
 if(status.busy){await run();return}
 if((await get('year-paste')).synced && !(await get('year-'+year)).synced)year='paste'
 await refresh()
}
init()
