import { Refusal } from './flow.js'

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
  if (!post) return json(project(s))
  const agent = s.agents.find(a => external ? a.secret === token : a.id === input.agent)
  const record = (a, event, order) => {
    s.events.unshift({ at: Date.now(), agent: a.name, event, order })
    s.events.length = Math.min(60, s.events.length)
  }
  const save = async () => requireThat(await store.cas(id, row.v, JSON.stringify(s)), 'RETRY', 409)
  if (external) {
    requireThat(agent, 'INVALID_KEY', 401)
    const { order, units } = input
    requireThat(typeof order === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(order) && amount(units), 'INVALID_ORDER')
    const old = s.orders.find(o => o.order === order)
    let decision = 'ALLOW'
    if (agent.revoked) decision = 'DENY_REVOKED'
    else if (old) decision = old.origin === agent.id && old.units === units ? 'REPLAY' : 'DENY_DUPLICATE'
    else if (units > agent.left || s.orders.length >= 100) decision = 'DENY_LIMIT'
    else {
      agent.left -= units
      s.orders.unshift({ order, units, origin: agent.id, handler: agent.id, status: 'pending' })
    }
    record(agent, decision, order)
    await save()
    return json({ decision, order, simulation: true, charged: false })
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
      agent.revoked = true
      record(agent, 'REVOKE')
    } else {
      const o = s.orders.find(x => x.order === input.order)
      requireThat(o?.status === 'pending', 'NOT_PENDING')
      const owner = s.agents.find(a => a.id === o.handler)
      if (input.action === 'transfer') {
        requireThat(owner.revoked, 'REVOKE_FIRST')
        o.handler = agent.id
      } else {
        requireThat(agent === owner && ['settled','released'].includes(input.action), 'INVALID_ACTION')
        o.status = input.action
        if (o.status === 'released') s.agents.find(a => a.id === o.origin).left += o.units
      }
      record(agent, input.action, o.order)
    }
  }
  await save()
  return json({ ...project(s), secret })
}
