import {book,delegate,authorize,adjust,stop,Refusal} from './authority.js'
import {company,identity,record,reconcile,takeover,followUp} from './obligations.js'
import {services} from './services.js'

export function advance(s,now=Date.now(),b=book(s)) {
  const expired=s.agents.filter(a=>!a.revoked&&a.until<=now).map(a=>a.id)
  if(expired.length) for(const a of stop(b,expired,now,'expired',s.successor)) record(s,a,'EXPIRED',null,null,now)
  // Older records may have been assigned to a reviewer outside their service scope.
  const invalid=new Set(s.agents.filter(a=>a.revoked||a.paused).map(a=>a.id))
  const recovered=takeover(s,invalid,company,now,'recovery',b.people)
  const changed=followUp(s,now,(o,v)=>adjust(b,o,v),undefined,b.people)
  s.frozen=s.orders.some(o=>o.status==='conflict')||s.remaining<0||s.agents.some(a=>a.left<0)
  return recovered||changed||expired.length>0
}

// One request per service/order key. Rejections cannot be retried as direct reservations.
export function requestSpend(b,agent,service,order,units,at){
  const key=identity({...service,order})
  const prior=b.s.requests?.find(r=>identity(r)===key)
  let decision
  if(prior && (prior.origin!==agent.id || prior.units!==units)) decision='DENY_DUPLICATE'
  else if(prior?.status==='rejected') decision='DENY_REJECTED'
  else decision=authorize(b,agent.id,service,order,units,at)
  if(decision==='REVIEW_REQUIRED' && !prior) {
    b.s.requests??=[]
    b.s.requests.push({...service,order,units,at,origin:agent.id,status:'waiting',id:crypto.randomUUID()})
  }
  record(b.s,agent,decision,order,service,at,{units,actorId:agent.id})
  return decision
}

export function decideSpend(b,agent,service,input,now){
  const key=identity({...service,order:input.order})
  const r=b.s.requests?.find(x=>identity(x)===key)
  if(!r || r.status!=='waiting'|| r.id!==input.requestId || r.origin!==agent?.id)
    throw new Refusal('NOT_WAITING',409)
  const approve=input.action==='approve'
  if(approve){
    const result=authorize(b,r.origin,service,r.order,r.units,now,true)
    if(result!=='ALLOW')throw new Refusal(result,409)
  }
  Object.assign(r,{status:approve?'approved':'rejected',decidedAt:now,reviewer:company.id})
  record(b.s,company,input.action,r.order,service,now,{units:r.units,actorId:company.id})
  if(approve)record(b.s,agent,'ALLOW',r.order,service,now,{units:r.units,actorId:agent.id})
}

// The two practice ledgers have no tool credentials and cannot access the owner's workspace.
export function practice(view,expires){
  const s={simulation:true,view,budget:view==='team'?100:300,agents:[],orders:[],events:[],expires}
  const b=book(s)
  const now=Date.now()
  for(const [i,name] of ['Atlas','Scout','Nova'].entries()){
    const at=now-(i+1)*600000,units=[12,8,24][i],service=services[i]
    const order='GX-'+(view==='team'?'T':'P')+'-'+(103-i)
    const agent=delegate(b,{id:name,name,limit:100,until:expires,approval:true,scope:service.netuid},at-1000)
    record(s,agent,'CREATE',null,null,at-1000)
    requestSpend(b,agent,service,order,units,at)
    if(i===0)continue
    decideSpend(b,agent,service,{action:'approve',order,requestId:s.requests.at(-1).id},at+30000)
    if(i===1){
      const o=s.orders.at(-1)
      const result=reconcile(o,{key:identity(o),rid:'SIM-'+order,charge:units,revision:1,finalized:true},at+60000,()=>{})
      record(s,agent,result,order,service,at+60000)
    }else{
      stop(b,[agent.id],at+90000)
      record(s,agent,'REVOKE',null,null,at+90000)
    }
  }
  return s
}
