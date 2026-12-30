export function mount(root,initial,request,model,reload){
 const $=(s)=>root.querySelector(s), layout=$('.rp-layout'),tree=$('.rp-tree'),screen=$('.rp-screen'),layer=$('.rp-layer'),search=$('.rp-find input'),note=$('.rp-notice')
 const nl=String.fromCharCode(10)
 const paths={
  plus:'M5 12h14M12 5v14',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  sidebar:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM9 4v16',
  next:'m9 5 7 7-7 7',down:'m6 9 6 6 6-6',
  doc:'M6 2.5h7l5.5 5.4v12A1.6 1.6 0 0 1 17 21.5H6A1.6 1.6 0 0 1 4.4 20V4A1.6 1.6 0 0 1 6 2.5ZM13 2.5V8h5.5M8 12h7m-7 4h5',
  newfile:'M6 2.5h7l5.5 5.4v12A1.6 1.6 0 0 1 17 21.5H6A1.6 1.6 0 0 1 4.4 20V4A1.6 1.6 0 0 1 6 2.5ZM13 2.5V8h5.5M8 14h7m-3.5-3.5v7',
  folderopen:'M2 18.4V6q0-2 2-2h5l2.5 3H18q2 0 2 2v2M2 18.4Q2 20 4 20h14q1.3 0 1.8-1.4l2.4-6.4q.4-1.2-.9-1.2H7q-1.2 0-1.7 1L2 19',
  transfer:'M10 20H4q-2 0-2-2V6q0-2 2-2h5l2.5 3H19q2 0 2 2v2M12 16h10m-4-4 4 4-4 4',
  sliders:'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  priorityHigh:'M5 11 12 5l7 6M5 19l7-6 7 6',
  priorityNormal:'M5 8.5h14M5 15.5h14',
  priorityLow:'M5 5l7 6 7-6M5 13l7 6 7-6',
  edit:'M4 16 16 4q1.7-1.7 3.4 0l.6.6q1.7 1.7 0 3.4L8 20l-5 1zM14 6l4 4',
  eye:'M2 12Q12-3.5 22 12 12 27.5 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  saved:'M12 3H5Q3 3 3 5v14q0 2 2 2h14q2 0 2-2v-7M9 12 18.5 2.5l3 3L12 15l-4 1z',
  check:'m4 12 5 5L20 6',x:'M6 6l12 12M6 18 18 6',back:'M20 12H4m7-7-7 7 7 7',
  space:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 10h18M9 10v10',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 9 0 1 1-8 0 4 9 0 1 1 8 0M3 12h18',
  time:'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2',
  folder:'M3 6a2 2 0 0 1 2-2h5l2.5 3H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  folderadd:'M3 6a2 2 0 0 1 2-2h5l2.5 3H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10v7M8.5 13.5h7',
  sync:'M3 7h17m-5-5 5 5-5 5m6 5H4m5-5-5 5 5 5',pulse:'M2 12h5l3-8 4 16 3-8h5',
  remove:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',undo:'M3 9h12a5.5 5.5 0 0 1 0 11H9M8 4 3 9l5 5',
  up:'M12 20V4M5 11l7-7 7 7',lower:'M12 4v16m-7-7 7 7 7-7'
 }
 const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="fx-ico-'+k+'"><path d="'+paths[k]+'"/></svg>'
 root.querySelectorAll('[data-ico]').forEach(i=>i.innerHTML=icon(i.dataset.ico))
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const button=(action,text,cls='',extra='')=>'<button type="button" class="cursor-interaction '+cls+'" data-act="'+action+'" '+extra+'>'+text+'</button>'
 const ib=(a,ic,t)=>button(a,icon(ic),'rp-icon','aria-label="'+esc(t)+'" title="'+esc(t)+'"')
 const switcher=(id,text,on,aria)=>'<label class="rp-switch cursor-interaction"><span>'+text+'</span><input class="cursor-interaction" data-flag="'+id+'" type="checkbox" role="switch" aria-label="'+esc(aria)+'" '+(on?'checked':'')+'></label>'
 const mark=p=>icon(['priorityHigh','priorityNormal','priorityLow'][p])
 const levels=['高','普通','低']
 let {groups,rules,history,next,histID,lost}=initial.state
 Object.assign(paths,{
  paused:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9.4 8.5v7m5.2-7v7',
  star:'M12 2.5l3.1 6.2 6.8 1-4.9 4.8 1.2 6.8-6.2-3.2-6.2 3.2L7 14.5 2.1 9.7l6.8-1z',
  warn:'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3zM12 9v5m0 3v.1',
  alert:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v6m0 4v.1',
  clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6v6l4 2',
  upload:'M12 16V3M7 8l5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  download:'M12 3v13M7 11l5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  layers:'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
  checkcircle:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7.5 12l3 3 6-6',
  lock:'M5 10h14q1 0 1 1v9q0 1-1 1H5q-1 0-1-1v-9q0-1 1-1M7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  history:'M4 9a9 9 0 1 1 1 9M3 4v6h6M12 7v5l3 2'
 })
 const B=button,I=icon,E=esc,copy=v=>JSON.parse(JSON.stringify(v)),YES=' checked',D=v=>v?' disabled':''
 const A={},C={},F={},$$=s=>[...root.querySelectorAll(s)],bar=$('.fx-bar'),foot=$('.rp-navfoot')
 const key=(k)=>'[data-act="'+k+'"]',act=k=>$(key(k)),by=(xs,id)=>xs.find(v=>v.id===id),N=(r)=>r?.n.trim()||'未命名规则'
 const group=id=>by(groups,id),record=id=>by(rules,id),grp=r=>group(r?.g)||group(3)
 const details=(label,body,open=false,caption='')=>'<details class="rp-note" '+(open?'open':'')+'><summary class="cursor-interaction">'+label+(caption?'<small>'+caption+'</small>':'')+'</summary>'+body+'</details>'
 const option=(a,t,v)=>B(a,t+(v?I('check'):''),'rp-menuitem','aria-pressed="'+v+'"')
 const tab=(k,n,v,cl='')=>B(k,n,cl,'aria-pressed="'+v+'"')
 const tabs=(k,ls,v,extra='')=>'<div class="strip">'+ls.map((t,i)=>tab(k+':'+i,t,v===i)).join('')+extra+'</div>'
 const tiny=t=>'<span class="tiny">'+t+'</span>',blank=t=>'<div class="empty">'+t+'</div>',sep='<div class="line"></div>',soft=s=>'<div class="soft">'+s+'</div>',stack=s=>'<div class="stack">'+s+'</div>',row=s=>'<div class="row">'+s+'</div>',between=s=>'<div class="between">'+s+'</div>'
 const pair=(a,b)=>'<div class="pair"><span>'+a+'</span><span>'+b+'</span></div>'
 const end=(k,t,off=false,back='close',backLabel='取消',danger=false)=>'<div class="end">'+(back?B(back,backLabel,'rp-quiet'):'')+B(k,t,'rp-primary'+(danger?' danger':''),D(off))+'</div>'
 const sel=(k,opts,v,label,compact=false)=>'<select aria-label="'+E(label)+'" data-ch="'+k+'" '+(compact?'class="compact"':'')+'>'+opts.map(([id,n])=>'<option value="'+E(id)+'" '+(String(v)===String(id)?'selected':'')+'>'+E(n)+'</option>').join('')+'</select>'
 const field=(name,inner)=>'<label class="rp-field">'+name+inner+'</label>', select=(k,t,opts,v)=>field(t,sel(k,opts,v,t))
 const radio=(name,val,checked,content,caption='')=>'<label class="rp-check cursor-interaction"><input type="radio" name="prf-'+name+'" data-ch="'+name+'" value="'+val+'" '+(checked?YES:'')+'>'+content+(caption?'<small>'+caption+'</small>':'')+'</label>'
 const check=(k,v,name)=>'<label class="rp-check cursor-interaction"><input type="checkbox" data-ch="'+k+'" '+(v?YES:'')+'>'+name+'</label>'
 const multi=(k,val,v,n,t)=>'<label class="optionbox cursor-interaction"><input type="radio" name="prf-'+k+'" value="'+val+'" data-ch="'+k+'" '+(val===v?YES:'')+'><span>'+n+'<small>'+t+'</small></span></label>'
 const makeActive=()=>$$('button,summary,select,input[type=radio],input[type=checkbox]').forEach(e=>e.classList.add('cursor-interaction'))
 let live=initial,roster=live.modes,modes=roster.map(x=>x.n)
 const wsNames=new Map(initial.state.workspaceNames)
 let spaces=[],places=[]
 function updateSpaces(){
  spaces=live.workspaces.map(x=>x.id)
  places=live.workspaces.map(x=>x.name)
  live.workspaces.forEach(x=>wsNames.set(x.id,x.name))
 }
 updateSpaces()
 const allnames=w=>Array.isArray(w)?w.map(id=>wsNames.get(id)||id):[]
 const missing=w=>Array.isArray(w)?w.filter(id=>!spaces.includes(id)):[]
 const invalid=w=>Array.isArray(w)&&missing(w).length===w.length
 const scopeName=(w,short=false)=>w===0?'全局':w===-1?'继承分组':short&&w.length>1?w.length+' 个工作区':allnames(w).join('、')
 const scopeOf=r=>model.scope(r,grp(r)),scopeText=(r,short=false)=>(r.w===-1?'继承分组 · ':'')+scopeName(scopeOf(r),short)
 const stamp=()=>new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})
 let cur=rules[0]?.id??-1,dir=cur>=0?{k:'pick',id:cur}:null,expanded=new Set(groups.map(g=>g.id)),folded=new Set(),activeLock=false,priorQuery='',lastScroll=0,preview=false,tabId=0,mode=Math.max(0,roster.findIndex(r=>r.id===initial.defaultId)),space=spaces.includes(initial.last?.workspace)?spaces.indexOf(initial.last.workspace):spaces.length,withDraft=true,simulate=false
 let drafts=new Map(initial.state.drafts),notes=initial.notes,historyNotes,files=[],flashTimer,delay,focusBefore,accept,decline,popAnchor=null,typing=false
 const uuid=()=>crypto.randomUUID()
 const client=(()=>{
  try{
   const key='dsh-prompt-rules:editor'
   const id=sessionStorage.getItem(key)||uuid()
   sessionStorage.setItem(key,id)
   return id
  }catch{return uuid()}
 })()
 const lock=()=>activeLock?cur:null
 const allScopes=f=>[...f.groups,...f.rs,...(f.history||[]).flatMap(h=>h.rs),...(f.drafts||[]).flatMap(x=>[x.r,x.d.edits]),...(f.lost||[])].flatMap(x=>Array.isArray(x.w)?x.w:[])
 const referencedNames=(f,map=wsNames)=>[...new Set(allScopes(f))].map(id=>[id,map.get(id)||id])
 const draftFields=r=>({n:r.n,t:r.t,p:r.p,w:r.w})
 const base=r=>JSON.stringify(draftFields(r))
 const working=r=>r&&({...r,...drafts.get(r.id)?.edits})
 const current=()=>working(record(cur)),dirty=(id=cur)=>drafts.has(id),valid=r=>!!(r?.n.trim()&&r.t.trim()),locked=id=>cur===id&&activeLock
 const formal=()=>rules.filter(x=>!x.fresh)
 const source=()=>copy(formal())
 const entry=(label,rs=source())=>({id:histID++,label,rs,time:stamp(),day:new Date().toLocaleDateString('zh-CN'),at:Date.now(),pin:false})
 const cap=()=>{let n=0;history=history.filter(h=>h.pin||++n<=30)}
 function snapshot(label){history.unshift(entry(label));cap()}
 let rev=initial.state.revision,closed=false,writing=false,failure='',desired=null,restore=false,held=null
 function serialize(){
  const workspaceNames=referencedNames({groups,rs:rules,history,lost,drafts:[...drafts].map(([id,d])=>({r:record(id),d}))})
  return JSON.stringify({schemaVersion:2,pluginVersion:'0.4.0',revision:0,groups,rules,drafts:[...drafts],history,workspaceNames,lost,next,histID})
 }
 let saved=serialize()
 function lease(){
  held=closed?null:lock()
  return request('lease',{client,lock:held}).catch(()=>{})
 }
 function remember(){
  clearTimeout(delay)
  if(held!==lock())lease()
  desired=serialize()
  if(!writing&&!failure)flush()
 }
 async function flush(){
  if(writing||failure)return
  writing=true
  try{
   while(desired!==saved||restore){
    const target=desired,state=model.validate(JSON.parse(target)),isRestore=restore
    const committed=await request('save',{state,revision:rev,client,lock:closed?null:lock(),restore:isRestore,notes:historyNotes})
    rev=committed.revision;saved=target
    if(isRestore){
     live.hasBackup=true;restore=false;historyNotes=undefined
     if(!closed&&layer.hidden)flash('已恢复，原配置已保留在恢复前备份中')
    }
    live.last=null
   }
  }catch(e){
   failure=e.code==='PROMPT_RULES_REVISION_CONFLICT'?'其他窗口正在编辑或已保存新版本，请先导出本地副本再重新载入。':e.message||'写入失败，请重试。'
   if(!closed){note.hidden=true;reportFailure()}
  }finally{
   writing=false
   if(!closed){status();healthIcon()}else lease()
  }
 }
 function reportFailure(){
  panel('修改尚未写入','<p class="bad">'+E(failure)+'</p>'+row(B('rescue','导出本地副本','rp-quiet')+B('reload','重新载入','rp-quiet')+B('retry','重试','rp-primary')))
 }
 A.reload=()=>ask('重新载入？','<p>将放弃当前窗口未写入的修改。</p>','重新载入',()=>{failure='丢弃';reload()},true)
 A.rescue=()=>download(localBack(),'DSH-Prompt-Rules-未写入.backup.json')
 A.retry=()=>{close(false);failure='';remember()}
 function flash(t){note.textContent=t;note.hidden=false;clearTimeout(flashTimer);flashTimer=setTimeout(()=>note.hidden=true,1900)}
 function fit(){
  const title=$('.rp-name'),txt=$('.rp-copy')
  if(title){title.style.height='auto';title.style.height=(title.scrollHeight+1)+'px'}
  if(txt){txt.style.height='1px';txt.style.height=Math.min(410,Math.max(txt.scrollHeight+2,195))+'px'}
  const box=layer.firstElementChild
  root.style.minHeight=!layer.hidden&&box?box.offsetHeight+34+'px':''
  if(!layer.hidden&&box&&popAnchor?.isConnected){
   const f=root.getBoundingClientRect(),a=popAnchor.getBoundingClientRect()
   const x=Math.min(f.width-box.offsetWidth-10,Math.max(8,a.left-f.left-4))
   let y=a.bottom-f.top+6
   if(y+box.offsetHeight>f.height-12)y=a.top-f.top-box.offsetHeight-7
   box.style.left=Math.max(x,7)+'px';box.style.top=Math.max(y,8)+'px'
  }
 }
 function close(refocus=true){
  layer.hidden=true;layer.innerHTML='';layout.inert=false;bar.inert=false;root.style.minHeight='';popAnchor=null
  if(refocus&&focusBefore?.isConnected)focusBefore.focus({preventScroll:true})
 }
 function panel(title,inside,size='',anchor=null){
  if(layer.hidden)focusBefore=document.activeElement
  note.hidden=true;popAnchor=anchor
  layer.classList.toggle('menu',!!anchor)
  layer.innerHTML='<div class="rp-box '+size+'" role="dialog" aria-modal="true" aria-label="'+E(title)+'">'+(anchor?'':'<div class="rp-modalhead"><h3>'+E(title)+'</h3>'+ib('close','x','关闭')+'</div>')+inside+'</div>'
  layer.hidden=false;makeActive();fit()
  const target=layer.querySelector('[data-initial],input[type=text],button[aria-pressed=true]')||layer.querySelector('button:not(:disabled),input,select')
  target?.focus({preventScroll:true});layout.inert=true;bar.inert=true
 }
 function ask(title,body,label,yes,danger=false,no=null){
  accept=yes;decline=no
  panel(title,body+end('yes',label,false,'no','取消',danger))
 }
 function info(title,t,back){decline=back;panel(title,'<p>'+t+'</p>'+end('no',back?'返回':'知道了',false,''))}
 A.close=()=>close();A.yes=()=>{const cb=accept;close(false);cb?.()};A.no=()=>{const cb=decline;close();cb?.()}
 const block=(back)=>info('请先完成编辑','「'+E(N(current()))+'」正在编辑。请先保存、放弃草稿或切换到其他规则。',back)
 const checkStorage=()=>{if(failure){reportFailure();return false}return !restore}
