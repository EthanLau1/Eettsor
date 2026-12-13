import { Refusal } from './flow.js'
import { serviceFor } from './services.js'

const uuid = () => crypto.randomUUID()
function requireThat(ok, reason, status = 400) {
  if (!ok) throw new Refusal(reason, status)
}
const amount = n => Number.isSafeInteger(n) && n > 0 && n <= 1000000
const project = s => ({ ...s, agents: s.agents.map(({ secret, ...agent }) => agent) })

// Independent sandbox. Only the owner cookie can manage agents and settle holds.
export async function workspace(req, store, input, json) {
  const path = new URL(req.url).pathname
  const external = path === '/api/gateway'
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
    const s = { agents: [], orders: [], events: [], expires: Date.now() + 86400000 }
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
  const company = {id:'owner',name:'企业'}
  const takeOver = id => {
    for (const o of s.orders) if (o.status==='pending' && o.handler===id) o.handler=company.id
  }
  // Older sessions may have stranded orders with a revoked handler.
  for (const a of s.agents) if (a.revoked) takeOver(a.id)
  if (!post) return json(project(s))
  const agent = !external && input.agent===company.id ? company : s.agents.find(a => external ? a.secret === token : a.id === input.agent)
  const scoped = external || !['create','revoke'].includes(input.action)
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
  const record = (a, event, order) => {
    s.events.unshift({ at: Date.now(), agent: a.name, event, order, ...service })
    s.events.length = Math.min(60, s.events.length)
  }
  const save = async () => requireThat(await store.cas(id, row.v, JSON.stringify(s)), 'RETRY', 409)
  if (external) {
    requireThat(agent, 'INVALID_KEY', 401)
    const { order, units } = input
    requireThat(typeof order === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(order) && amount(units), 'INVALID_ORDER')
    const old = s.orders.find(matches)
    let decision = 'ALLOW'
    if (agent.revoked) decision = 'DENY_REVOKED'
    else if (old) decision = old.origin === agent.id && old.units === units ? 'REPLAY' : 'DENY_DUPLICATE'
    else if (units > agent.left || s.orders.length >= 100) decision = 'DENY_LIMIT'
    else {
      agent.left -= units
      s.orders.unshift({ ...service, order, units, origin: agent.id, handler: agent.id, status: 'pending' })
    }
    record(agent, decision, order)
    await save()
    return json({ decision, order, ...service, simulation: true, charged: false })
  }
  let secret
  if (input.action === 'create') {
    const name = typeof input.name === 'string' && input.name.trim()
    requireThat(name && name.length <= 32 && amount(input.units) && s.agents.length < 12, 'INVALID_AGENT')
    requireThat(!s.agents.some(a => a.name === name), 'NAME_TAKEN')
    secret = uuid()
    const a = { id: uuid(), name, secret, limit: input.units, left: input.units, revoked: false }
    requireThat(await store.create('tool:' + secret, key, s.expires), 'RETRY', 409)
    s.agents.push(a)
    record(a, 'CREATE')
  } else {
    requireThat(agent && !agent.revoked, 'INACTIVE')
    if (input.action === 'revoke') {
      requireThat(agent !== company, 'INVALID_ACTION')
      agent.revoked = true
      takeOver(agent.id)
      record(agent, 'REVOKE')
    } else {
      const o = s.orders.find(matches)
      requireThat(o?.status === 'pending', 'NOT_PENDING')
      if (input.action === 'transfer') {
        requireThat(o.handler === company.id && agent !== company, 'REVOKE_FIRST')
        o.handler = agent.id
      } else if (input.action === 'receipt') {
        requireThat(agent.id === o.handler && !o.receipt && [0,o.units].includes(input.charged), 'INVALID_RECEIPT')
        o.receipt = {...service, id:uuid(), order:o.order, units:o.units, charged:input.charged, simulation:true}
      } else {
        requireThat(agent.id === o.handler && ['settled','released'].includes(input.action), 'INVALID_ACTION')
        const r = o.receipt
        requireThat(r && input.receipt === r.id && matches(r) && r.units === o.units &&
          r.charged === (input.action === 'settled' ? o.units : 0), 'RECEIPT_REQUIRED')
        o.status = input.action
        if (o.status === 'released') s.agents.find(a => a.id === o.origin).left += o.units
      }
      record(agent, input.action, o.order)
    }
  }
  await save()
  return json({ ...project(s), secret })
}
