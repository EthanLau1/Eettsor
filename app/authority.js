// Shared by the HTTP gateway, cluster demo and offline load runner.
// 网关、集群演练与离线压力测试共享同一套授权和预留规则。
import {identity,company,takeover,pending} from './obligations.js'
import {services} from './services.js'

export class Refusal extends Error {
  constructor(reason, status = 409) {
    super(reason)
    this.status = status
  }
}
export function requireThat(ok, reason, status = 400) {
  if (!ok) throw new Refusal(reason, status)
}

export function book(s) {
  s.budget??=1000000
  s.sequence??=0
  s.remaining??=s.budget-s.orders.reduce((n,o)=>n+(pending(o)?o.units:o.charged??o.receipt?.charged??0),0)
  // Polls and expiry checks do not need an order index. Build it only on first use.
  let orders
  return {s, people:new Map(s.agents.map(a=>[a.id,a])),
    get orders(){ return orders ??= new Map(s.orders.map(o=>[identity(o),o])) }}
}
function chain(b,id){
  const out=[]
  while(id){
    const a=b.people.get(id)
    if(!a||out.length>=b.people.size)throw new Refusal('INVALID_CHAIN')
    out.push(a)
    id=a.parent
  }
  return out
}
const active=(a,now)=>!a.revoked&&!a.paused&&!(a.until<=now)
export function delegate(b,spec,now) {
  const {id,name,parent,limit,until,scope,role='spend',automatic=false}=spec
  const ancestors=chain(b,parent)
  if(!id||id==='owner'||b.people.has(id)||!Number.isSafeInteger(limit)||limit<=0||
     !Number.isSafeInteger(until)||until<=now||until>b.s.expires||limit>b.s.budget||
     !['spend','review'].includes(role)||scope!=null&&!services.some(x=>x.netuid===scope)||
     ancestors.some(a=>!active(a,now)||a.role==='review'||a.limit<limit||a.until<until||
       a.scope!=null&&scope!==a.scope)) throw new Refusal('INVALID_GRANT')
  const agent={id,name,parent:parent||null,limit,left:limit,until,scope,role,automatic,
    grantedAt:now,version:++b.s.sequence,revoked:false}
  if(spec.approval===true || ancestors.some(a=>a.approval)) agent.approval=true
  b.people.set(id,agent)
  b.s.agents.push(agent)
  return agent
}
export function authorize(b,id,service,order,units,at,approved=false) {
  if(!b.people.has(id)) return 'DENY_REVOKED'
  const path=chain(b,id)
  if(path.some(a=>!active(a,at)))return 'DENY_REVOKED'
  if(path.some(a=>a.role==='review'||a.scope!=null&&a.scope!==service.netuid))return 'DENY_SCOPE'
  const key=identity({...service,order})
  const orders=b.orders,old=orders.get(key)
  if(old)return old.origin===id&&old.units===units?'REPLAY':'DENY_DUPLICATE'
  if(b.s.frozen)return 'DENY_FROZEN'
  if(!Number.isSafeInteger(units)||units<=0||b.s.remaining<units||path.some(a=>a.left<units))return 'DENY_LIMIT'
  if(path.some(a=>a.approval) && !approved) return 'REVIEW_REQUIRED'
  const o={...service,order,units,at,origin:id,handler:id,status:'pending',sequence:++b.s.sequence,
    grants:path.map(a=>[a.id,a.version??0])}
  if(path[0].automatic)Object.assign(o,{readyAt:at+2500,nextCheck:at+1000})
  for(const a of path)a.left-=units
  b.s.remaining-=units
  b.s.orders.push(o)
  orders.set(key,o)
  return 'ALLOW'
}
export function adjust(b,o,credit) {
  for(const a of chain(b,o.origin))a.left+=credit
  b.s.remaining+=credit
}
export function stop(b,ids,now,reason='revoked',successor) {
  const affected=new Set(ids)
  for(const id of ids) if(!b.people.has(id))throw new Refusal('INACTIVE')
  // Parents always predate their children. Walk by dependency, regardless of storage order.
  const next=successor?b.people.get(successor):company
  const targets=b.s.agents.filter(a=>!a.revoked&&chain(b,a.id).some(p=>affected.has(p.id)))
  for(const a of targets)affected.add(a.id)
  const version=++b.s.sequence
  for(const a of targets){
    if(reason==='paused')a.paused=true
    else a.revoked=true
    Object.assign(a,{stoppedAt:now,stopVersion:version,reason,remote:'unverified'})
  }
  for (const r of b.s.requests??[]) {
    if (r.status==='waiting' && affected.has(r.origin))
      Object.assign(r,{status:'cancelled',decidedAt:now,reason})
  }
  takeover(b.s,affected,next&&active(next,now)&&!affected.has(next.id)?next:company,now,reason)
  return targets
}
