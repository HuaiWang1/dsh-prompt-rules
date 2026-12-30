// Shared by the desktop host and the generated settings bundle. No DSH globals.
export function createModel() {
  const names = ['高','普通','低']
  const UNGROUPED = 3
  const builtin = () => ({id: UNGROUPED,n:'未分组',w:0,on:true})
  const fresh = () => ({
    schemaVersion:2, pluginVersion:'0.4.0',revision:0,groups:[builtin()],
    rules:[],drafts:[],lost:[],history:[],workspaceNames:[],next:10,histID:1
  })
  function fail(msg='配置格式或数据完整性检查失败') {
    throw Object.assign(new Error(msg),{code:'PROMPT_RULES_VALIDATION'})
  }
  function ensure(ok,msg) { if(!ok) fail(msg) }
  const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
  const str=x=>typeof x==='string'
  const id=x=>Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER
  const text=x=>str(x)&&!!x.trim()
  function unique(arr) {
    ensure(Array.isArray(arr)&&arr.every(x=>obj(x)&&id(x.id)))
    ensure(new Set(arr.map(x=>x.id)).size===arr.length,'存在重复的编号')
  }
  function checkScope(w,inherit) {
    ensure(w===0 || (inherit&&w===-1) || (Array.isArray(w)&&w.length>0&&w.every(text)&&new Set(w).size===w.length),'生效范围无效')
  }
  function checkFields(x,loose=false) {
    ensure(obj(x)&&[0,1,2].includes(x.p)&&(loose?str:text)(x.n)&&(loose?str:text)(x.t),'规则属性不完整')
    checkScope(x.w,true)
  }
  function checkRule(r,loose=false){
    checkFields(r,loose)
    ensure(id(r.g)&&typeof r.on==='boolean'&&(!('uid'in r)||text(r.uid))&&(!('fresh'in r)||typeof r.fresh==='boolean'))
  }
  function validate(s){
    ensure(obj(s)&&s.schemaVersion===2&&id(s.revision)&&id(s.next)&&id(s.histID),'版本不兼容')
    unique(s.groups);unique(s.rules);unique(s.history)
    ensure(s.groups.some(g=>g.id===UNGROUPED&&g.n==='未分组'&&g.w===0&&g.on===true),'缺少未分组目录')
    const gs=new Set(s.groups.map(g=>g.id))
    ensure(new Set(s.groups.map(g=>g.n)).size===s.groups.length,'分组名称重复')
    for(const g of s.groups){ensure(text(g.n)&&typeof g.on==='boolean');checkScope(g.w,false)}
    ensure(Array.isArray(s.drafts)&&Array.isArray(s.lost)&&Array.isArray(s.workspaceNames))
    for(const pair of s.workspaceNames)ensure(Array.isArray(pair)&&pair.length===2&&pair.every(str))
    const ids=new Map(s.rules.map(r=>[r.id,r]))
    const uids=s.rules.map(r=>r.uid).filter(Boolean)
    ensure(new Set(uids).size===uids.length,'规则标识重复')
    const seen=new Set()
    for(const pair of s.drafts){
      ensure(Array.isArray(pair)&&pair.length===2&&ids.has(pair[0])&&!seen.has(pair[0]))
      seen.add(pair[0]);const d=pair[1]
      ensure(obj(d)&&str(d.base));checkFields(d.edits,true)
      ensure(ids.get(pair[0]).g!==UNGROUPED||d.edits.w!==-1)
    }
    for(const r of s.rules){
      ensure(gs.has(r.g)&&(!r.fresh||seen.has(r.id))&&(r.g!==UNGROUPED||r.w!==-1))
      checkRule(r,!!r.fresh)
    }
    for(const r of s.lost){checkRule(r,true);ensure(r.g===UNGROUPED&&r.w!==-1&&!r.on)}
    for(const h of s.history){
      ensure(typeof h.pin==='boolean'&&text(h.label)&&str(h.time)&&str(h.day)&&Number.isFinite(h.at))
      unique(h.rs)
      for(const x of h.rs){checkRule(x);ensure(!x.fresh)}
    }
    ensure(s.history.filter(h=>!h.pin).length<=30,'普通历史版本超出保留数量')
    ensure(s.history.every(h=>h.id<s.histID),'历史版本编号无效')
    ensure([...s.groups,...s.rules].every(x=>x.id<s.next),'目录编号无效')
    return s
  }
  function notes(log) {
    ensure(Array.isArray(log)&&log.length<=50)
    return log.map(x=>{
      ensure(obj(x)&&text(x.t)&&str(x.msg)&&text(x.at)&&id(x.count)&&x.count>0)
      return {t:x.t,msg:x.msg,at:x.at,count:x.count}
    })
  }
  const scope=(r,g)=>r.w===-1?g.w:r.w
  function compose(groups,rules,workspace,mode='ptc',allowed=true) {
    const index=new Map(groups.map((g,i)=>[g.id,{...g,index:i}]))
    const added=[],skipped=[],seen=new Map()
    const enabled=[]
    for(const r of rules){
      if(r.fresh)continue
      const g=index.get(r.g)
      const w=g?scope(r,g):null
      let reason=mode==='chat'?'聊天模式保留原始提示词':!allowed?'会话模式不兼容':
        !g?.on?'分组已停用':!r.on?'规则已停用':w!==0&&!(Array.isArray(w)&&workspace&&w.includes(workspace))?'工作区不匹配':''
      if(reason)skipped.push({r,reason})
      else enabled.push(r)
    }
    enabled.sort((a,b)=>a.p-b.p||index.get(a.g).index-index.get(b.g).index)
    for(const r of enabled){
      if(seen.has(r.t))skipped.push({r,reason:'与「'+seen.get(r.t).n+'」正文重复'})
      else{seen.set(r.t,r);added.push(r)}
    }
    const content=added.map(r=>'【'+names[r.p]+'优先级】'+r.n+'\n'+r.t).join('\n\n')
    return {added,skipped,content}
  }
  function oldLibrary(input){
    const s=fresh(),ids=new Map(),order=['base','custom']
    const legacyGroup={base:1,custom:2}
    const toRules=(xs,layer)=>[...xs].sort((a,b)=>b.priority-a.priority||a.order-b.order).map(x=>{
      ensure(text(x.id)&&text(x.name)&&str(x.text)&&Number.isInteger(x.priority)&&typeof x.enabled==='boolean')
      if(!ids.has(x.id))ids.set(x.id,s.next++)
      const extra=[x.appliesTo?.trim()?'适用任务：'+x.appliesTo:'',x.trigger?.trim()?'触发条件：'+x.trigger:''].filter(Boolean)
      return {id:ids.get(x.id),uid:'v1:'+x.id,n:x.name,t:[...extra,x.text].join('\n'),g:legacyGroup[layer],on:x.enabled,p:x.kind==='boundary'||x.priority>=80?0:x.priority<30?2:1,w:-1}
    })
    ensure(input?.schemaVersion===1&&input.base?.rules&&input.custom?.rules)
    s.groups.unshift({id:1,n:'基础规则',w:0,on:true},{id:2,n:'自定义规则',w:0,on:true})
    s.rules=order.flatMap(k=>toRules(input[k].rules,k))
    const events=order.flatMap(k=>(input.history?.[k]||[]).map(h=>({k,h}))).sort((a,b)=>a.h.createdAt-b.h.createdAt)
    const layers={base:[],custom:[]}
    for(const {k,h} of events){
      layers[k]=toRules(h.rules,k)
      if(!h.pinned&&h.reason==='initial'&&!h.rules.length)continue
      const d=new Date(h.createdAt)
      s.history.unshift({id:s.histID++,label:h.label||'旧版 · '+(k==='base'?'基础规则':'自定义规则'),at:h.createdAt,day:d.toLocaleDateString('zh-CN'),time:d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}),pin:!!h.pinned,rs:[...layers.base,...layers.custom]})
    }
    let count=0
    s.history=s.history.filter(h=>h.pin||++count<=30)
    return validate(s)
  }
  return {fresh,validate,notes,scope,compose,oldLibrary,ensure,checkRule,checkScope,unique}
}
