import {book,delegate,adjust,stop,requireThat} from './authority.js'
import {practice,requestSpend,decideSpend,advance} from './spending.js'
import {serviceFor} from './services.js'
import {company,record as audit,identity} from './obligations.js'
export {advance}

const uuid = () => crypto.randomUUID()
const amount = n => Number.isSafeInteger(n) && n > 0 && n <= 1000000
// Spendable credits include all ancestor caps. Stopped agents keep their history, not permission.
function project(s,people=book(s).people){
  const now=Date.now()
  const agents=s.agents.map(({secret,...agent})=>{
    let spendable=s.frozen?0:s.remaining
    for(let a=agent;a;a=people.get(a.parent)){
      if(a.paused||a.revoked||a.role==='review'||a.until<=now){spendable=0;break}
      spendable=Math.min(spendable,a.left)
    }
    return {...agent,spendable:Math.max(0,spendable)}
  })
  return {...s,orders:s.orders.toReversed(),agents}
}

// Independent sandbox. Only the owner cookie can manage agents and settle holds.
export async function workspace(req, store, input, json) {
  const path = new URL(req.url).pathname
  const view=path==='/api/practice/team'?'team':path==='/api/practice/personal'?'personal':null
  const cookie=view?'ge_practice_'+view:'ge_owner'
  const prefix=view?'practice:'+view+':':'owner:'
  const child=path==='/api/delegate'
  const external = child||path === '/api/gateway'
  const post = req.method === 'POST'
  const token = req.headers.get('X-Agent-Key')
  let key = req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)
  if(!/^[a-f0-9-]{36}$/.test(key))key=null
  if (external) {
    requireThat(post && token?.length === 36, 'KEY_REQUIRED', 401)
    const ref = await store.load('tool:' + token)
    requireThat(ref && ref.expires > Date.now(), 'INVALID_KEY', 401)
    key = ref.data
  }
  const id = prefix + key
  const row = key && await store.load(id)
  if (!row || row.expires <= Date.now()) {
    requireThat(!post, 'SESSION_EXPIRED', 401)
    key = uuid()
    const s = view?practice(view,Date.now()+86400000):{budget:1000000,remaining:1000000,sequence:0,agents: [], orders: [], events: [], expires: Date.now() + 86400000 }
    requireThat(await store.create(prefix + key, JSON.stringify(s), s.expires), 'RETRY', 409)
    return json(project(s), 200, { 'Set-Cookie': cookie+'=' + key + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400' +
      (req.url.startsWith('https:') ? '; Secure' : '') })
  }
  const s = JSON.parse(row.data)
  async function save(state=s){
    requireThat(await store.cas(id,row.v,JSON.stringify(state)),'RETRY',409)
    row.v++
  }
  if(view && post){
    requireThat(['reset','approve','reject','receipt','settled','released','revoke'].includes(input.action),'INVALID_ACTION')
    if(input.action==='reset'){
      const fresh=practice(view,s.expires)
      await save(fresh)
      return json(project(fresh))
    }
    // An old tab must not apply a receipt to a fresh example with the same display ID.
    requireThat(s.requests.some(r=>r.id===input.requestId && r.order===input.order &&
      r.netuid===input.netuid && (input.action!=='revoke'||r.origin===input.agent)),'NOT_WAITING',409)
  }
  // Old sessions dropped subnet information. Keep their orders separate.
  for (const o of s.orders) {
    if (o.netuid === undefined) {
      Object.assign(o, serviceFor({}))
      if (o.receipt) Object.assign(o.receipt, serviceFor({}))
    }
  }
  const b=book(s)
  if(advance(s,Date.now(),b)) await save()
  const viewState=()=>project(s,b.people)
  if (!post) return json(viewState())
  const agent = external ? s.agents.find(a=>a.secret===token) :
    input.agent===company.id ? company : b.people.get(input.agent)
  const scoped = !child&&(external || !['create','revoke','pause','batch','budget','successor','retire'].includes(input.action))
  const service = scoped ? serviceFor(input) : null
  if (scoped) {
    requireThat(service, 'INVALID_SERVICE')
    const ambiguous=o=>o.order===input.order && (o.netuid===undefined)!==(input.netuid===undefined)
    requireThat(!s.orders.some(ambiguous) && !s.requests?.some(ambiguous), 'SERVICE_REQUIRED', 409)
    const fields = external ? ['order','units'] : ['action','agent','order','charged','receipt','requestId']
    requireThat(Object.keys(input).every(k => fields.includes(k) || Object.hasOwn(service,k)), 'FIELDS')
  }
  const matches = o => o.order === input.order && o.netuid === service.netuid &&
    o.serviceHotkey === service.serviceHotkey && o.provider === service.provider
  const record = (a,event,order)=>audit(s,a,event,order,service)
  if (external&&!child) {
    requireThat(agent, 'INVALID_KEY', 401)
    const { order, units } = input
    requireThat(typeof order === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(order) && amount(units), 'INVALID_ORDER')
    const decision=requestSpend(b,agent,service,order,units,Date.now())
    await save()
    return json({ decision, order, ...service, simulation: true, charged: false })
  }
  if (child||input.action==='create'||input.action==='batch') {
    requireThat(input.approval===undefined||typeof input.approval==='boolean','INVALID_GRANT')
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
    const issued=[],names=new Set(s.agents.filter(a=>!a.revoked).map(a=>a.name))
    for(let n=0;n<count;n++){
      const name=count===1?prefix:prefix+'-'+(n+1)
      requireThat(!names.has(name),'NAME_TAKEN')
      const a=delegate(b,{id:uuid(),name,parent,until,limit:input.units,scope:input.scope??root?.scope,
        role:input.role,approval:input.approval,automatic:input.automatic===true},now)
      a.secret=uuid()
      issued.push(a)
      record(a,'CREATE')
    }
    for(const a of issued) requireThat(await store.create('tool:'+a.secret,key,s.expires),'RETRY',409)
    await save()
    if(child) return json({id:issued[0].id,secret:issued[0].secret,until,simulation:true})
    if(count>1)return json({...viewState(),issued:issued.map(({id,name,secret})=>({id,name,secret}))})
    return json({...viewState(),secret:issued[0].secret})
  } else if(['approve','reject'].includes(input.action)){
    decideSpend(b,agent,service,input,Date.now())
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
      advance(s,Date.now(),b)
    } else {
      requireThat(agent && !agent.revoked&&!agent.paused, 'INACTIVE')
      const o = b.orders.get(identity({...service,order:input.order}))
      requireThat(o?.status === 'pending', 'NOT_PENDING')
      if (input.action === 'transfer') {
        requireThat(agent.scope==null||agent.scope===o.netuid,'DENY_SCOPE')
        requireThat(o.handler === company.id && agent !== company, 'REVOKE_FIRST')
        o.history??=[]
        o.history.push({previous:o.handler,handler:agent.id,at:Date.now(),reason:'transfer'})
        o.handler = agent.id
      } else if (input.action === 'receipt') {
        requireThat(!o.readyAt && agent.id === o.handler && !o.receipt && [0,o.units].includes(input.charged), 'INVALID_RECEIPT')
        o.receipt = {...service, at:Date.now(), id:uuid(), order:o.order, units:o.units, charged:input.charged, simulation:true}
      } else {
        requireThat(agent.id === o.handler && ['settled','released'].includes(input.action), 'INVALID_ACTION')
        const r = o.receipt
        requireThat(r && input.receipt === r.id && matches(r) && r.units === o.units &&
          r.charged === (input.action === 'settled' ? o.units : 0), 'RECEIPT_REQUIRED')
        o.status = input.action
        o.charged=r.charged
        o.closedAt=Date.now()
        if (o.status === 'released') adjust(b,o,o.units)
      }
      record(agent, input.action, o.order)
    }
  }
  await save()
  return json(viewState())
}
