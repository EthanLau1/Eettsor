import {book,delegate,authorize,adjust,stop} from './authority.js'
import { Refusal } from './flow.js'
import { serviceFor } from './services.js'

import {company, takeover, followUp, record as audit, identity, pending} from './obligations.js'

export function advance(s,now=Date.now()) {
  const expired=s.agents.filter(a=>!a.revoked&&a.until<=now).map(a=>a.id)
  const b=book(s)
  if(expired.length) for(const a of stop(b,expired,now,'expired',s.successor)) audit(s,a,'EXPIRED',null,null,now)
  const changed=followUp(s,now,(o,v)=>adjust(b,o,v))
  s.frozen=s.orders.some(o=>o.status==='conflict')||s.remaining<0||s.agents.some(a=>a.left<0)
  return changed||expired.length>0
}

const uuid = () => crypto.randomUUID()
function requireThat(ok, reason, status = 400) {
  if (!ok) throw new Refusal(reason, status)
}
const amount = n => Number.isSafeInteger(n) && n > 0 && n <= 1000000
const project = s => ({ ...s, orders:s.orders.toReversed(), agents: s.agents.map(({ secret, ...agent }) => agent) })

// Independent sandbox. Only the owner cookie can manage agents and settle holds.
export async function workspace(req, store, input, json) {
  const path = new URL(req.url).pathname
  const child=path==='/api/delegate'
  const external = child||path === '/api/gateway'
  const post = req.method === 'POST'
  const token = req.headers.get('X-Agent-Key')
  let key = req.headers.get('cookie')?.match(/(?:^|;\s*)ge_owner=([a-f0-9-]{36})(?:;|$)/)?.[1]
  if (external) {
    requireThat(post && token?.length === 36, 'KEY_REQUIRED', 401)
    const ref = await store.load('tool:' + token)
    requireThat(ref && ref.expires > Date.now(), 'INVALID_KEY', 401)
    key = ref.data
  }
  const id = 'owner:' + key
  const row = key && await store.load(id)
  if (!row || row.expires <= Date.now()) {
    requireThat(!post, 'SESSION_EXPIRED', 401)
    key = uuid()
    const s = {budget:1000000,remaining:1000000,sequence:0,agents: [], orders: [], events: [], expires: Date.now() + 86400000 }
    requireThat(await store.create('owner:' + key, JSON.stringify(s), s.expires), 'RETRY', 409)
    return json(s, 200, { 'Set-Cookie': 'ge_owner=' + key + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400' +
      (req.url.startsWith('https:') ? '; Secure' : '') })
  }
  const s = JSON.parse(row.data)
  // Old sessions dropped subnet information. Keep their orders separate.
  for (const o of s.orders) {
    if (o.netuid === undefined) {
      Object.assign(o, serviceFor({}))
      if (o.receipt) Object.assign(o.receipt, serviceFor({}))
    }
  }
  const stopped=new Set(s.agents.filter(a=>a.revoked).map(a=>a.id))
  takeover(s,stopped,company,Date.now(),'recovery')
  if(advance(s)) {
    requireThat(await store.cas(id,row.v,JSON.stringify(s)),'RETRY',409)
    row.v++
  }
  if (!post) return json(project(s))
  const agent = !external && input.agent===company.id ? company : s.agents.find(a => external ? a.secret === token : a.id === input.agent)
  const b=book(s)
  const scoped = !child&&(external || !['create','revoke','pause','batch','budget','successor','retire'].includes(input.action))
  const service = scoped ? serviceFor(input) : null
  if (scoped) {
    requireThat(service, 'INVALID_SERVICE')
    const conflict = s.orders.some(o => o.order === input.order &&
      (o.netuid === undefined) !== (input.netuid === undefined))
    requireThat(!conflict, 'SERVICE_REQUIRED', 409)
    const fields = external ? ['order','units'] : ['action','agent','order','charged','receipt']
    requireThat(Object.keys(input).every(k => fields.includes(k) || Object.hasOwn(service,k)), 'FIELDS')
  }
  const matches = o => o.order === input.order && o.netuid === service.netuid &&
    o.serviceHotkey === service.serviceHotkey && o.provider === service.provider
  const record = (a,event,order)=>audit(s,a,event,order,service)
  const index=b.orders
  const findOrder=()=>index.get(identity({...service,order:input.order}))
  const save = async () => requireThat(await store.cas(id, row.v, JSON.stringify(s)), 'RETRY', 409)
  if (external&&!child) {
    requireThat(agent, 'INVALID_KEY', 401)
    const { order, units } = input
    requireThat(typeof order === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(order) && amount(units), 'INVALID_ORDER')
    const decision=authorize(b,agent.id,service,order,units,Date.now())
    record(agent, decision, order)
    await save()
    return json({ decision, order, ...service, simulation: true, charged: false })
  }
  if (child||input.action==='create'||input.action==='batch') {
    const count=!child&&input.action==='batch'?input.count:1
    requireThat(Number.isInteger(count)&&count>=1&&count<=1000,'INVALID_AGENT')
    if(child)requireThat(agent&&!agent.revoked&&!agent.paused,'INACTIVE')
    const parent=child?agent.id:input.parent||null
    const root=b.people.get(parent)
    requireThat(!parent||root,'INVALID_GRANT')
    const prefix=typeof input.name==='string'&&input.name.trim()
    requireThat(prefix&&prefix.length<=32&&amount(input.units),'INVALID_AGENT')
    if(input.lifetime!==undefined) requireThat(amount(input.lifetime),'INVALID_AGENT')
    const now=Date.now(), until=Math.min(s.expires,root?.until??Infinity,now+(input.lifetime??86400)*1000)
    const issued=[]
    for(let n=0;n<count;n++){
      const name=count===1?prefix:prefix+'-'+(n+1)
      requireThat(!s.agents.some(a=>a.name===name&&!a.revoked),'NAME_TAKEN')
      const a=delegate(b,{id:uuid(),name,parent,until,limit:input.units,scope:input.scope??root?.scope,
        role:input.role,automatic:input.automatic===true},now)
      a.secret=uuid()
      issued.push(a)
      record(a,'CREATE')
    }
    for(const a of issued) requireThat(await store.create('tool:'+a.secret,key,s.expires),'RETRY',409)
    await save()
    if(child) return json({id:issued[0].id,secret:issued[0].secret,until,simulation:true})
    if(count>1)return json({...project(s),issued:issued.map(({id,name,secret})=>({id,name,secret}))})
    return json({...project(s),secret:issued[0].secret})
  } else if(input.action==='budget'){
    requireThat(amount(input.units)&&s.agents.length===0,'INVALID_GRANT')
    s.remaining=s.budget=input.units
    record(company,'BUDGET')
  } else if(input.action==='successor'){
    requireThat(agent&&!agent.revoked&&!agent.paused,'INACTIVE')
    s.successor=agent.id
    record(agent,'SUCCESSOR')
  } else {
    if (['revoke','pause','retire'].includes(input.action)) {
      const ids=input.action==='retire'?input.ids:[agent?.id]
      requireThat(Array.isArray(ids)&&ids.length&&ids.every(id=>b.people.has(id)&&!b.people.get(id).revoked),'INACTIVE')
      const paused=input.action==='pause'
      for(const a of stop(b,ids,Date.now(),paused?'paused':'revoked',s.successor))record(a,paused?'PAUSE':'REVOKE')
      advance(s)
    } else {
      requireThat(agent && !agent.revoked&&!agent.paused, 'INACTIVE')
      const o = findOrder()
      requireThat(o?.status === 'pending', 'NOT_PENDING')
      if (input.action === 'transfer') {
        requireThat(o.handler === company.id && agent !== company, 'REVOKE_FIRST')
        o.history??=[]
        o.history.push({previous:o.handler,handler:agent.id,at:Date.now(),reason:'transfer'})
        o.handler = agent.id
      } else if (input.action === 'receipt') {
        requireThat(!o.readyAt && agent.id === o.handler && !o.receipt && [0,o.units].includes(input.charged), 'INVALID_RECEIPT')
        o.receipt = {...service, id:uuid(), order:o.order, units:o.units, charged:input.charged, simulation:true}
      } else {
        requireThat(agent.id === o.handler && ['settled','released'].includes(input.action), 'INVALID_ACTION')
        const r = o.receipt
        requireThat(r && input.receipt === r.id && matches(r) && r.units === o.units &&
          r.charged === (input.action === 'settled' ? o.units : 0), 'RECEIPT_REQUIRED')
        o.status = input.action
        o.charged=r.charged
        if (o.status === 'released') adjust(b,o,o.units)
      }
      record(agent, input.action, o.order)
    }
  }
  await save()
  return json(project(s))
}
