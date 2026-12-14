import {reconcileWindow} from './reconciliation.js'

// The mock provider binds every lookup to the original identity and never submits a purchase.
// 模拟服务只按原单查询，不重复下单。
export const identity = o => JSON.stringify([o.netuid??null,o.provider,o.serviceHotkey??null,o.order])
export const pending = o => o.status==='pending'||o.status==='conflict'
export function simulatedReceipt(o, now) {
  if(!o.readyAt || now<o.readyAt) return null
  return {key:identity(o),rid:'sim:'+identity(o),finalized:true,charge:o.units,revision:1}
}
export function record(s,agent,event,order,service,at=Date.now(),details={}) {
  s.events.unshift({at,agent:agent.name,event,order,...service,...details})
}
export function takeover(s, from, next, now, reason, people) {
  let changed=false
  for(const o of s.orders) {
    if(!pending(o))continue
    const current=people?.get(o.handler)
    if(!from.has(o.handler) && !(people && o.handler!==company.id &&
      (!current || (current.scope!=null && current.scope!==o.netuid))))continue
    changed=true
    const previous=o.handler
    o.handler=next.scope==null||next.scope===o.netuid?next.id:company.id
    o.history??=[]
    o.history.push({previous,handler:o.handler,at:now,reason})
    if(o.readyAt) o.nextCheck=now
  }
  return changed
}
export function reconcile(o, receipt, now, refund) {
  o.checks=(o.checks||0)+1
  o.lastCheck=now
  const retry=now+Math.min(60000,1000*2**Math.min(o.checks,6))
  if(pending(o))o.nextCheck=retry
  if(!receipt?.finalized) return 'WAIT'
  const revision=receipt.revision
  if(!Number.isSafeInteger(revision)||revision<1) return 'INVALID'
  if(revision<(o.revision||0)) return 'STALE'
  const [result]=reconcileWindow([{key:identity(o),limit:o.units}],()=>receipt)
  if(revision===o.revision&&o.status!=='conflict'&&result.status==='settled'&&
      receipt.charge===o.charged&&receipt.rid===o.receipt?.rid) return 'DUPLICATE'
  o.evidence??=[]
  o.evidence.push({...receipt,at:now})
  const disputed=result.status!=='settled'||revision===o.revision
  const before=pending(o)?o.units:o.charged
  const after=disputed?o.units:receipt.charge
  refund(o,before-after)
  o.revision=revision
  o.status=disputed?'conflict':after?'settled':'released'
  o.charged=disputed?0:after
  if(disputed)o.nextCheck=retry
  else {
    o.receipt={...receipt,id:receipt.rid,charged:after,simulation:true}
    delete o.nextCheck
  }
  return o.status
}
export const company={id:'owner',name:'企业'}
export function followUp(s, now, refund, lookup=simulatedReceipt) {
  let changed=false
  const agents=new Map(s.agents.map(a=>[a.id,a]))
  for(const o of s.orders) {
    if(!pending(o)||!o.readyAt||o.nextCheck>now) continue
    let receipt
    try { receipt=lookup(o,now) } catch { receipt=null }
    const event=reconcile(o,receipt,now,refund)
    record(s,agents.get(o.handler)||company,event,o.order,
      {netuid:o.netuid,provider:o.provider,serviceHotkey:o.serviceHotkey},now)
    changed=true
  }
  return changed
}

// Reduce a revision set before posting. Conflicting top revisions are never briefly released.
// 先归并整组修订，再一次性入账，避免暂时错误释放。
export function reconcileSet(o,receipts,now,refund) {
  if(!receipts.length)return reconcile(o,null,now,refund)
  const revision=Math.max(...receipts.map(r=>r.revision))
  const newest=receipts.filter(r=>r.revision===revision)
  const r=newest[0]
  if(newest.some(x=>x.key!==r.key||x.rid!==r.rid||x.charge!==r.charge||x.finalized!==r.finalized)){
    o.disputed=newest
    return reconcile(o,{...r,charge:null,finalized:true},now,refund)
  }
  return reconcile(o,r,now,refund)
}
