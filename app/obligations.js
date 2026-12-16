import {identity,validReceipt} from './services.js'
export {identity}

// The mock provider binds every lookup to the original identity and never submits a purchase.
// 模拟服务只按原单查询，不重复下单。
export const pending = o => o.status==='pending'||o.status==='conflict'
export function simulatedReceipt(o, now) {
  if(!o.readyAt || now<o.readyAt) return null
  const key=identity(o)
  return {key,rid:'sim:'+key,finalized:true,charge:o.units,revision:1}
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
  const retry=()=>now+Math.min(60000,1000*2**Math.min(o.checks,6))
  const held=pending(o)
  const waiting=reason=>{
    if(held)o.nextCheck=retry()
    return reason
  }
  if(!receipt?.finalized) return waiting('WAIT')
  const revision=receipt.revision
  if(!Number.isSafeInteger(revision)||revision<1) return waiting('INVALID')
  if(revision<(o.revision||0)) return waiting('STALE')
  const valid=validReceipt(receipt,identity(o),o.units)
  if(revision===o.revision&&o.status!=='conflict'&&valid&&
      receipt.charge===o.charged&&receipt.rid===o.receipt?.rid) return waiting('DUPLICATE')
  const disputed=!valid||revision===o.revision
  if(disputed)o.nextCheck=retry()
  o.evidence??=[]
  o.evidence.push({...receipt,at:now})
  const before=held?o.units:o.charged
  const after=disputed?o.units:receipt.charge
  refund(o,before-after)
  o.revision=revision
  o.status=disputed?'conflict':after?'settled':'released'
  o.charged=disputed?0:after
  if(!disputed){
    o.receipt={...receipt,id:receipt.rid,charged:after,simulation:true}
    if('nextCheck' in o)delete o.nextCheck
  }
  return o.status
}
export const company={id:'owner',name:'企业'}
export function followUp(s, now, refund, lookup=simulatedReceipt, agents=new Map(s.agents.map(a=>[a.id,a]))) {
  const batch=[]
  for(const o of s.orders) {
    if(!pending(o)||!o.readyAt||o.nextCheck>now) continue
    let receipt
    try { receipt=lookup(o,now) } catch { receipt=null }
    const event=reconcile(o,receipt,now,refund)
    const {order,netuid,provider,serviceHotkey}=o
    batch.push({at:now,agent:(agents.get(o.handler)||company).name,event,order,netuid,provider,serviceHotkey})
  }
  // Prepend once, newest first even when timestamps tie. 批量写入，保持同一时刻的原顺序。
  if(!batch.length)return false
  s.events=batch.reverse().concat(s.events)
  return true
}

// Reduce a revision set before posting. Conflicting top revisions are never briefly released.
// 先归并整组修订，再一次性入账，避免暂时错误释放。
export function reconcileSet(o,receipts,now,refund) {
  if(!receipts.length)return reconcile(o,null,now,refund)
  if(receipts.length===1 && Number.isSafeInteger(receipts[0].revision))
    return reconcile(o,receipts[0],now,refund)
  let revision=-Infinity
  for(const r of receipts) revision=Math.max(revision,r.revision)
  const newest=receipts.filter(r=>r.revision===revision)
  const first=newest[0]
  if(newest.some(r=>r.key!==first.key||r.rid!==first.rid||r.charge!==first.charge||r.finalized!==first.finalized)){
    o.disputed=newest
    return reconcile(o,{...first,charge:null,finalized:true},now,refund)
  }
  return reconcile(o,first,now,refund)
}
