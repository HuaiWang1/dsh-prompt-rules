import { digestJson } from '../rules/digest.js'
import { validateState as validateV1 } from '../storage/schema.js'
import { createModel } from './model.js'
import { readSessionModes } from '../host/modes.js'

const model = createModel()
const known = new Map([['ptc','智能体模式'],['chat','聊天模式'],['standard','传统模式']])
const codeError = (code) => Object.assign(new Error(code), {code:'PROMPT_RULES_'+code})
const messages = {
  storage: ['存储异常','本地写入失败，请检查磁盘空间和目录权限后重试。'],
  inspection: ['兼容性检查异常','未能核实会话绑定或注册提示词。请检查宿主模式。'],
  composition: ['规则组合失败','未追加规则。请检查配置后重试。'],
  workspace: ['工作区不可用','仅使用全局规则。请检查工作区关联。'],
  restore: ['恢复失败','已尝试恢复原数据，请核对恢复前备份。'],
  migration: ['旧版配置无法读取','原始数据已保留，请检查备份。']
}
const compact = r => ({id:r.id,n:r.n})
const ruleTable = state => state.rules.filter(r=>!r.fresh)
const checkNote = notes=>model.notes(notes)
export function importState(raw) {
  const input=raw?.unit?.name==='dsh_prompt_rules'||raw?.unit?.name==='dsh_nsfw'?raw.tables?.state?.current:raw
  if (input?.schemaVersion===1) {
    validateV1(input)
    return model.oldLibrary(input)
  }
  return model.validate(input)
}