function changeDir(k,id){dir={k,id}}
 const dirRule=()=>dir?.k==='pick'?record(dir.id):null
 const dirG=()=>dir?.k==='folder'?dir.id:dirRule()?.g
 const chosen=(k,id)=>dir?.k===k&&dir?.id===id
 const searchQ=()=>search.value.trim().toLocaleLowerCase()
 function sideActions(){
  const isG=dir?.k==='folder',obj=isG?group(dir.id):dirRule(),isU=isG&&dir.id===3
  const list=isG?groups:rules.filter(r=>r.g===obj?.g),at=list.indexOf(obj),q=!!searchQ(),name=isG?'分组':'规则'
  const cant=!obj||(!isG&&(locked(obj.id)||obj.fresh))||(isG&&rules.some(r=>r.g===obj.id&&locked(r.id)))
  const arrow=(dir,label,ic,off)=>B('shift:'+dir,I(ic),'rp-icon','aria-label="'+label+name+'" title="'+(q?'搜索期间无法排序':label+name)+'"'+D(off||q||!obj))
  const arrows=arrow(-1,'上移','up',at<1)+arrow(1,'下移','lower',at===list.length-1)
  const other=isG?B('settings',I('sliders')+'设置','',D(!obj)):B('move',I('transfer')+'移动','',D(cant))
  foot.innerHTML=isU?'<span class="only">'+arrows+'</span>':arrows+'<span class="rp-pipe"></span>'+other+B('remove',I('remove')+'删除','','aria-label="删除'+name+'"'+D(cant))
  foot.setAttribute('aria-label',obj?'操作「'+N(obj)+'」':'目录操作')
  if(cant&&obj&&!isU)act('remove').title=obj.fresh?'新规则可通过放弃草稿移除':'请先完成编辑'
 }
 function drawTree(){
  const q=searchQ(),pos=tree.scrollTop
  let s='',found=false
  for(const g of groups){
   const list=rules.filter(r=>r.g===g.id&&(!q||[working(r),r].some(x=>(x.n+' '+x.t).toLocaleLowerCase().includes(q))))
   if(q&&!list.length)continue
   const open=q?!folded.has(g.id):expanded.has(g.id),cg=chosen('folder',g.id)
   found=found||cg
   s+='<div class="rp-branch" data-g="'+g.id+'"><div class="rp-branchhead '+(cg?'chosen':'')+'">'+B('fold:'+g.id,I('next'),'tw','aria-expanded="'+open+'" aria-label="'+(open?'折叠':'展开')+E(g.n)+'"')+
    B('folder:'+g.id,I(open?'folderopen':'folder')+'<span class="name">'+E(g.n)+'</span>'+(!g.on?'<small>停用</small>':''),'rp-folder','aria-pressed="'+cg+'" title="'+E(g.n)+'" draggable="'+!q+'"')+'</div>'
   if(open){
    s+='<div class="fx-files">'
    if(!list.length)s+='<div class="fx-node">'+B('addTo:'+g.id,I('plus')+'新建规则','rp-sub')+'</div>'
    list.forEach(r=>{
     const x=working(r),sel=chosen('pick',r.id),isOff=!r.on||!g.on,warning=missing(scopeOf(x)).length
     found=found||sel
     const tip=N(x)+' · '+levels[x.p]+'优先级'+(dirty(r.id)?' · 草稿':'')+(isOff?' · 已停用':'')+(warning?' · 工作区失效':'')
     const line=I(warning?'warn':dirty(r.id)?'edit':isOff?'paused':'doc')+'<span class="name">'+E(N(x))+'</span><span class="rank">'+mark(x.p)+'</span>'
     s+='<div class="fx-node">'+B('pick:'+r.id,line,'rp-item'+(isOff?' paused':''),'aria-current="'+sel+'" title="'+E(tip)+'" aria-label="'+E(tip)+'" draggable="'+(!q&&!r.fresh)+'"')+'</div>'
    })
    s+='</div>'
   }
   s+='</div>'
  }
  if(!found)dir=null
  tree.innerHTML=s||'<div class="rp-lost">没有匹配的规则<br>'+B('clear','清除搜索','rp-plain')+'</div>'
  tree.scrollTop=pos
  const g=group(dirG())||group(record(cur)?.g)
  $('.rp-current').textContent=g?.n||'规则库'
  act('sidebar').setAttribute('aria-expanded',String(!layout.classList.contains('focus')))
  sideActions()
 }
 function autoLocate(){
  const row=act('pick:'+cur)
  if(!row)return
  const a=row.getBoundingClientRect(),b=tree.getBoundingClientRect()
  if(a.top<b.top)tree.scrollTop+=a.top-b.top-3
  else if(a.bottom>b.bottom)tree.scrollTop+=a.bottom-b.bottom+3
 }
 function clearQuery(){search.value='';priorQuery='';folded.clear()}
 function align(){
  if(record(cur)){expanded.add(record(cur).g);changeDir('pick',cur)}
  else dir=null
 }
 function selectRule(id,clear=false){
  if(!record(id))return
  if(cur!==id)activeLock=false
  if(clear)clearQuery()
  cur=id;preview=false;simulate=false
  if(!searchQ())expanded.add(record(id).g)
  changeDir('pick',id)
  draw(true);autoLocate()
  if(dirty(id)&&drafts.get(id).base!==base(record(id))&&!record(id).fresh)resolveDraft(id)
 }
 function syncPage(){
  if(!record(cur)){cur=rules[0]?.id??-1;preview=false;activeLock=false;align()}
  if(!record(cur))preview=false
  if(!dirty())activeLock=false
  draw()
 }
 A.sidebar=()=>{layout.classList.toggle('focus');drawTree();fit()}
 A.location=()=>{layout.classList.remove('focus');clearQuery();const g=group(dirG());if(dir?.k==='folder'&&g)expanded.add(g.id);else align();drawTree();fit();const target=act((dir?.k||'pick')+':'+dir?.id);target?.focus({preventScroll:true});if(dirRule())autoLocate()}
 A.fold=n=>{const set=searchQ()?folded:expanded;if(set.has(n))set.delete(n);else set.add(n);drawTree();act('fold:'+n)?.focus({preventScroll:true})}
 A.folder=n=>{changeDir('folder',n);drawTree();act('folder:'+n)?.focus({preventScroll:true})}
 A.pick=(n,el,e)=>{selectRule(n);if(e.detail===0)act('pick:'+n)?.focus({preventScroll:true})}
 A.clear=()=>{clearQuery();align();drawTree();tree.scrollTop=lastScroll;autoLocate()}
 search.addEventListener('input',()=>{const q=searchQ();if(!q&&priorQuery)A.clear();else{if(!priorQuery)lastScroll=tree.scrollTop;folded.clear();drawTree();tree.scrollTop=0}priorQuery=q})
 search.addEventListener('keydown',e=>{if(e.key==='Enter')tree.querySelector('.rp-item')?.click();if(e.key==='Escape')A.clear()})
 tree.addEventListener('keydown',e=>{
  const b=e.target.closest('.rp-branch')
  if(!b)return
  const rows=[...tree.querySelectorAll('.rp-folder,.rp-item')],i=rows.indexOf(e.target),folder=b.querySelector('.rp-folder'),tw=b.querySelector('.tw')
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault()
  if(e.key==='ArrowLeft'){if(e.target!==folder)folder.focus();else if(tw.getAttribute('aria-expanded')==='true')tw.click()}
  if(e.key==='ArrowRight'){if(tw.getAttribute('aria-expanded')==='false')tw.click();else b.querySelector('.rp-item,.rp-sub')?.focus()}
  if(e.key==='ArrowUp'||e.key==='ArrowDown')rows[i+(e.key==='ArrowUp'?-1:1)]?.focus()
 })
 function editor(){
  const r=current()
  if(!r)return '<div class="rp-empty">'+I('newfile')+'<h3>暂无规则</h3>'+row(B('add',I('plus')+'新建规则','rp-primary')+B('files:in',I('download')+'导入','rp-quiet'))+'</div>'
  const g=grp(r),w=scopeOf(r),now=dirty()
  const head='<div class="rp-head"><textarea rows="1" class="rp-name" placeholder="规则名称" aria-label="规则名称" spellcheck="false">'+E(r.n)+'</textarea><div class="rp-tools">'+switcher('enabled',r.fresh?(r.on?'保存后启用':'保存后停用'):(r.on?'已启用':'已停用'),r.on,'启用这条规则')+'</div></div>'
  const meta='<div class="rp-meta">'+B('priority',mark(r.p)+levels[r.p]+'优先级'+I('down'),'','aria-label="优先级，当前'+levels[r.p]+'"')+'<span class="rp-pipe"></span>'+B('scope',I(w?'space':'globe')+E(scopeText(r,true))+(missing(w).length?I('warn'):'')+I('down'),'','aria-label="生效范围，'+E(scopeText(r))+'" title="'+E(scopeText(r))+'"')+'</div>'
  const msg=!g.on?'所属分组已停用':invalid(w)?'所有关联工作区均已失效，当前规则暂不生效':missing(w).length?'部分工作区已失效，其余关联仍可用':''
  const hint=msg?'<div class="tiny '+(missing(w).length?'warn':'')+'" style="margin-top:9px">'+msg+(missing(w).length?B('scope','重新关联','mini'):'')+'</div>':''
  const foot='<div class="rp-foot"><div class="rp-flex fx-draft"><span class="rp-feedback" role="status" aria-live="polite"></span>'+B('discard',I('undo')+'放弃草稿')+'</div><div class="rp-actions">'+B('preview',I('eye')+'预览','rp-quiet',D(!valid(r)))+B('commit',I('check')+'保存','rp-primary',D(!now||!valid(r)))+'</div></div>'
  return head+meta+hint+'<div class="rp-write"><textarea aria-label="规则正文" class="rp-copy" spellcheck="false" placeholder="写下希望模型遵循的规则…">'+E(r.t)+'</textarea></div>'+foot
 }
 function status(busy=false){
  const f=$('.rp-feedback'),r=current()
  if(!f||!r)return
  const d=dirty()
  f.classList.toggle('changed',d)
  act('discard').hidden=!d
  act('commit').disabled=!d||!valid(r)
  act('preview').disabled=!valid(r)
  const msg=!r.n.trim()?'请填写规则名称':!r.t.trim()?'请填写规则正文':''
  f.innerHTML=failure?'<span class="bad">未写入</span>'+B('retry','重试','mini'):msg?I('alert')+msg:I(d?'saved':'check')+(busy||writing?'正在写入…':d?'草稿已保存':'已保存')
 }
 function edit(changes){
  const r=record(cur),v={...draftFields(current()),...changes}
  if(!r.fresh&&base(v)===base(r))drafts.delete(cur)
  else drafts.set(cur,{edits:v,base:drafts.get(cur)?.base??base(r)})
  activeLock=dirty();clearTimeout(delay);drawTree();status(true);if(held!==lock())lease();delay=setTimeout(remember,260)
 }
 screen.addEventListener('input',e=>{
  const t=e.target
  if(!t.matches('.rp-name,.rp-copy'))return
  if(t.matches('.rp-name'))t.value=t.value.replaceAll(nl,'')
  edit(t.matches('.rp-name')?{n:t.value}:{t:t.value})
  fit()
 })
 function newRule(g){
  const r={id:next++,uid:uuid(),n:'',t:'',w:g===3?0:-1,g,p:1,on:true,fresh:true}
  rules.push(r);drafts.set(r.id,{edits:draftFields(r),base:base(r)});selectRule(r.id,true);activeLock=true;sideActions();$('.rp-name')?.focus({preventScroll:true})
 }
 A.add=()=>newRule(dirG()??3);A.addTo=newRule
 A.commit=()=>{
  const r=record(cur),v=current()
  if(!valid(v)||!dirty()||!checkStorage())return
  if(!r.fresh&&drafts.get(cur).base!==base(r))return resolveDraft(cur)
  if(r.fresh||r.n!==v.n||r.t!==v.t)snapshot((r.fresh?'新建':'修改')+'「'+N(v)+'」')
  Object.assign(r,draftFields(v),{fresh:false,n:v.n.trim()})
  drafts.delete(cur);activeLock=false;draw();flash('已保存「'+N(r)+'」')
 }
 A.discard=()=>ask('放弃草稿？','<p>「'+E(N(current()))+'」的未保存修改将被移除。'+(record(cur).fresh?'':'已生效的开关状态保持不变。')+'</p>','放弃草稿',()=>{
  if(record(cur).fresh)rules=rules.filter(r=>r.id!==cur)
  drafts.delete(cur);activeLock=false;syncPage();flash('已放弃草稿')
 },true)
 function resolveDraft(id){
  const r=record(id),x=working(r)
  if(!r||!dirty(id))return
  panel('正式版本已变化','<p>「'+E(N(x))+'」的草稿早于当前版本。选择要继续编辑的内容。</p>'+soft(diffHTML(r.t,x.t))+end('takeDraft:'+id,'使用草稿',false,'takeLatest:'+id,'使用最新版本'))
 }
 A.takeDraft=n=>{drafts.get(n).base=base(record(n));activeLock=true;close();draw()}
 A.takeLatest=n=>{drafts.delete(n);activeLock=false;close();draw()}
 C.enabled=t=>{
  const r=record(cur)
  if(!r.fresh&&!checkStorage()){t.checked=r.on;return}
  r.on=t.checked;draw()
  if(!r.fresh)flash((r.on?'已启用':'已停用')+'「'+N(r)+'」')
 }
 A.priority=(n,el)=>panel('优先级','<div class="rp-caption">优先级</div>'+levels.map((x,i)=>option('rank:'+i,mark(i)+x,current().p===i)).join(''),'',el)
 A.rank=n=>{close(false);edit({p:n});draw()}
 let scope={},gEdit=null
 const scopeList=()=>{
  const mask=scope.mask
  return '<div class="stack" style="gap:3px">'+(scope.can?radio('scopeKind',-1,scope.kind===-1,'继承分组',E(scopeName(grp(current()).w,true))):'')+radio('scopeKind',0,scope.kind===0,'全局')+radio('scopeKind',1,scope.kind===1,'指定工作区')+
  '<div class="wslist" '+(scope.kind!==1?'hidden':'')+'>'+(places.map((v,i)=>check('ws:'+i,mask.includes(spaces[i]),E(v))).join('')||tiny('暂无可选工作区'))+
  missing(mask).map((id,i)=>'<div class="row warn">'+I('warn')+E(wsNames.get(id)||id)+B('remap:'+i,'重新关联','mini',D(!places.length))+B('unmap:'+i,'移除','mini')+'</div>').join('')+
  '<div class="tiny" data-scerror></div></div></div>'
 }
 function getScope(){return scope.kind===1?scope.mask:scope.kind}
 function scopeSync(){
  const pick=scope.kind===1,err=pick&&!scope.mask.length?'请至少选择一个工作区':pick&&invalid(scope.mask)?'暂无有效工作区，规则将暂不生效':''
  $('.wslist').hidden=!pick;$('[data-scerror]').textContent=err
  const btn=act(gEdit?'groupOK':'scopeOK')
  if(btn)btn.disabled=pick&&!scope.mask.length
  fit()
 }
 C.scopeKind=t=>{scope.kind=+t.value;scopeSync()}
 C.ws=(t,n)=>{scope.mask=t.checked?[...scope.mask,spaces[n]]:scope.mask.filter(id=>id!==spaces[n]);scopeSync()}
 function showScope(){
  if(gEdit)return groupPanel()
  panel('生效范围','<div class="scope-title">生效范围</div>'+scopeList()+sep+end('scopeOK','确定'),'scope',act('scope'))
  scopeSync()
 }
 A.scope=()=>{const r=current();gEdit=null;scope={can:r.g!==3,kind:Array.isArray(r.w)?1:r.w,mask:scopeOf(r)||[]};showScope()}
 A.scopeOK=()=>{close(false);edit({w:getScope()});draw()}
 const remapped=(w,map)=>Array.isArray(w)?[...new Set(w.map(id=>map.get(id)||id))]:w
 A.remap=n=>{
  scope.from=missing(scope.mask)[n]
  panel('重新关联工作区','<p>所有引用「'+E(wsNames.get(scope.from)||scope.from)+'」的规则和分组将一同更新。</p>'+select('mapped','对应工作区',places.map((v,i)=>[i,v]),0)+end('mapOK','确认关联',false,'returnScope','返回'))
 }
 A.returnScope=showScope
 A.mapOK=()=>{
  const to=spaces[+layer.querySelector('[data-ch=mapped]').value],w=x=>remapped(x,new Map([[scope.from,to]]))
  groups.forEach(g=>g.w=w(g.w))
  rules.forEach(r=>{const d=drafts.get(r.id),match=d&&base(r)===d.base;r.w=w(r.w);if(d){d.edits.w=w(d.edits.w);if(match)d.base=base(r)}})
  scope.mask=w(scope.mask);if(gEdit)gEdit.w=w(gEdit.w)
  draw();showScope();flash('已更新全部相关工作区')
 }
 A.unmap=n=>{const id=missing(scope.mask)[n];scope.mask=scope.mask.filter(v=>v!==id);showScope()}
 function startGroup(id){
  const g=group(id)
  if(id===3)return
  gEdit=g?{...g}:{id:-1,n:'',w:0,on:true}
  scope={can:false,kind:+!!gEdit.w,mask:gEdit.w||[]};groupPanel()
 }
 function groupPanel(){
  const g=gEdit,exists=g.id!==-1
  const num=rules.filter(r=>r.g===g.id&&r.w===-1).length
  panel(exists?'分组设置':'新建分组',
   field('分组名称','<input type="text" data-input="gName" placeholder="输入分组名称" value="'+E(g.n)+'">')+
   between('<div>启用分组 '+(exists?tiny('立即生效'):'')+'</div>'+switcher('group','',g.on,'启用分组'))+sep+
   '<div><div class="between"><h4>生效范围</h4>'+(num?tiny(num+' 条规则继承此范围'):'')+'</div>'+scopeList()+'</div><div class="tiny bad" data-gerror hidden></div>'+end('groupOK',exists?'保存':'新建'))
  scopeSync()
 }
 F.gName=t=>gEdit.n=t.value
 C.group=t=>{
  if(gEdit.id!==-1&&!checkStorage()){t.checked=gEdit.on;return}
  gEdit.on=t.checked
  if(group(gEdit.id)){group(gEdit.id).on=t.checked;draw();flash(t.checked?'分组已启用':'分组已停用，保留各条开关')}
 }
 A.newgroup=()=>startGroup(-1);A.settings=()=>startGroup(dirG())
 A.groupOK=()=>{
  const name=gEdit.n.trim(),g=group(gEdit.id),w=getScope()
  const err=!name?'请填写分组名称':groups.some(x=>x.id!==gEdit.id&&x.n===name)?'分组名称已存在':''
  if(err){$('[data-gerror]').hidden=false;$('[data-gerror]').textContent=err;fit();return}
  if(!checkStorage())return
  if(g)Object.assign(g,{n:name,w})
  else{
   const id=next++;groups.splice(groups.indexOf(group(3)),0,{id,n:name,w,on:gEdit.on})
   expanded.add(id);clearQuery();changeDir('folder',id)
  }
  close(false);draw();flash(g?'分组已保存':'已新建「'+name+'」')
 }
 const keepLost=(r)=>{
  if(dirty(r.id))lost.push({...working(r),w:scopeOf(working(r)),g:3,on:false})
  drafts.delete(r.id)
 }
 function orphan(){
  if(!lost.length)return
  const r=lost[0]
  panel('草稿的原规则已删除','<p>'+E(N(r))+'</p>'+soft('<div class="raw">'+E(r.t)+'</div>')+end('keepLost','另存为新规则',false,'dropLost','放弃草稿'))
 }
 A.dropLost=()=>{lost.shift();close(false);orphan()}
 A.keepLost=()=>{
  const r=lost.shift();r.id=next++;r.uid=uuid();r.fresh=true;r.on=false;rules.push(r)
  drafts.set(r.id,{edits:draftFields(r),base:base(r)});close(false);selectRule(r.id,true);activeLock=true;drawTree();orphan()
 }
 function transfer(r,g,fromDelete=false){
  const before=grp(r),to=group(g)
  return {...r,g,w:g===3&&r.w===-1?before.w:r.w,on:fromDelete&&g===3&&!before.on?false:r.on}
 }
 const liveLabel=r=>!r.on||!grp(r).on?'停用':invalid(scopeOf(r))?'无有效工作区':E(scopeName(scopeOf(r)))
 function moveOne(r,g,slot){
  if(!r||!group(g)||r.fresh)return
  if(locked(r.id))return block()
  const after=transfer(r,g)
  const yes=()=>{
   const d=drafts.get(r.id),fresh=d&&d.base===base(r)
   if(d)d.edits.w=transfer(working(r),g).w
   Object.assign(r,after);if(fresh)d.base=base(r)
   rules=rules.filter(x=>x!==r)
   if(slot&&record(slot.id))rules.splice(rules.indexOf(record(slot.id))+slot.after,0,r);else rules.push(r)
   clearQuery();expanded.add(g);changeDir('pick',r.id);draw();autoLocate();flash('已移至「'+group(g).n+'」')
  }
  if(liveLabel(r)!==liveLabel(after))ask('确认移动规则？','<p>'+E(N(r))+'</p>'+soft(pair('所属分组',E(grp(r).n)+' → '+E(group(g).n))+pair('生效状态',liveLabel(r)+' → '+liveLabel(after))),'确认移动',yes)
  else{close(false);yes()}
 }
 A.move=()=>{const r=dirRule();if(!r)return;panel('移动到分组',stack(groups.map(g=>option('target:'+g.id,I('folder')+E(g.n)+(!g.on?' · 停用':''),g.id===r.g)).join('')))}
 A.target=n=>{const r=dirRule();if(r.g===n){close();return}moveOne(r,n)}
 let removeChoice=0
 A.remove=()=>{
  const r=dirRule(),g=group(dirG())
  if(r){
   if(locked(r.id))return block()
   ask('删除规则？','<p>「'+E(N(r))+'」可在历史版本中恢复。</p>','删除规则',()=>{
    snapshot('删除「'+N(r)+'」');keepLost(r);rules=rules.filter(x=>x!==r);dir=null;syncPage();flash('已删除规则');orphan()
   },true)
  }else if(g&&g.id!==3){
   const list=rules.filter(x=>x.g===g.id)
   if(list.some(x=>locked(x.id)))return block()
   if(!list.length)return ask('删除空分组？','<p>'+E(g.n)+'</p>','删除分组',()=>removeGroup(g,[],3),true)
   const opts=groups.filter(x=>x.id!==g.id&&x.id!==3)
   removeChoice=0
   panel('删除分组','<p>「'+E(g.n)+'」包含 '+list.length+' 条规则。</p>'+stack(
    multi('rg',0,0,'移至未分组','保留实际生效状态及范围')+(opts.length?multi('rg',1,0,'移至其他分组','按目标分组检查生效变化')+'<div data-rgt hidden>'+select('rgt','目标分组',opts.map(x=>[x.id,x.n]),opts[0].id)+'</div>':'')+multi('rg',2,0,'连同内部规则一起删除','可从历史版本恢复已保存的规则'))+end('rgok','确认删除',false,'close','取消',true))
  }
 }
 C.rg=t=>{removeChoice=+t.value;const el=$('[data-rgt]');if(el)el.hidden=removeChoice!==1;fit()}
 A.rgok=()=>{
  const g=group(dirG()),list=rules.filter(r=>r.g===g.id)
  if(removeChoice===2)return ask('同时删除 '+list.length+' 条规则？','<p>分组「'+E(g.n)+'」和其中的规则将一并删除。</p>','确认全部删除',()=>removeGroup(g,list,-1),true)
  const to=removeChoice===1?+$('[data-ch=rgt]').value:3
  const changed=list.filter(r=>liveLabel(r)!==liveLabel(transfer(r,to,true)))
  if(changed.length)return ask('移动后生效状态将变化','<p>移至「'+E(group(to).n)+'」后，以下规则会受到影响。</p>'+soft(changed.map(r=>pair(E(N(r)),liveLabel(r)+' → '+liveLabel(transfer(r,to,true)))).join('')),'继续移动',()=>removeGroup(g,list,to))
  removeGroup(g,list,to)
 }
 function removeGroup(g,list,to){
  if(to===-1){snapshot('删除「'+g.n+'」中的规则');list.forEach(keepLost);rules=rules.filter(r=>r.g!==g.id)}
  else for(const r of list){
   const d=drafts.get(r.id),ok=d&&base(r)===d.base
   if(d)d.edits.w=transfer(working(r),to,true).w
   Object.assign(r,transfer(r,to,true));if(ok)d.base=base(r)
  }
  groups=groups.filter(x=>x!==g);expanded.delete(g.id);if(to!==-1)expanded.add(to)
  close(false);align();syncPage();flash('分组已删除');orphan()
 }
 A.shift=n=>{
  const isG=dir?.k==='folder',obj=isG?group(dir.id):dirRule(),a=isG?groups:rules,b=isG?groups:rules.filter(r=>r.g===obj.g),dest=b[b.indexOf(obj)+n]
  if(!dest||searchQ())return
  const i=a.indexOf(obj),j=a.indexOf(dest);[a[i],a[j]]=[a[j],a[i]];draw();flash('同优先级的规则按目录顺序生效')
 }
 let dragging=null,expandDelay,hoverG=-1
 function clearEdge(){tree.querySelectorAll('[data-edge]').forEach(el=>el.removeAttribute('data-edge'))}
 function stopDrag(){dragging=null;clearTimeout(expandDelay);hoverG=-1;clearEdge()}
 function getDrop(e){
  if(!dragging||searchQ())return
  const b=e.target.closest('.rp-branch');if(!b)return
  const gid=+b.dataset.g,h=b.querySelector('.rp-branchhead'),item=e.target.closest('.rp-item')
  if(dragging.k==='folder'&&dragging.id===gid)return
  let el=b,id=gid
  if(dragging.k==='pick'){
   if(!item)return record(dragging.id).g===gid?null:{el:h,gid,edge:'into'}
   id=+item.dataset.act.split(':')[1];el=item;if(id===dragging.id)return
  }
  const a=el.getBoundingClientRect(),after=e.clientY>a.top+a.height/2
  return {el,gid,edge:after?'after':'before',after:+after,id}
 }
 tree.addEventListener('dragstart',e=>{
  const el=e.target.closest('[draggable=true]');if(!el){e.preventDefault();return}
  const [k,n]=el.dataset.act.split(':');dragging={k,id:+n}
  e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','')
 })
 tree.addEventListener('dragover',e=>{
  const d=getDrop(e);clearEdge()
  if(!d)return
  e.preventDefault();e.dataTransfer.dropEffect='move';d.el.dataset.edge=d.edge
  if(hoverG!==d.gid){
   clearTimeout(expandDelay);hoverG=d.gid
   if(d.edge==='into'&&!expanded.has(d.gid))expandDelay=setTimeout(()=>{
    if(!dragging||hoverG!==d.gid)return
    expanded.add(d.gid)
    const list=rules.filter(r=>r.g===d.gid)
    const arrow=d.el.querySelector('.tw');arrow.setAttribute('aria-expanded','true')
    d.el.insertAdjacentHTML('afterend','<div class="fx-files">'+list.map(r=>'<div class="fx-node">'+B('pick:'+r.id,I('doc')+E(N(working(r))),'rp-item')+'</div>').join('')+'</div>')
   },570)
  }
 })
 tree.addEventListener('dragleave',e=>{if(!tree.contains(e.relatedTarget)){clearTimeout(expandDelay);hoverG=-1;clearEdge()}})
 tree.addEventListener('dragend',()=>{stopDrag();drawTree()})
 tree.addEventListener('drop',e=>{
  const d=getDrop(e),from=dragging;stopDrag();if(!d)return
  e.preventDefault()
  if(from.k==='pick'&&record(from.id).g!==d.gid){drawTree();moveOne(record(from.id),d.gid,d);remember();return}
  const a=from.k==='folder'?groups:rules,obj=by(a,from.id),target=by(a,d.id)
  a.splice(a.indexOf(obj),1);a.splice(a.indexOf(target)+d.after,0,obj)
  if(from.k==='pick')selectRule(obj.id);else{changeDir('folder',obj.id);draw()}
  flash('同优先级的规则按目录顺序生效');remember()
 })
 function diffHTML(a='',b=''){
  const eq=(s,t,l)=>{if(s===t)return E(s)
   let p=0,q=0
   while(p<s.length&&p<t.length&&s[p]===t[p])p++
   while(q<s.length-p&&q<t.length-p&&s.at(-1-q)===t.at(-1-q))q++
   const u=s.slice(p,s.length-q),v=t.slice(p,t.length-q)
   let ix=0,iy=0,len=0
   if(l<5&&u.length*v.length<90000&&u.length&&v.length){
    const counts=Array(v.length+1).fill(0)
    for(let i=1;i<=u.length;i++)for(let j=v.length;j>0;j--){
     counts[j]=u[i-1]===v[j-1]?counts[j-1]+1:0
     if(counts[j]>len){len=counts[j];ix=i-len;iy=j-len}
    }
   }
   const mid=len>1?eq(u.slice(0,ix),v.slice(0,iy),l+1)+E(u.slice(ix,ix+len))+eq(u.slice(ix+len),v.slice(iy+len),l+1):(u?'<del>'+E(u)+'</del>':'')+(v?'<ins>'+E(v)+'</ins>':'')
   return E(s.slice(0,p))+mid+E(s.slice(s.length-q))
  }
  const linesA=a.split(nl),linesB=b.split(nl)
  const html=Array.from({length:Math.max(linesA.length,linesB.length)},(_,i)=>eq(linesA[i]||'',linesB[i]||'',0)).join(nl)
  return '<div class="diff">'+html+'</div>'
 }
 const valChange=(name,a,b)=>a===b?'':pair(E(name),E(a)+'　→　'+E(b))
 function compare(a,b,props=false){
  if(!a||!b)return diffHTML(a?.t||'',b?.t||'')
  const changes=props?valChange('优先级',levels[a.p],levels[b.p])+valChange('生效范围',scopeText(a),scopeText(b))+valChange('所属分组',grp(a).n,grp(b).n)+valChange('规则开关',a.on?'启用':'停用',b.on?'启用':'停用'):''
  return (a.n!==b.n?diffHTML(a.n,b.n):'')+diffHTML(a.t,b.t)+(changes?soft(changes):'')
 }
 function compose(use=withDraft,sim=simulate,env=space,chat=mode){
  const items=rules.map(r=>{
   if(r.id!==cur)return r
   const x=use&&dirty()?{...working(r),fresh:false,n:N(working(r))}:r
   return sim?{...x,on:true}:x
  })
  return model.compose(groups,items,spaces[env],roster[chat]?.id,!!roster[chat]?.eligible)
 }
 const skipRows=xs=>xs.map(({r,reason})=>pair(E(N(r)),E(reason))).join('')
 const posIn=(obj,id)=>{const i=obj.added.findIndex(x=>x.id===id);return i<0?'未追加':'第 '+(i+1)+' 条'}
 const menuPick=(key,v,ic)=>B(key,(ic?I(ic):'')+E(v)+I('down'),'ghost')
 function previewPage(){
  const d=dirty(),baseR=record(cur),r=withDraft?current():baseR,result=compose(),{added,skipped}=result
  if(!d&&tabId===2)tabId=0
  const inputs=menuPick('mode',modes[mode]||'暂无会话模式','layers')+menuPick('space',places[space]||'未识别工作区','space')+(d?menuPick('source',withDraft?'当前草稿':'已保存版本','edit'):'')
  const header='<div class="rp-head"><h3 class="rp-heading">生效预览</h3>'+B('back',I('back')+'返回编辑','rp-sub')+'</div><div class="row preview-inputs">'+inputs+'</div>'+tabs('view',d?['生效规则','提示词原文','修改对比']:['生效规则','提示词原文'],tabId)
  const sim=!r.on&&grp(r).on&&roster[mode]?.eligible&&(!r.fresh||withDraft)?switcher('sim','模拟启用当前规则',simulate,'模拟启用当前规则'):''
  const summary=roster[mode]?.id==='chat'?soft('聊天模式保留宿主原始提示词，未追加规则。'):!roster[mode]?.eligible?soft('此模式未通过宿主兼容性检查，暂不追加。'):between(tiny('预计追加 '+added.length+' 条'+(skipped.length?'　·　跳过 '+skipped.length+' 条':''))+sim)
  let html=''
  if(tabId===0){
   html=added.map((x,i)=>'<div class="rp-result '+(x.id===cur?'draft':'')+'"><span class="rp-no">'+String(i+1).padStart(2,'0')+'</span><div class="rp-text"><div class="rp-settings"><h4>'+E(N(x))+'</h4>'+tiny(levels[x.p]+' · '+E(grp(x).n))+'</div><p>'+E(x.t)+'</p></div></div>').join('')
   if(!added.length&&roster[mode]?.eligible)html=soft('当前没有符合条件的规则。')
   if(skipped.length)html+=details('未追加规则','<div style="margin-top:10px">'+skipRows(skipped)+'</div>',false,skipped.length+' 条')
  }else if(tabId===1){
   html=added.length?'<div class="raw">'+E(result.content)+'</div>':roster[mode]?.id==='chat'?'':soft('没有可追加的提示词段落。')
  }else{
   const before=compose(false),after=compose(true),draft=current()
   const change=valChange('追加位置',posIn(before,cur),posIn(after,cur))+valChange('追加数量',before.added.length+' 条',after.added.length+' 条')
   html=between('<h4>'+E(N(draft))+'</h4>'+row('<span class="tiny" style="color:var(--bad)">− 已保存</span><span class="tiny" style="color:var(--ok)">＋ 草稿</span>'))+compare(baseR.fresh?null:baseR,draft,true)+(change?soft(change):'')
   const changes=rules.filter(x=>x.id!==cur&&posIn(before,x.id)!==posIn(after,x.id)).map(x=>valChange(N(x),posIn(before,x.id),posIn(after,x.id))).join('')
   if(changes)html+=details('受影响的其他规则',changes)
  }
  return header+'<div class="rp-output">'+summary+html+'</div>'
 }
 A.preview=()=>{if(!valid(current()))return;preview=true;withDraft=dirty();simulate=false;tabId=0;draw(true);refresh().then(()=>{if(!closed&&preview&&layer.hidden)draw()}).catch(()=>flash('无法更新宿主信息'))}
 A.back=()=>{preview=false;simulate=false;draw(true)}
 A.view=n=>{tabId=n;draw(true)}
 const picker=(title,arr,v,k,el)=>panel(title,'<div class="rp-caption">'+title+'</div>'+arr.map((n,i)=>option(k+':'+i,E(n),i===v)).join(''),'',el)
 A.mode=(n,el)=>picker('会话模式',modes,mode,'useMode',el)
 A.space=(n,el)=>picker('预览工作区',[...places,'未识别工作区'],space,'useSpace',el)
 A.source=(n,el)=>picker('预览版本',['当前草稿','已保存版本'],withDraft?0:1,'useSource',el)
 A.useMode=n=>{mode=n;simulate=false;close(false);draw()}
 A.useSpace=n=>{space=n;close(false);draw()}
 A.useSource=n=>{withDraft=!n;simulate=false;close(false);draw()}
 C.sim=t=>{simulate=t.checked;draw()}
 function draw(animate=false){
  drawTree()
  screen.innerHTML=preview&&record(cur)?previewPage():editor()
  status();makeActive();healthIcon();fit()
  if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)screen.animate([{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'})
 }
 const unlinked=()=>rules.find(r=>missing(scopeOf(r)).length)
 const bad=t=>'<span class="bad">'+t+'</span>',good=t=>'<span class="good">'+t+'</span>'
 function healthIcon(){
  const failed=failure||live.logError||live.failed||live.duplicate,warn=unlinked()
  const el=act('health')
  el.innerHTML='<span class="'+(failed?'bad':warn?'warn':'')+'">'+I(failed?'alert':warn?'warn':live.last?'pulse':'clock')+'</span>运行状态'
  el.title=failed?'请检查运行状态':warn?'有工作区未匹配':live.last?'查看最近一次追加':'暂无运行记录'
 }
 async function refresh(){
  const data=await request('environment')
  if(closed)return
  const prevSpace=spaces[space],prevMode=roster[mode]?.id
  live=data
  if(!restore)notes=live.notes
  roster=data.modes;modes=roster.map(x=>x.n);mode=Math.max(0,roster.findIndex(x=>x.id===prevMode))
  updateSpaces();space=spaces.includes(prevSpace)?spaces.indexOf(prevSpace):spaces.length
  healthIcon()
 }
 let healthTab=0
 A.health=async()=>{healthTab=0;try{await refresh();if(!closed)healthPanel()}catch{info('运行状态','无法读取宿主状态，请重试。')}}
 A.healthTab=n=>{healthTab=n;healthPanel()}
 function healthPanel(){
  let body=''
  if(!healthTab){
   const last=live.last
   body='<div>'+pair('插件加载',good('正常'))+pair('规则存储',failure?bad('尚未写入'):writing?'正在写入':good('正常'))+pair('数据完整性',good('通过'))+pair('会话挂载',live.failed?bad('部分失败'):live.active+' 个会话')+pair('重复注册',live.duplicate?bad('名称冲突'):'未发现')+'</div>'+sep
   if(failure)body+=end('retry','重试写入',false,'')
   if(live.logError)body+=bad('异常记录暂不可用')
   if(last){
    const name=roster.find(x=>x.id===last.presetId)?.n||last.presetId
    body+=stack(between('<h4>最近一次提示词组装</h4>'+tiny(E(new Date(last.time).toLocaleString('zh-CN'))))+'<div>'+pair('会话模式',E(name))+pair('工作区',E(wsNames.get(last.workspace)||'未识别工作区'))+pair('兼容性检查','通过')+'</div>')
    body+=stack(details('已追加规则',last.added.map((r,i)=>pair(String(i+1).padStart(2,'0'),E(r.n))).join(''),false,last.added.length+' 条')+details('未追加规则',skipRows(last.skipped),false,last.skipped.length+' 条'))
   }else body+=blank('暂无运行记录')
   if(unlinked())body+=between('<div class="row warn">'+I('warn')+'存在未匹配的工作区</div>'+B('recoverWS','重新关联','mini'))
  }else{
   body=between(tiny('最近 '+notes.length+' 条 · 最多保留 50 条')+B('clearLog',I('remove')+'清空记录','ghost',D(!notes.length)))+
    (notes.length?'<div class="stack scroll">'+notes.map(l=>details(E(l.t),'<p>'+E(l.msg)+'</p>',false,E(l.at)+(l.count>1?' · ×'+l.count:''))).join('')+'</div>':blank('暂无异常记录'))
  }
  panel('运行状态',tabs('healthTab',['运行概览','异常记录'],healthTab)+body,'medium')
 }
 A.recoverWS=()=>{const r=unlinked();close(false);if(r){selectRule(r.id,true);if(layer.hidden){if(r.w===-1)startGroup(r.g);else A.scope()}}}
 A.clearLog=()=>ask('清空异常记录？','<p>仅清除记录，当前运行状态不会改变。</p>','清空记录',async()=>{
  try{await request('clearLog');notes=[];healthPanel()}catch{info('清空失败','无法写入异常记录，请重试。',healthPanel)}
 },true,healthPanel)
 let H={}
 const differs=(a,b)=>!a||!b||a.n!==b.n||a.t!==b.t
 const deleted=()=>{
  const out=[]
  for(const h of history)for(const r of h.rs)if(!record(r.id)&&!by(out,r.id))out.push(r)
  return out
 }
 function historyRows(){
  const filtered=history.filter(h=>!H.pins||h.pin)
  if(!H.tab)return filtered
  const out=[]
  let a=record(H.rule)
  for(const h of filtered){
   const b=by(h.rs,H.rule)
   if(b&&differs(a,b))out.push(h)
   a=b
  }
  return out
 }
 const histLabel=h=>h.day+' '+h.time
 const star=(h)=>B('pin:'+h.id,I('star'),'rp-icon'+(h.pin?' starred':''),'aria-label="'+(h.pin?'取消重要标记':'标记为重要版本')+'" aria-pressed="'+h.pin+'" title="'+(h.pin?'重要版本 · 点击取消':'标记为重要版本')+'"')
 function historyPanel(){
  const options=H.tab===2?deleted():formal()
  if(!by(options,H.rule))H.rule=options[0]?.id??-1
  const picks=historyRows(),h=by(picks,H.id)||picks[0]
  H.id=h?.id
  if(H.compare===H.id||!by(history,H.compare))H.compare=-1
  let side='',last='',main=''
  for(const item of picks){
   if(item.day!==last){side+='<div class="when">'+E(item.day)+'</div>';last=item.day}
   const title=H.tab===0?item.label:by(item.rs,H.rule)?.n
   side+='<div class="entry">'+star(item)+tab('histPick:'+item.id,'<span class="cut">'+E(title)+'</span><small>' +E(item.time)+(item.pin?' · 重要':'')+'</small>',item===h,'listpick')+'</div>'
  }
  if(h){
   const against=by(history,H.compare),base=against?.rs||formal()
   const diffOpts=[[-1,'当前版本'],...history.filter(it=>it!==h&&(!H.tab||by(it.rs,H.rule))).map(it=>[it.id,histLabel(it)])]
   const top=between('<h4>'+E(histLabel(h))+'</h4>'+row(tiny('对比')+sel('compareTo',diffOpts,H.compare,'对比版本',true)))
   const counts=compareSet(base,h.rs),m=counts.mod.length,add=counts.add.length,remove=counts.del.length
   let contents=''
   if(!H.tab){
    contents=tiny('对比版本 → 所选版本')+soft(pair('修改 '+m+' 条　恢复 '+add+' 条','移除 '+remove+' 条'))
    const changes=[...counts.mod,...counts.add,...counts.del]
    contents+='<div class="scroll stack">'+(changes.map((r,i)=>{
     const x=by(base,r.id),y=by(h.rs,r.id)
     return details(E(N(y||x)),compare(x,y),i===0,x&&y?'修改':y?'恢复':'移除')
    }).join('')||blank('规则名称与正文一致'))+'</div>'
   }else{
    const a=by(base,H.rule),b=by(h.rs,H.rule)
    contents='<h4 class="heading">'+E(N(b))+'</h4>'+tiny(a?'对比版本 → 所选版本':'此规则已删除，恢复后默认停用')+'<div class="scroll">'+compare(a,b)+'</div>'
   }
   const current=compareSet(formal(),h.rs),off=H.tab?!differs(record(H.rule),by(h.rs,H.rule)):!(current.add.length||current.del.length||current.mod.length)
   main=top+contents+'<div style="margin-top:auto">'+end('restorePlan',H.tab===2?'恢复已删除规则':H.tab===1?'恢复名称和正文':'恢复此版本',off,'')+'</div>'
  }else main=blank(H.pins?'暂无已标记的重要版本':H.tab===2?'暂无可恢复的已删除规则':'暂无历史版本')
  const topExtra=tab('starFilter',I('star')+'重要',H.pins,'ghost starFilter'+(H.pins?' starred':''))
  const sub=H.tab&&options.length?between(sel('histRule',options.map(r=>[r.id,N(r)]),H.rule,'选择规则',true)+tiny(H.tab===1?'仅列出名称或正文有变化的版本':'可恢复的历史内容')):''
  panel('历史版本',tabs('histTab',['全部规则','当前规则','已删除规则'],H.tab,topExtra)+sub+'<div class="split"><div class="rail">'+(side||tiny('暂无记录'))+'</div><div class="history-detail">'+main+'</div></div>'+sep+tiny('保留最近 30 个普通版本，重要版本永久保留。'),'large')
 }
 function compareSet(base,target){
  return {mod:target.filter(r=>by(base,r.id)&&differs(by(base,r.id),r)),add:target.filter(r=>!by(base,r.id)),del:base.filter(r=>!by(target,r.id))}
 }
 A.history=()=>{H={tab:0,id:null,rule:cur,pins:false,compare:-1};historyPanel()}
 A.histTab=n=>{H.tab=n;H.id=null;H.rule=n===1?cur:null;H.compare=-1;historyPanel()}
 C.histRule=t=>{H.rule=+t.value;H.id=null;historyPanel()}
 C.compareTo=t=>{H.compare=+t.value;historyPanel()}
 A.histPick=n=>{H.id=n;historyPanel()}
 A.starFilter=()=>{H.pins=!H.pins;historyPanel()}
 A.pin=n=>{
  const h=by(history,n),perform=()=>{h.pin=!h.pin;cap();historyPanel()}
  if(h.pin&&history.slice(0,history.indexOf(h)).filter(x=>!x.pin).length>=30)return ask('取消重要标记？','<p>此版本已超出最近 30 个普通版本的范围，取消后将被清理。</p>','取消标记',perform,true,historyPanel)
  const sc=$('.rail').scrollTop;perform();$('.rail').scrollTop=sc
 }
 A.restorePlan=()=>{
  const h=by(history,H.id),target=H.tab?[by(h.rs,H.rule)]:h.rs
  const c=compareSet(H.tab?formal().filter(r=>r.id===H.rule):formal(),target)
  const touched=[...c.mod,...c.add,...c.del]
  if(touched.some(x=>locked(x.id)))return block(historyPanel)
  const summary=H.tab?'<p>「'+E(N(target[0]))+'」 · '+E(histLabel(h))+'</p>'+soft(compare(record(H.rule),target[0])):soft(pair('修改规则内容',c.mod.length+' 条')+pair('恢复已删除规则',c.add.length+' 条')+pair('移除后续新增规则',c.del.length+' 条'))+
   (c.del.length?'<p class="bad">将移除 '+c.del.map(x=>'「'+E(N(x))+'」').join('、')+'</p>':'')
  ask(H.tab?'确认恢复这条规则？':'恢复至'+histLabel(h)+'？',summary+'<p>现有规则仅恢复名称和正文，保留当前属性。'+(c.add.length?'已删除规则恢复后默认停用。':'')+'</p>','确认恢复',()=>{
   if(!checkStorage())return
   snapshot('恢复历史版本')
   c.del.forEach(keepLost);rules=rules.filter(r=>!by(c.del,r.id))
   for(const it of c.mod)Object.assign(record(it.id),{n:it.n,t:it.t})
   for(const it of c.add)rules.push({...it,on:false,g:group(it.g)?it.g:3,w:!group(it.g)&&it.w===-1?0:it.w})
   clearQuery()
   if(H.tab)selectRule(H.rule,true);else{align();syncPage()}
   if(dirty()&&record(cur)&&drafts.get(cur).base!==base(record(cur)))resolveDraft(cur)
   if(layer.hidden){flash('历史版本已恢复');orphan()}
  },!!c.del.length,historyPanel)
 }
 function drawSafeDraft(){
  if(lost.length)orphan()
  else if(record(cur)&&dirty()&&base(record(cur))!==drafts.get(cur).base)resolveDraft(cur)
 }
 const kinds=['单条规则','整个分组','完整配置']
 const dataOptions=[['history','历史版本'],['drafts','未保存草稿'],['notes','异常记录']]
 const dateName=()=>new Date().toLocaleDateString('sv-SE').split('-').join('')
 let X={},S={}
 function asFile(s,logs){
  const f={type:2,rs:s.rules.filter(x=>!x.fresh),groups:s.groups,history:s.history,drafts:s.drafts.map(([id,d])=>({id,d,r:by(s.rules,id)})),lost:s.lost,workspaceNames:s.workspaceNames}
  if(logs)f.notes=logs
  return f
 }
 const localBack=()=>asFile(JSON.parse(serialize()),copy(notes))
 const pickFile=()=>files[0]
 function download(f,name){
  f.workspaceNames=referencedNames(f)
  const value={format:'dsh-prompt-rules',version:1,...f}
  const json=JSON.stringify(value)
  const url=URL.createObjectURL(new Blob([json],{type:'application/json;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url;link.download=name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_')
  root.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }
 function verify(f){
  const ok=model.ensure
  ok([0,1,2].includes(f.type)&&Array.isArray(f.rs)&&Array.isArray(f.groups))
  model.unique(f.groups);model.unique(f.rs)
  ok(f.rs.every(x=>!x.fresh))
  const test=model.fresh()
  if(!f.type){
   ok(f.rs.length===1&&!f.groups.length&&f.rs[0].w!==-1)
   test.rules=[{...f.rs[0],g:3}]
  }else{
   if(f.type===1)ok(f.groups.length===1&&f.rs.every(r=>r.g===f.groups[0].id))
   test.rules=[...f.rs];test.groups=[...f.groups]
   if(f.type===1&&!by(f.groups,3))test.groups.push(model.fresh().groups[0])
  }
  test.workspaceNames=f.workspaceNames??[]
  if(f.type===2){
   if(f.notes!==undefined)f.notes=model.notes(f.notes)
   if(f.history!==undefined)test.history=f.history
   if(f.drafts!==undefined){
    ok(Array.isArray(f.drafts))
    for(const {id,d,r} of f.drafts){
     ok(r.id===id)
     if(r.fresh)test.rules.push(r)
     else ok(JSON.stringify(r)===JSON.stringify(by(f.rs,id)))
     test.drafts.push([id,d])
    }
    test.lost=f.lost??[]
   }else ok(f.lost===undefined)
  }else for(const k of ['drafts','lost','notes','history'])ok(f[k]===undefined)
  test.next=[...test.groups,...test.rules].reduce((n,r)=>Math.max(n,r.id+1),10)
  test.histID=test.history.reduce((n,h)=>Math.max(n,h.id+1),1)
  model.validate(test)
  return f
 }
 function openFile(f,name){
  files=[{...verify(f),name}];X.restore=0;io()
 }
 C.importFile=async t=>{
  const file=t.files[0]
  if(!file)return
  try{
   model.ensure(file.size<31000000,'文件过大')
   const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
   const f=raw.format==='dsh-prompt-rules'&&raw.version===1?raw:asFile((await request('legacy',{data:raw})).state)
   if(!closed)openFile(f,file.name)
  }catch{info('无法导入','请检查 JSON 完整性、版本和文件大小。原规则保持不变。',io)}
 }
 A.beforeRestore=async()=>{
  try{
   const data=await request('backup')
   openFile(asFile(data.state,data.notes),'上次完整恢复前的备份')
  }catch{info('无法加载','恢复前备份不可用。',io)}
 }
 const exportOptions=()=>X.type===0?formal():groups
 function exportFileName(){
  const list=exportOptions(),target=by(list,X.id)||list[0]
  return X.type===2?'DSH-Prompt-Rules-'+dateName()+'.backup.json':target?N(target)+(X.type===0?'.rule.json':'.group.json'):''
 }
 function io(){
  const importing=X.tab===0
  let body=''
  if(!importing){
   const list=exportOptions();if(!by(list,X.id))X.id=list[0]?.id??-1
   body=select('exportType','导出范围',kinds.map((x,i)=>[i,x]),X.type)
   if(X.type!==2)body+=list.length?select('exportTarget','导出对象',list.map(o=>[o.id,N(o)]),X.id):blank('暂无可导出的规则')
   else body+='<div><h4>附加内容</h4>'+dataOptions.map(([k,name])=>check('exportExtra:'+k,X[k],name)).join('')+'</div>'
   body+=soft('<div class="row">'+I('doc')+E(exportFileName())+'</div>'+tiny('UTF-8 JSON'))+end('exportNow',I('upload')+'导出',!exportFileName())
  }else{
   const f=pickFile()
   body=field('选择规则或配置文件','<input type="file" data-ch="importFile" accept="application/json,.json">')+(live.hasBackup?B('beforeRestore','读取上次恢复前的备份','ghost'):'')
   if(f){
    body+=tiny(E(f.name))
    body+=between(tiny(kinds[f.type]+' · '+f.rs.length+' 条规则')+tiny('UTF-8 JSON'))
    if(f.type===2)body+=stack(multi('merge',0,X.restore,'合并导入','保留本地内容，逐项处理冲突')+multi('merge',1,X.restore,'完整恢复','仅替换备份中包含的数据'))
    else if(!f.type)body+=select('destGroup','导入到分组',groups.map(g=>[g.id,g.n]),X.dest)
    else body+=soft('分组　'+E(f.groups[0].n)+(groups.some(g=>g.n===f.groups[0].n)?' · 合并到已有分组':' · 新建分组'))
    body+=end('readFile','下一步'+I('next'))
   }
  }
  panel('导入导出',tabs('ioTab',['导入','导出'],X.tab)+body,'medium')
 }
 A.files=(n,el)=>{files=[];X={tab:el?.dataset.act==='files:in'?0:1,type:dirRule()&&!dirRule().fresh?0:dir?.k==='folder'?1:2,id:dir?.id,history:true,drafts:false,notes:false,file:0,restore:0,dest:dirG()??3};io()}
 A.ioTab=n=>{X.tab=n;io()}
 C.exportType=t=>{X.type=+t.value;X.id=X.type===0?dirRule()?.id:dirG();io()}
 C.exportTarget=t=>{X.id=+t.value;io()}
 C.exportExtra=(t,k)=>{X[k]=t.checked}
 C.merge=t=>{X.restore=+t.value}
 C.destGroup=t=>X.dest=+t.value
 A.exportNow=()=>{
  let f
  if(X.type===2){
   f=localBack()
   dataOptions.forEach(([k])=>{if(!X[k])delete f[k]});if(!X.drafts)delete f.lost
  }else if(X.type===1){
   f={type:1,groups:[copy(group(X.id))],rs:copy(formal().filter(r=>r.g===X.id))}
  }else{
   const x=record(X.id)
   f={type:0,groups:[],rs:[{...x,w:scopeOf(x)}]}
  }
  download(f,exportFileName());close();flash('已请求保存 JSON 文件')
 }
 const maskFix=remapped
 const reassign=(f,to)=>{
  for(const x of [...f.rs,...f.groups])x.w=maskFix(x.w,to)
  for(const x of f.lost||[])x.w=maskFix(x.w,to)
  for(const h of f.history||[])h.rs.forEach(r=>r.w=maskFix(r.w,to))
  for(const v of f.drafts||[]){const original=v.d.base===base(v.r);v.d.edits.w=maskFix(v.d.edits.w,to);v.r.w=maskFix(v.r.w,to);if(original)v.d.base=base(v.r)}
 }
 const scopeEquals=(a,b)=>JSON.stringify(Array.isArray(a)?[...a].sort():a)===JSON.stringify(Array.isArray(b)?[...b].sort():b)
 const conflictType=(a,b)=>{
  const shared=a.g===b.g&&a.p===b.p&&scopeEquals(a.w,b.w)&&a.on===b.on
  if(a.n===b.n&&a.t===b.t&&shared)return '相同'
  if(a.uid&&a.uid===b.uid)return '版本冲突'
  if(a.n===b.n&&a.t!==b.t)return '同名冲突'
  if(shared&&a.t===b.t&&a.n!==b.n)return '疑似重复'
  return ''
 }
 A.readFile=()=>{
  const f=pickFile()
  if(f.error)return
  const ids=[...new Set(allScopes(f))],stale=ids.filter(id=>!spaces.includes(id))
  S={f:copy(f),restore:f.type===2&&!!X.restore,map:new Map(),names:new Map(f.workspaceNames||[]),stale,needsMap:!!stale.length,groups:[],conf:[],at:0,all:false}
  if(S.restore&&activeLock)return block(io)
  if(S.needsMap)mapPage();else scan()
 }
 function mapPage(){
  const body=S.stale.map((id,i)=>select('mapChoose:'+i,E(S.names.get(id)||id)+' · 未匹配',[[-1,'暂不关联'],...places.map((n,i)=>[i,n])],spaces.indexOf(S.map.get(id)))).join('')
  panel('匹配工作区','<p>未关联的范围将保留并暂不生效。</p>'+body+end('scan','下一步',false,'ioBack','上一步'))
 }
 C.mapChoose=(t,i)=>{if(+t.value===-1)S.map.delete(S.stale[i]);else S.map.set(S.stale[i],spaces[+t.value])}
 A.ioBack=io;A.scan=()=>scan()
 function scan(){
  const f=copy(S.f);S.use=f;reassign(f,S.map)
  S.add=[];S.duplicates=0;S.groups=[];S.conf=[];S.at=0
  if(S.restore)return reviewImport()
  function gMap(g){
   const local=groups.find(v=>v.n===g.n)
   if(local)return local.id
   const planned=S.groups.find(v=>v.n===g.n)
   if(planned)return planned.id
   const v={...g,id:S.next++};S.groups.push(v);return v.id
  }
  S.next=next
  for(const g of f.groups)gMap(g)
  for(const r of f.rs){
   const og=by(f.groups,r.g)
   r.g=f.type===0?X.dest:og?gMap(og):3
   const existing=group(r.g)
   if(og&&existing){
    if(r.w===-1&&!scopeEquals(og.w,existing.w))r.w=og.w
    if(!og.on&&existing.on)r.on=false
   }
   if(r.g===3&&r.w===-1)r.w=0
   const pool=formal()
   const local=pool.find(v=>r.uid&&v.uid===r.uid)||pool.find(v=>conflictType(v,r)==='相同')||pool.find(v=>conflictType(v,r))
   const why=local&&conflictType(local,r)
   if(why==='相同')S.duplicates++
   else if(why)S.conf.push({a:local,b:r,why,choice:-1})
   else S.add.push(r)
  }
  if(f.type===1&&!f.rs.length)gMap(f.groups[0])
  if(S.conf.length)conflicts();else reviewImport()
 }
 const goPrev=()=>S.needsMap?mapPage():io()
 A.prevImport=goPrev
 const how=['保留本地','使用导入','两者保留']
 function conflicts(){
  const item=S.conf[S.at],{a,b,why,choice}=item,resolved=S.conf.filter(o=>o.choice>=0).length
  const sidebar=S.conf.map((o,i)=>tab('conflict:'+i,'<span class="cut">'+E(o.b.n)+'</span><small class="row">'+(o.choice>=0?I('check')+how[o.choice]:o.why)+'</small>',i===S.at,'listpick')).join('')
  const title=between('<h4 class="heading">'+E(b.n)+'</h4>'+tiny(why))
  const gname=x=>group(x.g)?.n||by(S.groups,x.g)?.n||'未分组'
  const attrs=valChange('优先级',levels[a.p],levels[b.p])+valChange('分组',gname(a),gname(b))+valChange('范围',scopeName(a.w),scopeName(b.w))+valChange('开关',a.on?'启用':'停用',b.on?'启用':'停用')
  const main=title+'<div class="scroll stack">'+tiny('本地版本')+'<div class="diff">'+E(a.t)+'</div>'+tiny('导入版本 · 差异')+(a.n!==b.n?diffHTML(a.n,b.n):'')+diffHTML(a.t,b.t)+(attrs?soft(attrs):'')+'</div>'+
    row(how.map((n,i)=>tab('chooseConflict:'+i,n,i===choice,'ghost')).join(''))+check('allConflict',S.all,'应用于其余同类冲突')
  const last=resolved===S.conf.length
  panel('处理导入冲突',between(tiny(E(S.f.name))+tiny('已处理 '+resolved+' / '+S.conf.length))+sep+
   '<div class="split"><div class="rail">'+sidebar+'</div><div class="history-detail">'+main+'</div></div>'+sep+end('nextConflict',last?'查看导入变化':'下一条',choice<0,'previousConflict','上一步'),'large')
 }
 A.conflict=n=>{S.at=n;conflicts()}
 C.allConflict=t=>{S.all=t.checked;if(S.all&&S.conf[S.at].choice!==-1)A.chooseConflict(S.conf[S.at].choice)}
 A.chooseConflict=n=>{const x=S.conf[S.at];x.choice=n;if(S.all)S.conf.filter(o=>o.why===x.why&&o.choice===-1).forEach(o=>o.choice=n);conflicts()}
 A.previousConflict=()=>{if(S.at===0)goPrev();else{S.at--;conflicts()}}
 A.nextConflict=()=>{const next=S.conf.findIndex(x=>x.choice<0);if(next===-1)return reviewImport();S.at=next;conflicts()}
 A.reviewBack=()=>S.conf.length?conflicts():goPrev()
 function reviewImport(){
  const f=S.use
  let body='',off=false
  if(S.restore){
   const sums=dataOptions.map(([k,n])=>pair(n,!f[k]?'保留本地':f[k].length?'替换为 '+f[k].length+' 条':'<span class="bad">清空</span>')).join('')
   const destructive=dataOptions.some(([k])=>f[k]&&!f[k].length)||!f.rs.length
   body=soft(pair('规则及分组','替换为 '+f.rs.length+' 条规则')+pair('插件配置','替换')+sums+pair('宿主启用状态','保持不变'))+
    '<p>恢复前自动保留当前完整备份。失去关联的草稿可以另存。</p>'
   if(destructive){body+=check('confirmClear',false,'确认清空备份中为空的数据');off=true}
  }else{
   const changes=S.conf.filter(c=>c.choice===1)
   if(changes.some(o=>locked(o.a.id)))return block(conflicts)
   body=soft(pair('新增规则',S.add.length+S.conf.filter(o=>o.choice===2).length+' 条')+pair('更新规则',changes.length+' 条')+pair('保留本地',S.conf.filter(o=>o.choice===0).length+' 条')+pair('跳过重复',S.duplicates+' 条')+pair('新增分组',S.groups.length+' 个'))
   if(S.conf.length)body+=details('冲突处理结果',S.conf.map(o=>pair(E(o.b.n),how[o.choice])).join(''))
  }
  for(const id of S.stale)body+=pair(E(S.names.get(id)||id),S.map.has(id)?E(wsNames.get(S.map.get(id))):'保留关联，暂不生效')
  panel(S.restore?'确认完整恢复':'确认导入',tiny(E(f.name))+body+end('applyImport',S.restore?'确认恢复':'确认导入',off,'reviewBack','上一步',S.restore))
 }
 C.confirmClear=t=>act('applyImport').disabled=!t.checked
 A.applyImport=()=>{
  if(!checkStorage())return
  const f=S.use
  if(S.restore){
   if(writing||desired!==saved){flash('请等待当前修改写入完成');return}
   const oldDrafts=localBack().drafts,prior=groups
   if(!f.history&&history.length){
    // A restored file and a retained local history can use the same row
    // number for unrelated rules. Match stable identifiers before comparing.
    const ids=new Map([...history.flatMap(h=>h.rs),...rules].filter(r=>r.uid).map(r=>[r.uid,r.id]))
    const restored=new Map()
    for(const r of f.rs){
     const id=ids.get(r.uid)??next++
     restored.set(r.id,id);r.id=id
    }
    for(const item of f.drafts||[]){
     item.id=restored.get(item.id)??next++
     item.r.id=item.id
    }
   }
   restore=true
   groups=copy(f.groups);rules=copy(f.rs)
   if(f.history)history=copy(f.history)
   if(f.notes)historyNotes=notes=copy(f.notes)
   if(f.drafts)lost=copy(f.lost||[])
   drafts.clear()
   for(const {id,d,r} of f.drafts||oldDrafts){
    const match=f.drafts?record(id):rules.find(x=>x.uid&&x.uid===r.uid)
    if(r.fresh&&f.drafts){rules.push(copy(r));drafts.set(id,copy(d))}
    else if(match){
     const data=copy(d)
     if(match.g===3&&data.edits.w===-1)data.edits.w=by(prior,r.g)?.w||0
     drafts.set(match.id,data)
    }else lost.push({...r,...d.edits,on:false,g:3,w:d.edits.w===-1?by(prior,r.g)?.w||0:d.edits.w})
   }
   histID=history.reduce((n,h)=>Math.max(n,h.id+1),histID)
   next=[...groups,...rules,...history.flatMap(h=>h.rs)].reduce((n,x)=>Math.max(n,x.id+1),next)
   expanded=new Set(groups.map(x=>x.id));activeLock=false;preview=false;cur=rules[0]?.id??-1
  }else{
   if(S.add.length||S.conf.some(c=>c.choice>0))snapshot('合并导入')
   groups.splice(groups.indexOf(group(3)),0,...copy(S.groups))
   next=S.next
   const add=(x,dup=false)=>{
    const uid=dup||!x.uid||rules.some(r=>r.uid===x.uid)?uuid():x.uid
    const old=history.flatMap(h=>h.rs).find(v=>v.uid===uid)
    const id=old&&!record(old.id)?old.id:next++
    rules.push({...x,n:dup&&rules.some(v=>v.n===x.n)?x.n+'（导入）':x.n,id,uid})
   }
   S.add.forEach(x=>add(x))
   S.conf.forEach(c=>{
    if(c.choice===1){
     const d=drafts.get(c.a.id)
     if(d&&d.edits.w===-1&&c.b.g===3)d.edits.w=grp(c.a).w
     Object.assign(c.a,c.b,{id:c.a.id,uid:c.a.uid||uuid()})
    }
    if(c.choice===2)add(c.b,true)
   })
   S.groups.forEach(g=>expanded.add(g.id))
  }
  for(const [id,n] of S.names)if(!spaces.includes(id))wsNames.set(id,n)
  cap();close(false);clearQuery();align();syncPage()
  flash(S.restore?'正在恢复配置…':'合并完成')
  drawSafeDraft()
  files=[];S={}
 }
 layer.addEventListener('toggle',()=>fit(),true)
 root.addEventListener('click',e=>{
  if(e.target===layer){close();return}
  const el=e.target.closest('button[data-act]');if(!el||el.disabled)return
  const [k,x]=el.dataset.act.split(':')
  if(!A[k])return
  A[k](Number(x),el,e);remember()
 })
 root.addEventListener('input',e=>{
  const t=e.target;if(t.dataset.input)F[t.dataset.input]?.(t)
 })
 root.addEventListener('change',e=>{
  const t=e.target,[k,n]=(t.dataset.flag||t.dataset.ch||'').split(':')
  if(!C[k])return
  C[k](t,Number.isNaN(+n)?n:+n);remember()
 })
 root.addEventListener('keydown',e=>{
  if(!layer.hidden){
   if(e.key==='Escape'){e.preventDefault();close()}
   if(e.target.matches('[data-input=gName]')&&e.key==='Enter'){e.preventDefault();act('groupOK')?.click()}
   if(e.key==='Tab'){
    const els=[...layer.querySelectorAll('button:not([disabled]),input,select,summary')].filter(t=>t.getClientRects().length)
    if(els.length&&((e.shiftKey&&document.activeElement===els[0])||(!e.shiftKey&&document.activeElement===els.at(-1)))){
     e.preventDefault();(e.shiftKey?els.at(-1):els[0]).focus()
    }
   }
   return
  }
  if(!e.isComposing&&!e.repeat&&(e.ctrlKey||e.metaKey)&&(e.key==='Enter'||e.key.toLowerCase()==='s')){e.preventDefault();if(!preview&&current()){A.commit();remember()}}
  else if(e.key==='Escape'&&dragging)stopDrag()
  else if(e.key==='Escape'&&preview&&!e.target.matches('[type=search]'))A.back()
  else if(e.target.matches('.rp-name')&&e.key==='Enter'&&!e.isComposing){e.preventDefault();$('.rp-copy').focus()}
 })
 draw();drawSafeDraft()
 let width=root.clientWidth
 const observer=new ResizeObserver(()=>{if(width!==root.clientWidth){width=root.clientWidth;fit()}})
 observer.observe(root)
 const keep=setInterval(()=>{if(activeLock)lease()},25000)
 const leave=()=>{activeLock=false;remember();lease()}
 window.addEventListener('pagehide',leave)
 return ()=>{
  closed=true;observer.disconnect();clearInterval(keep);clearTimeout(flashTimer);clearTimeout(expandDelay)
  window.removeEventListener('pagehide',leave)
  remember()
  lease()
 }
}