export class Library {
  constructor(store,logStore,ctx) {
    this.store=store
    this.logStore=logStore
    this.logError=!logStore
    this.ctx=ctx
    this.listeners=new Set()
    this.queue=Promise.resolve()
    this.definitions=[{name:'prompt-rules:rules',order:20000}]
    this.records=[]
    this.logRevision=null
    this.noted=null
    this.last=null
    this.editors=new Map()
  }
  async init(){
    if(this.state)return
    const original=await this.store.read()
    if(!original){
      this.state=model.fresh()
      await this.store.write(this.state,{expectedRevision:null})
    }else{
      const state=importState(original)
      if(original.schemaVersion===1){
        await this.backup(original)
        state.revision=original.revision+1
        await this.store.write(state,{expectedRevision:original.revision})
      }
      this.state=state
    }
    if(this.logStore)try{
      const doc=await this.logStore.read()
      this.logRevision=doc?.revision??null
      if(doc?.schemaVersion===2)this.records=checkNote(doc.records)
      else if(doc?.schemaVersion>2)throw codeError('VALIDATION')
      else await this.writeNotes([])
    }catch{this.logError=true}
  }
  async backup(state=this.state){
    await this.store.domain.table('state').put('beforeRestore',structuredClone({...state,backupRecords:this.records}))
  }
  async writeNotes(records){
    if(!this.logStore||this.logError)throw codeError('STORAGE_UNAVAILABLE')
    const revision=(this.logRevision??0)+1
    await this.logStore.write({schemaVersion:2,revision,records:checkNote(records)},{expectedRevision:this.logRevision})
    this.logRevision=revision
    this.records=records
  }
  onChange(cb){this.listeners.add(cb);return ()=>this.listeners.delete(cb)}
  getState(){return structuredClone(this.state)}
  getCurrent(){return this.state}
  enqueue(task){
    const job=this.queue.then(task)
    this.queue=job.catch(()=>{})
    return job
  }
  problem(kind){
    if(this.closed||!messages[kind])return
    const now=Date.now()
    if(this.noted?.kind===kind&&now-this.noted.time<2000)return
    this.noted={kind,time:now}
    this.enqueue(async()=>{
      const [t,msg]=messages[kind]
      const rows=structuredClone(this.records)
      const at=new Date(now).toLocaleString('zh-CN',{hour12:false})
      if(rows[0]?.t===t){rows[0].count++;rows[0].at=at}
      else rows.unshift({t,msg,at,count:1})
      await this.writeNotes(rows.slice(0,50))
    }).catch(()=>{this.logError=true})
  }
  registry(){
    try{return this.ctx.get?.('workspaceRegistry')??this.ctx.workspaceRegistry}catch{return null}
  }
  roster(){
    try{
      const reg=this.registry()
      return (reg?.list()??[]).map((w,i)=>({
        id:String(w.id),name:String(w.title||reg.environments?.mainDirectory(w.defaultEnvironmentId)?.split(/[\\/]/).pop()||('工作区 '+(i+1)))
      }))
    }catch{return []}
  }
  workspace(agent){
    try{
      const reg=this.registry(),session=agent?.session?.id??agent?.id
      if(session==null||!reg)return null
      const id=reg.resolveBySession(session)?.id
      if(id==null||!reg.get(id))return null
      return String(id)
    }catch{return null}
  }
  check(a,presetId,assembly){
    if(assembly?.sections?.some(s=>s.name===this.definitions[0].name))return {...a,eligible:false,reason:'section-name-collision'}
    if(!known.has(presetId)||presetId==='chat')return {...a,eligible:false,reason:'complete-preset'}
    return a
  }
  update(s){
    const active=ruleTable(s).filter(r=>r.on&&s.groups.find(g=>g.id===r.g)?.on)
    const compositionDigest=digestJson({groups:s.groups,active})
    if(compositionDigest!==this.compositionDigest)this.last=null
    this.compositionDigest=compositionDigest
    return {sections:active.length?this.definitions:[],compositionDigest}
  }
  render(record){
    if(!record.bindingVerified||!record.assessment?.eligible||record.presetId==='chat')return ''
    const workspace=this.workspace(record.agent)
    const out=model.compose(this.state.groups,this.state.rules,workspace,record.presetId)
    this.last={time:Date.now(),workspace,presetId:record.presetId,
      added:out.added.map(compact),skipped:out.skipped.map(({r,reason})=>({r:compact(r),reason}))}
    return out.content
  }
  async modes(){
    try{
      const m=await readSessionModes(this.ctx.agentPresets)
      const rows=m.rows.filter(r=>r.offered&&known.has(r.id))
      const snap=await this.adapter.declarationSnapshot(rows)
      const modes=[]
      for(const r of rows){
        let eligible=false
        if(r.id!=='chat')try{const item=await this.adapter.inspectDeclaredPreset(r.id,snap);eligible=!!item.assessment.eligible&&!item.broken}catch{}
        modes.push({id:r.id,n:known.get(r.id),eligible})
      }
      return {modes,defaultId:m.defaultId}
    }catch{return {modes:[],defaultId:null}}
  }
  status(){
    const live=this.adapter.status().agents
    return {workspaces:this.roster(),last:this.last,notes:this.records,logError:!!this.logError,
      active:live.filter(x=>x.status==='attached').length,
      failed:live.some(x=>x.status==='error'||x.error),
      duplicate:live.some(x=>x.attachedSections.length!==new Set(x.attachedSections).size||x.reason==='section-name-collision'),
      hasBackup:!!this.store.domain.table('state').get('beforeRestore')}
  }
  track(client,lock){
    if(typeof client!=='string'||!client)return
    if(Number.isSafeInteger(lock))this.editors.set(client,{lock,until:Date.now()+65000})
    else this.editors.delete(client)
  }
  async save(args){
    const previous=this.state
    if(args.revision!==previous.revision)throw codeError('REVISION_CONFLICT')
    const next=model.validate(structuredClone(args.state))
    next.revision=previous.revision+1
    next.pluginVersion='0.4.0'
    for(const [client,entry] of this.editors){
      if(entry.until<Date.now()){this.editors.delete(client);continue}
      if(client===args.client)continue
      const extract=s=>[s.rules.find(r=>r.id===entry.lock),s.drafts.find(([id])=>id===entry.lock)]
      if(digestJson(extract(next))!==digestJson(extract(previous)))throw codeError('REVISION_CONFLICT')
    }
    const incomingNotes=args.notes===undefined?undefined:checkNote(args.notes)
    if(args.restore)await this.backup()
    const notes=this.records
    try{
      if(incomingNotes!==undefined)await this.writeNotes(incomingNotes)
      await this.store.write(next,{expectedRevision:previous.revision})
    }catch(error){
      if(this.records!==notes)try{await this.writeNotes(notes)}catch{this.logError=true}
      this.problem(args.restore?'restore':'storage')
      throw error
    }
    this.state=next
    this.track(args.client,args.lock)
    for(const f of this.listeners)f(next)
    return {revision:next.revision}
  }
  async dispatch(action,args={}){
    if(this.closed)throw codeError('STORAGE_CLOSED')
    switch(action){
      case 'load': {
        await this.queue
        const roster=await this.modes()
        return {...roster,...this.status(),state:this.getState()}
      }
      case 'status':return this.status()
      case 'environment':return {...await this.modes(),...this.status()}
      case 'lease':this.track(args.client,args.lock);return {}
      case 'save':return this.enqueue(()=>this.save(args))
      case 'clearLog':return this.enqueue(async()=>{await this.writeNotes([]);return {}})
      case 'backup':{
        const raw=this.store.domain.table('state').get('beforeRestore')
        if(!raw)throw codeError('NOT_FOUND')
        const {backupRecords,...image}=raw
        return {state:importState(image),notes:checkNote(backupRecords??[])}
      }
      case 'legacy':return {state:importState(args.data)}
      default:throw codeError('API_UNKNOWN_ACTION')
    }
  }
  async close(){
    if(this.closed)return
    this.closed=true
    await this.queue
    await Promise.all([this.store.close(),this.logStore?.close()])
  }
}
